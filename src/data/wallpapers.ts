import { PalettePreset, WallpaperDefinition } from '../types/wallpaper';

export const PALETTES: PalettePreset[] = [
  {
    id: 'ultraviolet',
    name: 'Ultraviolet Prism',
    colors: ['#0D0526', '#7C3AED', '#22D3EE'],
  },
  {
    id: 'acid-lime',
    name: 'Acid Phosphor',
    colors: ['#07110A', '#10B981', '#C8FF32'],
  },
  {
    id: 'infrared',
    name: 'Infrared Thermal',
    colors: ['#16060D', '#F43F5E', '#FBBF24'],
  },
  {
    id: 'chromatic-op',
    name: 'Monochrome Op',
    colors: ['#050507', '#71717A', '#FAFAFA'],
  },
  {
    id: 'solar-flare',
    name: 'Solar Mirage',
    colors: ['#1A0904', '#EA580C', '#FDE047'],
  },
  {
    id: 'deep-abyss',
    name: 'Bioluminescent',
    colors: ['#030C18', '#0284C7', '#67E8F9'],
  },
];

export const WALLPAPERS: WallpaperDefinition[] = [
  // Glitch Art
  {
    id: 'glitch-tear',
    title: 'Signal Tear',
    category: 'glitch',
    categoryLabel: 'Glitch Art',
    description: 'Chromatic RGB splitting with horizontal scanline displacement and VHS jitter.',
    shaderIndex: 0,
    defaultPaletteId: 'infrared',
    defaultSpeed: 0.9,
    defaultIntensity: 1.0,
    defaultComplexity: 0.9,
  },
  {
    id: 'pixel-rift',
    title: 'Pixel Rift',
    category: 'glitch',
    categoryLabel: 'Glitch Art',
    description: 'Diagonal data-moshing fracture blocks across a glowing phosphor subpixel grid.',
    shaderIndex: 1,
    defaultPaletteId: 'acid-lime',
    defaultSpeed: 0.85,
    defaultIntensity: 1.05,
    defaultComplexity: 1.0,
  },
  {
    id: 'hyper-static',
    title: 'Hyper Static',
    category: 'glitch',
    categoryLabel: 'Glitch Art',
    description: 'Phase-shifted feedback echoes with high-contrast digital tearing bursts.',
    shaderIndex: 2,
    defaultPaletteId: 'ultraviolet',
    defaultSpeed: 1.0,
    defaultIntensity: 0.95,
    defaultComplexity: 0.85,
  },

  // Psychedelic Patterns
  {
    id: 'liquid-kaleidoscope',
    title: 'Liquid Kaleidoscope',
    category: 'psychedelic',
    categoryLabel: 'Psychedelic',
    description: 'Domain-warped plasma mirrored across rhythmic radial symmetry folds.',
    shaderIndex: 3,
    defaultPaletteId: 'ultraviolet',
    defaultSpeed: 0.75,
    defaultIntensity: 1.0,
    defaultComplexity: 1.0,
  },
  {
    id: 'fractal-mandala',
    title: 'Fractal Mandala',
    category: 'psychedelic',
    categoryLabel: 'Psychedelic',
    description: 'Recursive polar fold geometry with breathing iridescent bloom rings.',
    shaderIndex: 4,
    defaultPaletteId: 'solar-flare',
    defaultSpeed: 0.7,
    defaultIntensity: 0.95,
    defaultComplexity: 1.1,
  },
  {
    id: 'acid-ripple',
    title: 'Acid Ripple',
    category: 'psychedelic',
    categoryLabel: 'Psychedelic',
    description: 'Multi-octave liquid interference currents with vivid iridescent phase shifting.',
    shaderIndex: 5,
    defaultPaletteId: 'acid-lime',
    defaultSpeed: 0.85,
    defaultIntensity: 1.0,
    defaultComplexity: 0.9,
  },

  // Animated Illusions
  {
    id: 'hypnotic-vortex',
    title: 'Hypnotic Vortex',
    category: 'illusion',
    categoryLabel: 'Optical Illusion',
    description: 'Counter-rotating Op-Art spiral tunnel producing depth and motion aftereffects.',
    shaderIndex: 6,
    defaultPaletteId: 'chromatic-op',
    defaultSpeed: 0.9,
    defaultIntensity: 1.0,
    defaultComplexity: 1.0,
  },
  {
    id: 'moire-interference',
    title: 'Moiré Lattice',
    category: 'illusion',
    categoryLabel: 'Optical Illusion',
    description: 'Dual rotating high-frequency line gratings generating phantom wave bands.',
    shaderIndex: 7,
    defaultPaletteId: 'deep-abyss',
    defaultSpeed: 0.65,
    defaultIntensity: 0.9,
    defaultComplexity: 1.05,
  },
  {
    id: 'kinetic-checkers',
    title: 'Kinetic Checkers',
    category: 'illusion',
    categoryLabel: 'Optical Illusion',
    description: 'Hyperbolic undulating grid where straight planes bend in rhythmic motion.',
    shaderIndex: 8,
    defaultPaletteId: 'chromatic-op',
    defaultSpeed: 0.8,
    defaultIntensity: 1.0,
    defaultComplexity: 0.95,
  },
];

export function getPaletteById(id: string): PalettePreset {
  return PALETTES.find((p) => p.id === id) ?? PALETTES[0];
}

export function getWallpaperById(id: string): WallpaperDefinition {
  return WALLPAPERS.find((w) => w.id === id) ?? WALLPAPERS[0];
}

export function hexToRgbNormalized(hex: string): [number, number, number] {
  const clean = hex.replace('#', '');
  const num = parseInt(clean, 16);
  const r = ((num >> 16) & 255) / 255;
  const g = ((num >> 8) & 255) / 255;
  const b = (num & 255) / 255;
  return [r, g, b];
}
