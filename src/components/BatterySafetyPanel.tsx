import React from 'react';
import { BatteryCharging, BatteryLow, BatteryMedium, ShieldCheck, X } from 'lucide-react';
import { PowerMode, PowerOptimizerSnapshot, PowerPolicyConfig } from '../types/wallpaper';

interface BatterySafetyPanelProps {
  open: boolean;
  onClose: () => void;
  policy: PowerPolicyConfig;
  onChangePolicy: React.Dispatch<React.SetStateAction<PowerPolicyConfig>>;
  snapshot: PowerOptimizerSnapshot;
}

const POWER_MODES: { id: PowerMode; label: string; detail: string }[] = [
  { id: 'auto', label: 'Auto Safety', detail: 'Adapts FPS & scale automatically' },
  { id: 'saver', label: 'Battery Saver', detail: '15 FPS · 0.55x scale · OLED dim' },
  { id: 'balanced', label: 'Balanced', detail: '30 FPS · 1x scale · Smooth' },
  { id: 'performance', label: 'Max Fidelity', detail: '60 FPS · Native Retina scale' },
];

export const BatterySafetyPanel: React.FC<BatterySafetyPanelProps> = ({
  open,
  onClose,
  policy,
  onChangePolicy,
  snapshot,
}) => {
  if (!open) return null;

  const BatteryIcon = snapshot.battery.charging
    ? BatteryCharging
    : snapshot.saverActive
    ? BatteryLow
    : BatteryMedium;

  return (
    <aside
      aria-label="Battery Saver and Power Optimization"
      className="fixed top-20 right-4 sm:right-6 z-30 w-[calc(100vw-2rem)] max-w-sm max-h-[calc(100vh-6rem)] overflow-y-auto studio-scroll rounded-2xl bg-[#0B0D13]/92 backdrop-blur-xl border border-white/12 shadow-2xl p-5 text-zinc-100"
    >
      <div className="flex items-start justify-between gap-4 pb-4 border-b border-white/10">
        <div>
          <div className="flex items-center gap-2">
            <ShieldCheck className="w-4 h-4 text-[#C8FF32] shrink-0" />
            <h2 className="text-base font-semibold tracking-tight text-white">
              Battery & Power Safety
            </h2>
          </div>
          <p className="mt-1 text-xs text-zinc-400 leading-relaxed">{snapshot.reason}</p>
        </div>
        <button
          type="button"
          onClick={onClose}
          aria-label="Close battery panel"
          className="p-2 -m-1 rounded-lg text-zinc-400 hover:text-white hover:bg-white/10 transition-colors focus-visible:outline-2 focus-visible:outline-[#C8FF32]"
        >
          <X className="w-4 h-4" />
        </button>
      </div>

      {/* Hardware Battery & Power Reduction Summary */}
      <div className="grid grid-cols-2 gap-3 py-4 border-b border-white/10">
        <div className="rounded-xl bg-white/[0.04] border border-white/8 p-3">
          <div className="flex items-center justify-between text-xs text-zinc-400">
            <span>Device Battery</span>
            <BatteryIcon className="w-3.5 h-3.5 text-zinc-300" />
          </div>
          <div className="mt-1.5 font-mono tabular-nums text-base font-semibold text-white">
            {snapshot.battery.supported && snapshot.battery.level !== null
              ? `${snapshot.battery.level}%`
              : 'Sensor N/A'}
          </div>
          <div className="mt-0.5 text-[11px] text-zinc-400">
            {snapshot.battery.supported
              ? snapshot.battery.charging
                ? 'Charging'
                : 'On battery'
              : 'Auto-Eco active'}
          </div>
        </div>

        <div className="rounded-xl bg-white/[0.04] border border-white/8 p-3">
          <div className="text-xs text-zinc-400">GPU Load Reduced</div>
          <div className="mt-1.5 font-mono tabular-nums text-base font-semibold text-[#C8FF32]">
            {snapshot.estimatedPowerSavedPercent}%
          </div>
          <div className="mt-0.5 font-mono tabular-nums text-[11px] text-zinc-400">
            {snapshot.actualFps} / {snapshot.targetFps} fps
          </div>
        </div>
      </div>

      {/* Power Mode Selector */}
      <div className="py-4 border-b border-white/10">
        <div className="text-xs font-medium text-zinc-300 mb-2.5">Power Profile</div>
        <div className="grid grid-cols-2 gap-2">
          {POWER_MODES.map((m) => {
            const active = policy.mode === m.id;
            return (
              <button
                key={m.id}
                type="button"
                onClick={() => setMode(m.id)}
                className={`text-left rounded-xl px-3 py-2.5 border transition-colors focus-visible:outline-2 focus-visible:outline-[#C8FF32] ${
                  active
                    ? 'bg-[#C8FF32]/14 border-[#C8FF32]/60 text-white'
                    : 'bg-white/[0.03] border-white/10 text-zinc-300 hover:bg-white/[0.07]'
                }`}
              >
                <div className="text-xs font-semibold whitespace-nowrap">{m.label}</div>
                <div className="mt-0.5 text-[11px] text-zinc-400 leading-snug">{m.detail}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Live Engine Telemetry */}
      <div className="grid grid-cols-3 gap-2 py-3.5 border-b border-white/10 text-center">
        <div>
          <div className="text-[11px] text-zinc-400">Render Size</div>
          <div className="mt-0.5 font-mono tabular-nums text-xs font-medium text-zinc-200">
            {snapshot.renderWidth}×{snapshot.renderHeight}
          </div>
        </div>
        <div>
          <div className="text-[11px] text-zinc-400">Shader Detail</div>
          <div className="mt-0.5 font-mono tabular-nums text-xs font-medium text-zinc-200">
            {Math.round(snapshot.shaderQuality * 100)}%
          </div>
        </div>
        <div>
          <div className="text-[11px] text-zinc-400">Brightness Cap</div>
          <div className="mt-0.5 font-mono tabular-nums text-xs font-medium text-zinc-200">
            {Math.round(snapshot.luminanceCap * 100)}%
          </div>
        </div>
      </div>

      {/* Automatic Safety Rules */}
      <div className="pt-4 space-y-3 text-xs">
        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="font-medium text-zinc-200">Auto-Saver Threshold</div>
            <div className="text-[11px] text-zinc-400">Engages Battery Saver when unplugged</div>
          </div>
          <select
            aria-label="Auto battery saver threshold"
            value={policy.autoThresholdPercent}
            onChange={(e) =>
              onChangePolicy((prev) => ({
                ...prev,
                autoThresholdPercent: Number(e.target.value),
              }))
            }
            className="rounded-lg bg-white/8 border border-white/12 px-2.5 py-1.5 font-mono tabular-nums text-xs text-white focus-visible:outline-2 focus-visible:outline-[#C8FF32]"
          >
            <option value={15} className="bg-[#0B0D13]">15%</option>
            <option value={25} className="bg-[#0B0D13]">25%</option>
            <option value={35} className="bg-[#0B0D13]">35%</option>
            <option value={50} className="bg-[#0B0D13]">50%</option>
          </select>
        </div>

        <div className="flex items-center justify-between gap-3">
          <div>
            <div className="font-medium text-zinc-200">Idle Auto-Throttle</div>
            <div className="text-[11px] text-zinc-400">Drops FPS after inactivity</div>
          </div>
          <select
            aria-label="Idle auto-throttle delay"
            value={policy.idleThrottleSeconds}
            onChange={(e) =>
              onChangePolicy((prev) => ({
                ...prev,
                idleThrottleSeconds: Number(e.target.value),
              }))
            }
            className="rounded-lg bg-white/8 border border-white/12 px-2.5 py-1.5 font-mono tabular-nums text-xs text-white focus-visible:outline-2 focus-visible:outline-[#C8FF32]"
          >
            <option value={0} className="bg-[#0B0D13]">Off</option>
            <option value={30} className="bg-[#0B0D13]">30s</option>
            <option value={45} className="bg-[#0B0D13]">45s</option>
            <option value={90} className="bg-[#0B0D13]">90s</option>
          </select>
        </div>

        <label className="flex items-center justify-between gap-3 cursor-pointer py-0.5">
          <span className="font-medium text-zinc-200">Pause GPU when tab hidden</span>
          <input
            type="checkbox"
            checked={policy.pauseWhenHidden}
            onChange={(e) =>
              onChangePolicy((prev) => ({ ...prev, pauseWhenHidden: e.target.checked }))
            }
            className="h-4 w-4 accent-[#C8FF32] rounded cursor-pointer"
          />
        </label>

        <label className="flex items-center justify-between gap-3 cursor-pointer py-0.5">
          <span className="font-medium text-zinc-200">OLED luminance dimming in Saver</span>
          <input
            type="checkbox"
            checked={policy.oledDimmingInSaver}
            onChange={(e) =>
              onChangePolicy((prev) => ({ ...prev, oledDimmingInSaver: e.target.checked }))
            }
            className="h-4 w-4 accent-[#C8FF32] rounded cursor-pointer"
          />
        </label>
      </div>
    </aside>
  );

  function setMode(mode: PowerMode) {
    onChangePolicy((prev) => ({ ...prev, mode }));
  }
};
