import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  BatterySensorState,
  PowerOptimizerSnapshot,
  PowerPolicyConfig,
} from '../types/wallpaper';

interface BatteryManagerLike extends EventTarget {
  charging: boolean;
  level: number;
}

interface NavigatorWithBattery extends Navigator {
  getBattery?: () => Promise<BatteryManagerLike>;
  connection?: {
    saveData?: boolean;
  };
}

const DEFAULT_POLICY: PowerPolicyConfig = {
  mode: 'auto',
  autoThresholdPercent: 25,
  pauseWhenHidden: true,
  idleThrottleSeconds: 45,
  oledDimmingInSaver: true,
};

const POLICY_STORAGE_KEY = 'prismdrift_power_policy_v1';

export function usePowerOptimizer(manualPaused: boolean) {
  const [policy, setPolicy] = useState<PowerPolicyConfig>(() => {
    try {
      const raw = localStorage.getItem(POLICY_STORAGE_KEY);
      if (raw) {
        return { ...DEFAULT_POLICY, ...JSON.parse(raw) };
      }
    } catch {
      // Ignore storage errors
    }
    return DEFAULT_POLICY;
  });

  const [battery, setBattery] = useState<BatterySensorState>({
    supported: false,
    level: null,
    charging: null,
  });

  const [isTabHidden, setIsTabHidden] = useState<boolean>(() =>
    typeof document !== 'undefined' ? document.hidden : false
  );
  const [isIdle, setIsIdle] = useState<boolean>(false);
  const [isReducedMotion, setIsReducedMotion] = useState<boolean>(() =>
    typeof window !== 'undefined'
      ? window.matchMedia('(prefers-reduced-motion: reduce)').matches
      : false
  );

  const [measuredStats, setMeasuredStats] = useState<{
    actualFps: number;
    frameTimeMs: number;
    renderWidth: number;
    renderHeight: number;
  }>({
    actualFps: 60,
    frameTimeMs: 16.7,
    renderWidth: typeof window !== 'undefined' ? window.innerWidth : 1440,
    renderHeight: typeof window !== 'undefined' ? window.innerHeight : 900,
  });

  const lastActivityRef = useRef<number>(Date.now());

  // Persist policy changes
  useEffect(() => {
    try {
      localStorage.setItem(POLICY_STORAGE_KEY, JSON.stringify(policy));
    } catch {
      // Ignore storage errors
    }
  }, [policy]);

  // Real Battery Status API listener (Chrome / Edge / Android WebView)
  useEffect(() => {
    const nav = navigator as NavigatorWithBattery;
    if (!nav.getBattery) return;

    let manager: BatteryManagerLike | null = null;
    let mounted = true;

    const syncBattery = () => {
      if (!manager || !mounted) return;
      setBattery({
        supported: true,
        level: Math.round(manager.level * 100),
        charging: manager.charging,
      });
    };

    nav
      .getBattery()
      .then((bat) => {
        if (!mounted) return;
        manager = bat;
        syncBattery();
        bat.addEventListener('levelchange', syncBattery);
        bat.addEventListener('chargingchange', syncBattery);
      })
      .catch(() => {
        // Battery API blocked or unavailable
      });

    return () => {
      mounted = false;
      if (manager) {
        manager.removeEventListener('levelchange', syncBattery);
        manager.removeEventListener('chargingchange', syncBattery);
      }
    };
  }, []);

  // Tab visibility auto-sleep listener
  useEffect(() => {
    const handleVisibility = () => {
      setIsTabHidden(document.hidden);
    };
    document.addEventListener('visibilitychange', handleVisibility);
    return () => document.removeEventListener('visibilitychange', handleVisibility);
  }, []);

  // OS prefers-reduced-motion listener
  useEffect(() => {
    const mq = window.matchMedia('(prefers-reduced-motion: reduce)');
    const onChange = (e: MediaQueryListEvent) => setIsReducedMotion(e.matches);
    mq.addEventListener('change', onChange);
    return () => mq.removeEventListener('change', onChange);
  }, []);

  // Idle activity detector for automatic power step-down
  useEffect(() => {
    const markActive = () => {
      lastActivityRef.current = Date.now();
      setIsIdle((prev) => (prev ? false : prev));
    };

    window.addEventListener('pointermove', markActive, { passive: true });
    window.addEventListener('pointerdown', markActive, { passive: true });
    window.addEventListener('keydown', markActive, { passive: true });

    const interval = window.setInterval(() => {
      if (policy.idleThrottleSeconds <= 0) {
        setIsIdle(false);
        return;
      }
      const elapsedSec = (Date.now() - lastActivityRef.current) / 1000;
      if (elapsedSec >= policy.idleThrottleSeconds) {
        setIsIdle(true);
      }
    }, 2000);

    return () => {
      window.removeEventListener('pointermove', markActive);
      window.removeEventListener('pointerdown', markActive);
      window.removeEventListener('keydown', markActive);
      window.clearInterval(interval);
    };
  }, [policy.idleThrottleSeconds]);

  const reportFrameMetrics = useCallback(
    (actualFps: number, frameTimeMs: number, renderWidth: number, renderHeight: number) => {
      setMeasuredStats({
        actualFps,
        frameTimeMs,
        renderWidth,
        renderHeight,
      });
    },
    []
  );

  const snapshot = useMemo<PowerOptimizerSnapshot>(() => {
    const nav = navigator as NavigatorWithBattery;
    const saveData = Boolean(nav.connection?.saveData);
    const nativeDpr = Math.min(window.devicePixelRatio || 1, 2);

    // Determine effective tier & reason
    let effectiveTier: PowerOptimizerSnapshot['effectiveTier'] = 'balanced';
    let reason = 'Balanced 30 FPS efficiency profile active';

    if (manualPaused) {
      effectiveTier = 'paused';
      reason = 'Playback paused by user (0% GPU draw)';
    } else if (policy.pauseWhenHidden && isTabHidden) {
      effectiveTier = 'paused';
      reason = 'Tab hidden — render loop suspended';
    } else if (policy.mode === 'saver') {
      effectiveTier = 'saver';
      reason = 'Manual Battery Saver safety mode enabled';
    } else if (policy.mode === 'performance') {
      effectiveTier = 'performance';
      reason = 'Full 60 FPS native fidelity';
    } else if (policy.mode === 'balanced') {
      effectiveTier = 'balanced';
      reason = 'Balanced 30 FPS power profile';
    } else {
      // 'auto' mode: intelligently optimizes power consumption automatically
      const lowBattery =
        battery.supported &&
        battery.level !== null &&
        battery.charging === false &&
        battery.level <= policy.autoThresholdPercent;

      const moderateBattery =
        battery.supported &&
        battery.level !== null &&
        battery.charging === false &&
        battery.level <= 50;

      if (lowBattery) {
        effectiveTier = 'saver';
        reason = `Auto-safety engaged: battery at ${battery.level}% on discharge`;
      } else if (isReducedMotion) {
        effectiveTier = 'saver';
        reason = 'OS Reduced Motion detected — ultra-low frame rate';
      } else if (saveData) {
        effectiveTier = 'saver';
        reason = 'Browser Data/Power Saver signal detected';
      } else if (isIdle) {
        effectiveTier = 'saver';
        reason = `Idle for ${policy.idleThrottleSeconds}s — auto-throttled to save power`;
      } else if (moderateBattery) {
        effectiveTier = 'balanced';
        reason = `Unplugged (${battery.level}%) — capped at 30 FPS to extend runtime`;
      } else if (battery.supported && battery.charging) {
        effectiveTier = 'performance';
        reason = 'Plugged in — full fidelity enabled';
      } else {
        // Default auto mode when no battery sensor or high battery: smart 30fps balanced
        // so it never burns extra battery unnecessarily!
        effectiveTier = 'balanced';
        reason = 'Auto-Eco active (30 FPS · 1x scale) — prevents unnecessary battery drain';
      }
    }

    const criticalBattery =
      battery.supported &&
      battery.level !== null &&
      battery.charging === false &&
      battery.level <= 10;

    let targetFps = 30;
    let renderScale = 1.0;
    let shaderQuality = 0.78;
    let luminanceCap = 1.0;

    if (effectiveTier === 'paused') {
      targetFps = 0;
      renderScale = 0.5;
      shaderQuality = 0.4;
      luminanceCap = 1.0;
    } else if (effectiveTier === 'saver') {
      targetFps = criticalBattery ? 10 : 15;
      renderScale = 0.55;
      shaderQuality = 0.45;
      luminanceCap = policy.oledDimmingInSaver ? 0.74 : 1.0;
    } else if (effectiveTier === 'balanced') {
      targetFps = 30;
      renderScale = 1.0;
      shaderQuality = 0.78;
      luminanceCap = 0.94;
    } else {
      targetFps = 60;
      renderScale = nativeDpr;
      shaderQuality = 1.0;
      luminanceCap = 1.0;
    }

    // Mathematical power-draw reduction estimate relative to uncapped 60fps @ nativeDpr @ quality 1.0
    const baselineLoad = 60 * nativeDpr * nativeDpr * 1.0;
    const currentLoad =
      effectiveTier === 'paused'
        ? 0
        : targetFps * renderScale * renderScale * (0.4 + 0.6 * shaderQuality) * luminanceCap;
    const estimatedPowerSavedPercent =
      effectiveTier === 'paused'
        ? 100
        : Math.max(0, Math.min(96, Math.round((1 - currentLoad / baselineLoad) * 100)));

    return {
      effectiveTier,
      saverActive: effectiveTier === 'saver' || effectiveTier === 'paused',
      reason,
      targetFps,
      actualFps: effectiveTier === 'paused' ? 0 : measuredStats.actualFps,
      frameTimeMs: effectiveTier === 'paused' ? 0 : measuredStats.frameTimeMs,
      renderScale,
      renderWidth: measuredStats.renderWidth,
      renderHeight: measuredStats.renderHeight,
      shaderQuality,
      luminanceCap,
      estimatedPowerSavedPercent,
      isTabHidden,
      isIdle,
      isReducedMotion,
      battery,
    };
  }, [
    battery,
    isIdle,
    isReducedMotion,
    isTabHidden,
    manualPaused,
    measuredStats.actualFps,
    measuredStats.frameTimeMs,
    measuredStats.renderHeight,
    measuredStats.renderWidth,
    policy,
  ]);

  return {
    policy,
    setPolicy,
    snapshot,
    reportFrameMetrics,
  };
}
