export type WallpaperCategory = 'glitch' | 'psychedelic' | 'illusion';

export type WallpaperShaderId =
  | 'glitch-tear'
  | 'pixel-rift'
  | 'hyper-static'
  | 'liquid-kaleidoscope'
  | 'fractal-mandala'
  | 'acid-ripple'
  | 'hypnotic-vortex'
  | 'moire-interference'
  | 'kinetic-checkers';

export interface PalettePreset {
  id: string;
  name: string;
  colors: [string, string, string]; // 3 hex colors passed as uniforms
}

export interface WallpaperParams {
  shaderId: WallpaperShaderId;
  paletteId: string;
  speed: number; // 0.1 to 2.0
  intensity: number; // 0.1 to 1.5
  complexity: number; // 0.2 to 1.5
  cursorReactive: boolean;
}

export interface WallpaperDefinition {
  id: WallpaperShaderId;
  title: string;
  category: WallpaperCategory;
  categoryLabel: string;
  description: string;
  shaderIndex: number; // 0..8 passed into GLSL
  defaultPaletteId: string;
  defaultSpeed: number;
  defaultIntensity: number;
  defaultComplexity: number;
}

export interface SavedWallpaperPreset {
  id: string;
  name: string;
  createdAt: number;
  thumbnail: string;
  params: WallpaperParams;
}

export type PowerMode = 'auto' | 'performance' | 'balanced' | 'saver';

export interface PowerPolicyConfig {
  mode: PowerMode;
  autoThresholdPercent: number; // default 25
  pauseWhenHidden: boolean;
  idleThrottleSeconds: number; // 0 = off, else e.g. 45s
  oledDimmingInSaver: boolean;
}

export interface BatterySensorState {
  supported: boolean;
  level: number | null; // 0..100
  charging: boolean | null;
}

export interface PowerOptimizerSnapshot {
  effectiveTier: 'performance' | 'balanced' | 'saver' | 'paused';
  saverActive: boolean;
  reason: string;
  targetFps: number;
  actualFps: number;
  frameTimeMs: number;
  renderScale: number; // 0.45..1.0
  renderWidth: number;
  renderHeight: number;
  shaderQuality: number; // 0.35..1.0
  luminanceCap: number; // 0.68..1.0
  estimatedPowerSavedPercent: number;
  isTabHidden: boolean;
  isIdle: boolean;
  isReducedMotion: boolean;
  battery: BatterySensorState;
}
