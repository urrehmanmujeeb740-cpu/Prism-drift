import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BatteryCharging, Eye, ShieldCheck } from 'lucide-react';
import { BatterySafetyPanel } from './components/BatterySafetyPanel';
import { GalleryFilter, StudioDock } from './components/StudioDock';
import { WallpaperCanvas, WallpaperCanvasHandle } from './components/WallpaperCanvas';
import { PALETTES, WALLPAPERS, getWallpaperById } from './data/wallpapers';
import { usePowerOptimizer } from './hooks/usePowerOptimizer';
import {
  SavedWallpaperPreset,
  WallpaperParams,
  WallpaperShaderId,
} from './types/wallpaper';

const PRESETS_STORAGE_KEY = 'prismdrift_saved_presets_v1';

const INITIAL_PARAMS: WallpaperParams = {
  shaderId: 'liquid-kaleidoscope',
  paletteId: 'ultraviolet',
  speed: 0.78,
  intensity: 1.0,
  complexity: 1.0,
  cursorReactive: true,
};

export default function App() {
  const canvasHandleRef = useRef<WallpaperCanvasHandle | null>(null);

  const [params, setParams] = useState<WallpaperParams>(INITIAL_PARAMS);
  const [activeFilter, setActiveFilter] = useState<GalleryFilter>('all');
  const [manualPaused, setManualPaused] = useState(false);
  const [pureView, setPureView] = useState(false);
  const [batteryPanelOpen, setBatteryPanelOpen] = useState(false);
  const [exportNotice, setExportNotice] = useState<string | null>(null);
  const [isRecordingLoop, setIsRecordingLoop] = useState(false);

  const [savedPresets, setSavedPresets] = useState<SavedWallpaperPreset[]>(() => {
    try {
      const raw = localStorage.getItem(PRESETS_STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) return parsed;
      }
    } catch {
      // Ignore storage read errors
    }
    return [];
  });

  useEffect(() => {
    try {
      localStorage.setItem(PRESETS_STORAGE_KEY, JSON.stringify(savedPresets));
    } catch {
      // Ignore storage write errors
    }
  }, [savedPresets]);

  const { policy, setPolicy, snapshot, reportFrameMetrics } = usePowerOptimizer(manualPaused);
  const activeWallpaper = useMemo(() => getWallpaperById(params.shaderId), [params.shaderId]);

  const supportsVideoExport = useMemo(() => {
    if (typeof window === 'undefined') return false;
    const proto = HTMLCanvasElement.prototype as HTMLCanvasElement & {
      captureStream?: (fps?: number) => MediaStream;
    };
    return typeof proto.captureStream === 'function' && typeof MediaRecorder !== 'undefined';
  }, []);

  const showNotice = useCallback((msg: string) => {
    setExportNotice(msg);
    window.setTimeout(() => {
      setExportNotice((cur) => (cur === msg ? null : cur));
    }, 3500);
  }, []);

  const handleSelectWallpaper = useCallback((shaderId: WallpaperShaderId) => {
    const def = getWallpaperById(shaderId);
    setParams((prev) => ({
      ...prev,
      shaderId,
      paletteId: def.defaultPaletteId,
      speed: def.defaultSpeed,
      intensity: def.defaultIntensity,
      complexity: def.defaultComplexity,
    }));
  }, []);

  const handleRandomize = useCallback(() => {
    const randomWallpaper = WALLPAPERS[Math.floor(Math.random() * WALLPAPERS.length)];
    const randomPalette = PALETTES[Math.floor(Math.random() * PALETTES.length)];
    setParams((prev) => ({
      ...prev,
      shaderId: randomWallpaper.id,
      paletteId: randomPalette.id,
      speed: Number((0.45 + Math.random() * 1.1).toFixed(2)),
      intensity: Number((0.65 + Math.random() * 0.75).toFixed(2)),
      complexity: Number((0.6 + Math.random() * 0.8).toFixed(2)),
    }));
  }, []);

  const handleSavePreset = useCallback(() => {
    const thumb = canvasHandleRef.current?.captureThumbnailDataUrl();
    if (!thumb) {
      showNotice('Unable to capture preset thumbnail on this device.');
      return;
    }
    const def = getWallpaperById(params.shaderId);
    const next: SavedWallpaperPreset = {
      id: `${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name: `${def.title} #${savedPresets.length + 1}`,
      createdAt: Date.now(),
      thumbnail: thumb,
      params: { ...params },
    };
    setSavedPresets((prev) => [next, ...prev].slice(0, 18));
    showNotice(`Saved "${next.name}" to local presets.`);
  }, [params, savedPresets.length, showNotice]);

  const handleDeletePreset = useCallback((id: string) => {
    setSavedPresets((prev) => prev.filter((p) => p.id !== id));
  }, []);

  const handleLoadPreset = useCallback((preset: SavedWallpaperPreset) => {
    setParams({ ...preset.params });
    showNotice(`Loaded "${preset.name}".`);
  }, [showNotice]);

  const handleExportPng = useCallback(
    (width: number, height: number, label: string) => {
      const dataUrl = canvasHandleRef.current?.capturePngDataUrl(width, height);
      if (!dataUrl) {
        showNotice('PNG export is unavailable right now.');
        return;
      }
      const link = document.createElement('a');
      link.href = dataUrl;
      link.download = `prismdrift-${params.shaderId}-${width}x${height}.png`;
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      showNotice(`Downloaded ${label} wallpaper (${width}×${height}).`);
    },
    [params.shaderId, showNotice]
  );

  const handleRecordLoop = useCallback(() => {
    const canvas = canvasHandleRef.current?.getCanvasElement() as
      | (HTMLCanvasElement & { captureStream?: (fps?: number) => MediaStream })
      | null;
    if (!canvas || !canvas.captureStream || isRecordingLoop) return;

    try {
      const stream = canvas.captureStream(30);
      const mimeType = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const recorder = new MediaRecorder(stream, {
        mimeType,
        videoBitsPerSecond: 6_000_000,
      });
      const chunks: BlobPart[] = [];

      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: mimeType });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `prismdrift-${params.shaderId}-loop.webm`;
        document.body.appendChild(link);
        link.click();
        document.body.removeChild(link);
        URL.revokeObjectURL(url);
        setIsRecordingLoop(false);
        showNotice('Saved 5s animated WebM wallpaper loop.');
      };

      setIsRecordingLoop(true);
      showNotice('Recording 5-second animated wallpaper loop...');
      recorder.start();
      window.setTimeout(() => {
        if (recorder.state !== 'inactive') {
          recorder.stop();
        }
      }, 5000);
    } catch {
      setIsRecordingLoop(false);
      showNotice('Animated video recording is not supported in this browser.');
    }
  }, [isRecordingLoop, params.shaderId, showNotice]);

  // Global keyboard shortcuts
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLSelectElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (e.key === 'h' || e.key === 'H' || (e.key === 'Escape' && pureView)) {
        setPureView((v) => !v);
      } else if (e.code === 'Space') {
        e.preventDefault();
        setManualPaused((v) => !v);
      } else if (e.key === 'r' || e.key === 'R') {
        handleRandomize();
      } else if (e.key === 'b' || e.key === 'B') {
        setPolicy((prev) => ({
          ...prev,
          mode: prev.mode === 'saver' ? 'auto' : 'saver',
        }));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleRandomize, pureView, setPolicy]);

  const togglePureView = () => {
    const next = !pureView;
    setPureView(next);
    if (next) {
      setBatteryPanelOpen(false);
      if (document.documentElement.requestFullscreen && !document.fullscreenElement) {
        document.documentElement.requestFullscreen().catch(() => {
          // Safe fallback if embedded iframe blocks Fullscreen API
        });
      }
    } else if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {
        // Ignore
      });
    }
  };

  const jumpToCategory = (category: 'glitch' | 'psychedelic' | 'illusion') => {
    setActiveFilter(category);
    const first = WALLPAPERS.find((w) => w.category === category);
    if (first && activeWallpaper.category !== category) {
      handleSelectWallpaper(first.id);
    }
  };

  return (
    <div className="relative min-h-screen w-full overflow-hidden bg-[#07080C] text-zinc-100">
      {/* Live WebGL Shader Canvas */}
      <WallpaperCanvas
        ref={canvasHandleRef}
        params={params}
        power={snapshot}
        onReportMetrics={reportFrameMetrics}
      />

      {/* Pure View Restore Control */}
      {pureView && (
        <button
          type="button"
          onClick={togglePureView}
          className="fixed top-4 right-4 z-30 inline-flex items-center gap-2 px-3.5 py-2 rounded-xl bg-black/55 hover:bg-black/80 backdrop-blur-md border border-white/15 text-xs font-medium text-white transition-opacity focus-visible:outline-2 focus-visible:outline-[#C8FF32]"
        >
          <Eye className="w-3.5 h-3.5" />
          <span>Show Studio (H)</span>
        </button>
      )}

      {/* Studio Chrome */}
      {!pureView && (
        <>
          {/* 3-Zone Top Bar Contract */}
          <header className="fixed top-0 left-0 right-0 z-20 px-4 sm:px-6 py-3.5 bg-gradient-to-b from-black/75 via-black/40 to-transparent">
            <div className="mx-auto max-w-6xl flex items-center justify-between gap-8">
              {/* Zone 1: Single-element brand wordmark */}
              <a
                href="#top"
                onClick={(e) => {
                  e.preventDefault();
                  setActiveFilter('all');
                }}
                className="font-display text-xl font-bold tracking-tight text-white whitespace-nowrap shrink-0"
              >
                PrismDrift
              </a>

              {/* Zone 2: Clean single-line navigation links */}
              <nav className="hidden md:flex items-center gap-7 text-sm font-medium text-zinc-300">
                <button
                  type="button"
                  onClick={() => jumpToCategory('glitch')}
                  className={`whitespace-nowrap shrink-0 transition-colors hover:text-white pb-0.5 border-b ${
                    activeFilter === 'glitch'
                      ? 'text-white border-[#C8FF32]'
                      : 'border-transparent'
                  }`}
                >
                  Glitch
                </button>
                <button
                  type="button"
                  onClick={() => jumpToCategory('psychedelic')}
                  className={`whitespace-nowrap shrink-0 transition-colors hover:text-white pb-0.5 border-b ${
                    activeFilter === 'psychedelic'
                      ? 'text-white border-[#C8FF32]'
                      : 'border-transparent'
                  }`}
                >
                  Psychedelic
                </button>
                <button
                  type="button"
                  onClick={() => jumpToCategory('illusion')}
                  className={`whitespace-nowrap shrink-0 transition-colors hover:text-white pb-0.5 border-b ${
                    activeFilter === 'illusion'
                      ? 'text-white border-[#C8FF32]'
                      : 'border-transparent'
                  }`}
                >
                  Illusions
                </button>
                <button
                  type="button"
                  onClick={() => setBatteryPanelOpen((v) => !v)}
                  className={`whitespace-nowrap shrink-0 transition-colors hover:text-white pb-0.5 border-b ${
                    batteryPanelOpen
                      ? 'text-[#C8FF32] border-[#C8FF32]'
                      : 'border-transparent'
                  }`}
                >
                  Battery Safety
                </button>
              </nav>

              {/* Zone 3: Single Primary Action */}
              <div className="flex items-center gap-3 shrink-0">
                <button
                  type="button"
                  onClick={togglePureView}
                  className="inline-flex items-center gap-2 px-4 py-2 rounded-lg text-xs font-semibold bg-white text-zinc-950 hover:bg-zinc-200 transition-colors whitespace-nowrap shrink-0 focus-visible:outline-2 focus-visible:outline-[#C8FF32]"
                >
                  <Eye className="w-3.5 h-3.5" />
                  <span>Pure View</span>
                </button>
              </div>
            </div>
          </header>

          {/* Compact Foreground Caption & Live Power Safety Trigger */}
          <main className="fixed top-20 left-4 sm:left-6 z-10 max-w-md pointer-events-none">
            <div className="pointer-events-auto rounded-2xl bg-black/45 backdrop-blur-md border border-white/10 px-4 py-3.5">
              <div className="flex items-center gap-2 text-xs text-zinc-300">
                <span>{activeWallpaper.categoryLabel}</span>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">
                  {snapshot.actualFps} fps
                </span>
                <span aria-hidden="true">·</span>
                <span>
                  {snapshot.saverActive ? 'Battery Saver Active' : 'Auto Power Guard'}
                </span>
              </div>

              <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-white text-balance">
                {activeWallpaper.title}
              </h1>
              <p className="mt-1 text-xs sm:text-sm text-zinc-300 leading-relaxed">
                {activeWallpaper.description}
              </p>

              <div className="mt-3 pt-2.5 border-t border-white/10 flex flex-wrap items-center justify-between gap-3">
                <button
                  type="button"
                  onClick={() => setBatteryPanelOpen((v) => !v)}
                  className="inline-flex items-center gap-2 text-xs font-medium text-[#C8FF32] hover:underline focus-visible:outline-2 focus-visible:outline-[#C8FF32]"
                >
                  {snapshot.saverActive ? (
                    <ShieldCheck className="w-3.5 h-3.5 shrink-0" />
                  ) : (
                    <BatteryCharging className="w-3.5 h-3.5 shrink-0" />
                  )}
                  <span className="font-mono tabular-nums">
                    {snapshot.estimatedPowerSavedPercent}% GPU power saved
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>Configure</span>
                </button>

                <button
                  type="button"
                  onClick={() =>
                    setPolicy((prev) => ({
                      ...prev,
                      mode: prev.mode === 'saver' ? 'auto' : 'saver',
                    }))
                  }
                  className={`px-2.5 py-1 rounded-md text-[11px] font-medium border transition-colors whitespace-nowrap shrink-0 ${
                    policy.mode === 'saver'
                      ? 'bg-[#C8FF32]/15 border-[#C8FF32]/60 text-[#C8FF32]'
                      : 'bg-white/6 border-white/12 text-zinc-200 hover:bg-white/12'
                  }`}
                >
                  {policy.mode === 'saver' ? 'Saver On' : 'Force Saver'}
                </button>
              </div>
            </div>
          </main>

          {/* Battery & Power Safety Inspector Drawer */}
          <BatterySafetyPanel
            open={batteryPanelOpen}
            onClose={() => setBatteryPanelOpen(false)}
            policy={policy}
            onChangePolicy={setPolicy}
            snapshot={snapshot}
          />

          {/* Bottom Studio Dock */}
          <StudioDock
            activeFilter={activeFilter}
            onChangeFilter={setActiveFilter}
            params={params}
            onChangeParams={setParams}
            onSelectWallpaper={handleSelectWallpaper}
            onRandomize={handleRandomize}
            manualPaused={manualPaused}
            onTogglePause={() => setManualPaused((v) => !v)}
            savedPresets={savedPresets}
            onSavePreset={handleSavePreset}
            onDeletePreset={handleDeletePreset}
            onLoadPreset={handleLoadPreset}
            onExportPng={handleExportPng}
            onRecordLoop={handleRecordLoop}
            isRecordingLoop={isRecordingLoop}
            supportsVideoExport={supportsVideoExport}
            exportNotice={exportNotice}
          />
        </>
      )}
    </div>
  );
}
