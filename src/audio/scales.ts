/**
 * Musical scales. Everything the synths play is quantised onto one of these,
 * so the result is always consonant — you can never hit a "wrong" note.
 */

export interface Scale {
  id: string;
  name: string;
  /** Root note as a MIDI number (e.g. 54 = F#3). */
  root: number;
  /** Semitone offsets within one octave. */
  steps: number[];
}

export const SCALES: Scale[] = [
  { id: 'penta-majeure', name: 'Pentatonique majeure', root: 54, steps: [0, 2, 4, 7, 9] },
  { id: 'penta-mineure', name: 'Pentatonique mineure', root: 52, steps: [0, 3, 5, 7, 10] },
  { id: 'dorien', name: 'Dorien', root: 50, steps: [0, 2, 3, 5, 7, 9, 10] },
  { id: 'lydien', name: 'Lydien', root: 53, steps: [0, 2, 4, 6, 7, 9, 11] },
];

export const DEFAULT_SCALE = SCALES[0];

/** Convert a MIDI note number to frequency in Hz (equal temperament, A4=440). */
export function midiToFreq(midi: number): number {
  return 440 * Math.pow(2, (midi - 69) / 12);
}

/**
 * Build an ascending pool of MIDI notes spanning `octaves` octaves from the
 * scale root. Used to quantise a continuous control value onto the scale.
 */
export function buildPool(scale: Scale, octaves = 4): number[] {
  const pool: number[] = [];
  for (let o = 0; o < octaves; o++) {
    for (const step of scale.steps) {
      pool.push(scale.root + o * 12 + step);
    }
  }
  return pool;
}

/**
 * Map a normalised height (0 = bottom/low, 1 = top/high) to a frequency on the
 * scale. Pure function — covered by unit tests.
 */
export function quantizeHeight(height: number, pool: number[]): number {
  const clamped = Math.min(1, Math.max(0, height));
  const index = Math.round(clamped * (pool.length - 1));
  return midiToFreq(pool[index]);
}
