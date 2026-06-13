import { Color } from 'three';

/**
 * Centralised, tweakable constants. Everything that shapes the look, feel and
 * sound lives here so the rest of the code stays declarative.
 */

export interface Palette {
  id: string;
  name: string;
  background: number; // scene clear color
  /** Bottom → middle → top gradient colours of the veils / particle field. */
  colA: number;
  colB: number;
  colC: number;
  /** Complementary accent: colour particles shift toward in a cello gravity well. */
  cello: number;
}

export const PALETTES: Palette[] = [
  {
    id: 'aurore-verte',
    name: 'Aurore verte',
    background: 0x04070e,
    colA: 0x1f9d6b, // green
    colB: 0x2ad0c0, // teal
    colC: 0x7b5be0, // violet
    cello: 0xffae5c, // warm amber (complement of teal/green)
  },
  {
    id: 'crepuscule-violet',
    name: 'Crépuscule violet',
    background: 0x080510,
    colA: 0x6a3bd6, // violet
    colB: 0xc14bb0, // magenta
    colC: 0xff8fd6, // rose
    cello: 0x7dffb0, // mint green (complement of violet/magenta)
  },
  {
    id: 'glacier-teal',
    name: 'Glacier teal',
    background: 0x03080f,
    colA: 0x1f8fc4, // deep cyan
    colB: 0x46d2e6, // teal
    colC: 0xcdf3ff, // ice white
    cello: 0xff9a5a, // warm coral (complement of cyan)
  },
];

/** Particle-field texture sizes per density preset. Particle count = size². */
export const DENSITY: Record<'low' | 'moyenne' | 'haute', number> = {
  low: 140, // ~20k
  moyenne: 220, // ~48k
  haute: 300, // ~90k
};

export const DEFAULT_DENSITY: keyof typeof DENSITY = 'moyenne';

/** Flow-field / particle simulation tunables (world units). */
export const FIELD = {
  bounds: [46, 30, 18] as [number, number, number],
  flowScale: 0.028, // spatial frequency of the curl noise
  flowSpeed: 2.4, // base drift speed (units/s)
  mouseRadius: 23, // influence radius of the pointer
  mousePush: 8, // outward "part the mist" strength
  particleSize: 7, // base on-screen point diameter (px) at field centre
  minLife: 2.0,
  maxLife: 8.0,
};

/** Audio-reactive coupling: how much the overall sound level lifts visuals. */
export const ENERGY = {
  smoothing: 0.16, // how fast `energy` follows the meter
  levelGain: 4, // maps meter level (0..~0.25) → 0..1 energy
  bloomBoost: 0.5, // extra bloom strength at full energy
};

/** Chladni / cymatics: the drone's note shapes the standing-wave pattern the
 * particles settle into (they gather on the nodal lines). */
export const CHLADNI = {
  strength: 3.2, // pull toward the nodal lines (in the x-y plane)
  zPull: 0.5, // gentle flattening into a sheet so the figure reads
  smoothing: 0.05, // how fast the pattern morphs when the nappe changes
};

/** Cello: each played note is a gravity well that gathers particles into a knot. */
export const CELLO = {
  maxAttractors: 6, // max simultaneous wells (a held chord)
  radius: 33, // vortex influence radius (world units)
  strength: 5.5, // how hard the vortex dominates the background flow
  smoothing: 0.035, // fade the gather force in/out (lower = gentler/longer)
  colorSmoothing: 0.012, // slower, separate fade for the complementary colour
};

/** Per-note ripples that shove the particles outward (sound → visual link). */
export const PULSE = {
  count: 8, // concurrent ripples (ring buffer size)
  life: 1.6, // seconds a ripple lives
  speed: 24, // ring expansion speed (units/s)
  force: 16, // outward impulse strength
  band: 5, // ring thickness
};

export const CAMERA = {
  distance: 72,
  driftX: 6,
  driftY: 4,
  driftSpeedX: 0.05,
  driftSpeedY: 0.043,
};

export const BLOOM = {
  strength: 0.42,
  radius: 0.45,
  threshold: 0.16,
};

/** Interaction → response mapping. */
export const INTERACTION = {
  /** Baseline stirring strength applied whenever the user is present. */
  baseStrength: 0.45,
  /** Pointer speed (px/s) that maps to full stirring strength. */
  refSpeed: 2200,
  /** Min ms between chimes while sweeping the pointer. */
  chimeThrottleMs: 110,
  /** Min pointer speed (px/s) below which sweeping does not chime. */
  chimeSpeedGate: 90,
  /** Seconds of stillness before the idle driver takes over. */
  idleDelay: 6.5,
  /** Idle chime cadence (s). */
  idleChimeInterval: 2.4,
  /** Stirring strength applied by the idle driver. */
  idleStrength: 0.28,
};

/** Pre-resolve palette colours to THREE.Color (linear) for shader uniforms. */
export function paletteColors(p: Palette) {
  return {
    colA: new Color(p.colA),
    colB: new Color(p.colB),
    colC: new Color(p.colC),
    cello: new Color(p.cello),
    background: new Color(p.background),
  };
}
