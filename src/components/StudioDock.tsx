import React, { useState } from 'react';
import {
  BookmarkPlus,
  ChevronDown,
  ChevronUp,
  Download,
  Film,
  MousePointerClick,
  Pause,
  Play,
  Shuffle,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import { PALETTES, WALLPAPERS, getPaletteById } from '../data/wallpapers';
import {
  SavedWallpaperPreset,
  WallpaperCategory,
  WallpaperParams,
  WallpaperShaderId,
} from '../types/wallpaper';

export type GalleryFilter = 'all' | WallpaperCategory | 'saved';

interface StudioDockProps {
  activeFilter: GalleryFilter;
  onChangeFilter: (filter: GalleryFilter) => void;
  params: WallpaperParams;
  onChangeParams: (next: WallpaperParams) => void;
  onSelectWallpaper: (shaderId: WallpaperShaderId) => void;
  onRandomize: () => void;
  manualPaused: boolean;
  onTogglePause: () => void;
  savedPresets: SavedWallpaperPreset[];
  onSavePreset: () => void;
  onDeletePreset: (id: string) => void;
  onLoadPreset: (preset: SavedWallpaperPreset) => void;
  onExportPng: (width: number, height: number, label: string) => void;
  onRecordLoop: () => void;
  isRecordingLoop: boolean;
  supportsVideoExport: boolean;
  exportNotice: string | null;
}

function ShaderThumbnailGlyph({ id, colors }: { id: WallpaperShaderId; colors: [string, string, string] }) {
  const [, c1, c2] = colors;
  switch (id) {
    case 'glitch-tear':
    case 'pixel-rift':
    case 'hyper-static':
      return (
        <svg viewBox="0 0 48 32" className="w-11 h-7 rounded border border-white/10 bg-black/50 shrink-0">
          <rect x="3" y="5" width="32" height="4" fill={c1} opacity="0.9" />
          <rect x="12" y="12" width="33" height="4" fill={c2} opacity="0.95" />
          <rect x="6" y="19" width="26" height="3" fill="#ffffff" opacity="0.7" />
          <rect x="18" y="24" width="24" height="4" fill={c1} opacity="0.75" />
        </svg>
      );
    case 'liquid-kaleidoscope':
    case 'fractal-mandala':
    case 'acid-ripple':
      return (
        <svg viewBox="0 0 48 32" className="w-11 h-7 rounded border border-white/10 bg-black/50 shrink-0">
          <circle cx="24" cy="16" r="12" fill="none" stroke={c1} strokeWidth="2.5" />
          <circle cx="24" cy="16" r="7" fill="none" stroke={c2} strokeWidth="2" />
          <polygon points="24,6 32,22 16,22" fill="none" stroke="#ffffff" strokeWidth="1.2" opacity="0.8" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 48 32" className="w-11 h-7 rounded border border-white/10 bg-black/50 shrink-0">
          <circle cx="24" cy="16" r="12" fill="none" stroke={c2} strokeWidth="1.5" />
          <circle cx="24" cy="16" r="8" fill="none" stroke={c1} strokeWidth="1.5" />
          <circle cx="24" cy="16" r="4" fill="none" stroke="#ffffff" strokeWidth="1.5" />
          <line x1="12" y1="16" x2="36" y2="16" stroke={c2} strokeWidth="1" opacity="0.6" />
        </svg>
      );
  }
}

export const StudioDock: React.FC<StudioDockProps> = ({
  activeFilter,
  onChangeFilter,
  params,
  onChangeParams,
  onSelectWallpaper,
  onRandomize,
  manualPaused,
  onTogglePause,
  savedPresets,
  onSavePreset,
  onDeletePreset,
  onLoadPreset,
  onExportPng,
  onRecordLoop,
  isRecordingLoop,
  supportsVideoExport,
  exportNotice,
}) => {
  const [collapsed, setCollapsed] = useState(false);
  const [showControls, setShowControls] = useState(true);
  const [showExportMenu, setShowExportMenu] = useState(false);

  const activePalette = getPaletteById(params.paletteId);
  const filteredWallpapers =
    activeFilter === 'all'
      ? WALLPAPERS
      : activeFilter === 'saved'
      ? []
      : WALLPAPERS.filter((w) => w.category === activeFilter);

  return (
    <section
      aria-label="Wallpaper Studio Controls"
      className="fixed bottom-4 left-4 right-4 z-20 mx-auto max-w-6xl pointer-events-none"
    >
      <div className="pointer-events-auto rounded-2xl bg-[#0B0D13]/84 backdrop-blur-xl border border-white/12 shadow-2xl overflow-hidden transition-all duration-200">
        {/* Studio Toolbar Strip */}
        <div className="flex flex-wrap items-center justify-between gap-3 px-4 py-3 border-b border-white/10">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {(
              [
                { id: 'all', label: 'All Styles' },
                { id: 'glitch', label: 'Glitch Art' },
                { id: 'psychedelic', label: 'Psychedelic' },
                { id: 'illusion', label: 'Illusions' },
                { id: 'saved', label: `Saved (${savedPresets.length})` },
              ] as { id: GalleryFilter; label: string }[]
            ).map((tab) => {
              const active = activeFilter === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => {
                    onChangeFilter(tab.id);
                    if (collapsed) setCollapsed(false);
                  }}
                  className={`px-3 py-1.5 rounded-lg text-xs font-medium whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[#C8FF32] ${
                    active
                      ? 'bg-white text-zinc-950'
                      : 'text-zinc-300 hover:text-white hover:bg-white/8'
                  }`}
                >
                  {tab.label}
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onTogglePause}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/8 hover:bg-white/14 text-zinc-100 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[#C8FF32]"
            >
              {manualPaused ? <Play className="w-3.5 h-3.5" /> : <Pause className="w-3.5 h-3.5" />}
              <span>{manualPaused ? 'Resume' : 'Pause'}</span>
            </button>

            <button
              type="button"
              onClick={onRandomize}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/8 hover:bg-white/14 text-zinc-100 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[#C8FF32]"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>Randomize</span>
            </button>

            <button
              type="button"
              onClick={onSavePreset}
              className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-medium bg-white/8 hover:bg-white/14 text-zinc-100 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[#C8FF32]"
            >
              <BookmarkPlus className="w-3.5 h-3.5" />
              <span>Save</span>
            </button>

            <div className="relative">
              <button
                type="button"
                onClick={() => setShowExportMenu((v) => !v)}
                className="inline-flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-xs font-semibold bg-[#C8FF32] hover:bg-[#d6ff66] text-zinc-950 whitespace-nowrap shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-white"
              >
                <Download className="w-3.5 h-3.5" />
                <span>{isRecordingLoop ? 'Recording...' : 'Export'}</span>
              </button>

              {showExportMenu && (
                <div className="absolute right-0 bottom-full mb-2 w-60 rounded-xl bg-[#0D1017] border border-white/15 shadow-2xl p-2 z-30">
                  <div className="px-2.5 py-1.5 text-[11px] text-zinc-400">
                    Download Wallpaper
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onExportPng(window.innerWidth * 2, window.innerHeight * 2, 'Screen Retina');
                      setShowExportMenu(false);
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-lg text-xs text-zinc-100 hover:bg-white/10 flex items-center justify-between"
                  >
                    <span>Current Screen PNG</span>
                    <span className="font-mono tabular-nums text-[11px] text-zinc-400">2x</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onExportPng(3840, 2160, '4K Desktop');
                      setShowExportMenu(false);
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-lg text-xs text-zinc-100 hover:bg-white/10 flex items-center justify-between"
                  >
                    <span>4K Desktop PNG</span>
                    <span className="font-mono tabular-nums text-[11px] text-zinc-400">3840×2160</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      onExportPng(1080, 2400, 'Mobile');
                      setShowExportMenu(false);
                    }}
                    className="w-full text-left px-2.5 py-2 rounded-lg text-xs text-zinc-100 hover:bg-white/10 flex items-center justify-between"
                  >
                    <span>Phone Wallpaper PNG</span>
                    <span className="font-mono tabular-nums text-[11px] text-zinc-400">1080×2400</span>
                  </button>
                  {supportsVideoExport && (
                    <button
                      type="button"
                      disabled={isRecordingLoop}
                      onClick={() => {
                        onRecordLoop();
                        setShowExportMenu(false);
                      }}
                      className="w-full text-left px-2.5 py-2 mt-1 border-t border-white/10 rounded-lg text-xs text-[#C8FF32] hover:bg-white/10 flex items-center justify-between disabled:opacity-50"
                    >
                      <span className="inline-flex items-center gap-1.5">
                        <Film className="w-3.5 h-3.5" />
                        <span>Record 5s Video Loop</span>
                      </span>
                      <span className="font-mono text-[11px] text-zinc-400">WebM</span>
                    </button>
                  )}
                </div>
              )}
            </div>

            <button
              type="button"
              onClick={() => setShowControls((v) => !v)}
              aria-label="Toggle parameter sliders"
              className={`p-2 rounded-lg transition-colors focus-visible:outline-2 focus-visible:outline-[#C8FF32] ${
                showControls && !collapsed
                  ? 'bg-white/14 text-white'
                  : 'text-zinc-400 hover:text-white hover:bg-white/8'
              }`}
            >
              <SlidersHorizontal className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => setCollapsed((v) => !v)}
              aria-label={collapsed ? 'Expand wallpaper studio' : 'Collapse wallpaper studio'}
              className="p-2 rounded-lg text-zinc-400 hover:text-white hover:bg-white/8 transition-colors focus-visible:outline-2 focus-visible:outline-[#C8FF32]"
            >
              {collapsed ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
            </button>
          </div>
        </div>

        {exportNotice && (
          <div className="px-4 py-1.5 bg-[#C8FF32]/12 border-b border-white/10 text-xs text-[#C8FF32]">
            {exportNotice}
          </div>
        )}

        {/* Collapsible Body: Wallpaper Strip + Live Tuning Sliders */}
        {!collapsed && (
          <div className="p-4 space-y-4 max-h-[42vh] overflow-y-auto studio-scroll">
            {/* Style / Preset Cards */}
            {activeFilter === 'saved' ? (
              savedPresets.length === 0 ? (
                <div className="py-5 text-center text-xs text-zinc-400">
                  No saved presets yet. Tune any wallpaper and click Save to store a custom preset.
                </div>
              ) : (
                <div className="flex gap-3 overflow-x-auto pb-1 studio-scroll">
                  {savedPresets.map((preset) => (
                    <div
                      key={preset.id}
                      className="group relative flex items-center gap-3 rounded-xl bg-white/[0.04] hover:bg-white/[0.09] border border-white/10 p-2.5 min-w-[215px] transition-colors"
                    >
                      <button
                        type="button"
                        onClick={() => onLoadPreset(preset)}
                        className="flex items-center gap-3 text-left flex-1 min-w-0 focus-visible:outline-2 focus-visible:outline-[#C8FF32]"
                      >
                        <img
                          src={preset.thumbnail}
                          alt={preset.name}
                          className="w-14 h-9 rounded-md object-cover border border-white/10 shrink-0"
                        />
                        <div className="min-w-0">
                          <div className="text-xs font-semibold text-white truncate">
                            {preset.name}
                          </div>
                          <div className="text-[11px] text-zinc-400 truncate">
                            {new Date(preset.createdAt).toLocaleDateString()}
                          </div>
                        </div>
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePreset(preset.id)}
                        aria-label={`Delete ${preset.name}`}
                        className="p-1.5 rounded-md text-zinc-500 hover:text-rose-400 hover:bg-white/10 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  ))}
                </div>
              )
            ) : (
              <div className="flex gap-2.5 overflow-x-auto pb-1 studio-scroll">
                {filteredWallpapers.map((item) => {
                  const selected = params.shaderId === item.id;
                  const itemPalette = selected ? activePalette : getPaletteById(item.defaultPaletteId);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onSelectWallpaper(item.id)}
                      className={`flex items-center gap-3 rounded-xl px-3 py-2.5 border text-left min-w-[210px] max-w-[240px] shrink-0 transition-colors focus-visible:outline-2 focus-visible:outline-[#C8FF32] ${
                        selected
                          ? 'bg-white/14 border-[#C8FF32]/70 text-white'
                          : 'bg-white/[0.035] border-white/10 text-zinc-300 hover:bg-white/[0.08]'
                      }`}
                    >
                      <ShaderThumbnailGlyph id={item.id} colors={itemPalette.colors} />
                      <div className="min-w-0">
                        <div className="text-xs font-semibold text-white truncate">
                          {item.title}
                        </div>
                        <div className="mt-0.5 text-[11px] text-zinc-400 truncate">
                          {item.categoryLabel}
                        </div>
                      </div>
                    </button>
                  );
                })}
              </div>
            )}

            {/* Real-Time Shader Parameter Controls */}
            {showControls && (
              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4 pt-3 border-t border-white/10 items-center">
                <label className="block">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-zinc-300 font-medium">Motion Speed</span>
                    <span className="font-mono tabular-nums text-zinc-400">
                      {params.speed.toFixed(2)}×
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.1}
                    max={2.0}
                    step={0.05}
                    value={params.speed}
                    onChange={(e) =>
                      onChangeParams({ ...params, speed: Number(e.target.value) })
                    }
                    className="w-full studio-slider"
                  />
                </label>

                <label className="block">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-zinc-300 font-medium">Warp & Glitch</span>
                    <span className="font-mono tabular-nums text-zinc-400">
                      {Math.round(params.intensity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.2}
                    max={1.5}
                    step={0.05}
                    value={params.intensity}
                    onChange={(e) =>
                      onChangeParams({ ...params, intensity: Number(e.target.value) })
                    }
                    className="w-full studio-slider"
                  />
                </label>

                <label className="block">
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-zinc-300 font-medium">Pattern Density</span>
                    <span className="font-mono tabular-nums text-zinc-400">
                      {Math.round(params.complexity * 100)}%
                    </span>
                  </div>
                  <input
                    type="range"
                    min={0.3}
                    max={1.5}
                    step={0.05}
                    value={params.complexity}
                    onChange={(e) =>
                      onChangeParams({ ...params, complexity: Number(e.target.value) })
                    }
                    className="w-full studio-slider"
                  />
                </label>

                {/* Color Palette Swatches */}
                <div>
                  <div className="flex items-center justify-between text-xs mb-1.5">
                    <span className="text-zinc-300 font-medium">Palette</span>
                    <span className="text-[11px] text-zinc-400 truncate max-w-[110px]">
                      {activePalette.name}
                    </span>
                  </div>
                  <div className="flex items-center gap-2">
                    {PALETTES.map((pal) => {
                      const active = pal.id === params.paletteId;
                      return (
                        <button
                          key={pal.id}
                          type="button"
                          title={pal.name}
                          aria-label={`Select ${pal.name} palette`}
                          onClick={() => onChangeParams({ ...params, paletteId: pal.id })}
                          className={`h-6 w-6 rounded-full border transition-transform focus-visible:outline-2 focus-visible:outline-white ${
                            active ? 'scale-115 border-white ring-2 ring-[#C8FF32]/60' : 'border-white/25 hover:scale-105'
                          }`}
                          style={{
                            background: `linear-gradient(135deg, ${pal.colors[0]} 0%, ${pal.colors[1]} 55%, ${pal.colors[2]} 100%)`,
                          }}
                        />
                      );
                    })}
                  </div>
                </div>

                {/* Cursor Reactivity Toggle */}
                <div className="flex items-center justify-between lg:justify-end gap-3">
                  <button
                    type="button"
                    onClick={() =>
                      onChangeParams({ ...params, cursorReactive: !params.cursorReactive })
                    }
                    className={`inline-flex items-center gap-2 px-3 py-2 rounded-xl border text-xs font-medium whitespace-nowrap transition-colors focus-visible:outline-2 focus-visible:outline-[#C8FF32] ${
                      params.cursorReactive
                        ? 'bg-[#C8FF32]/14 border-[#C8FF32]/60 text-white'
                        : 'bg-white/[0.04] border-white/12 text-zinc-400 hover:text-white'
                    }`}
                  >
                    <MousePointerClick className="w-3.5 h-3.5" />
                    <span>Touch Warp {params.cursorReactive ? 'On' : 'Off'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        )}
      </div>
    </section>
  );
};
