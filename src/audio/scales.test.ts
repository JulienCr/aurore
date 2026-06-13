import { describe, expect, it } from 'vitest';
import { buildPool, midiToFreq, quantizeHeight, SCALES } from './scales';

describe('midiToFreq', () => {
  it('maps A4 (69) to 440 Hz', () => {
    expect(midiToFreq(69)).toBeCloseTo(440, 5);
  });
  it('maps an octave up to double the frequency', () => {
    expect(midiToFreq(81)).toBeCloseTo(880, 5);
  });
});

describe('buildPool', () => {
  it('spans octaves × steps notes, ascending', () => {
    const scale = SCALES[0]; // penta majeure, 5 steps
    const pool = buildPool(scale, 4);
    expect(pool).toHaveLength(20);
    for (let i = 1; i < pool.length; i++) {
      expect(pool[i]).toBeGreaterThan(pool[i - 1]);
    }
  });
});

describe('quantizeHeight', () => {
  const pool = buildPool(SCALES[0], 4);

  it('returns the lowest note at height 0', () => {
    expect(quantizeHeight(0, pool)).toBeCloseTo(midiToFreq(pool[0]), 5);
  });
  it('returns the highest note at height 1', () => {
    expect(quantizeHeight(1, pool)).toBeCloseTo(midiToFreq(pool[pool.length - 1]), 5);
  });
  it('clamps out-of-range input', () => {
    expect(quantizeHeight(-5, pool)).toBeCloseTo(midiToFreq(pool[0]), 5);
    expect(quantizeHeight(5, pool)).toBeCloseTo(midiToFreq(pool[pool.length - 1]), 5);
  });
  it('is monotonic in height', () => {
    let prev = quantizeHeight(0, pool);
    for (let h = 0.1; h <= 1; h += 0.1) {
      const f = quantizeHeight(h, pool);
      expect(f).toBeGreaterThanOrEqual(prev);
      prev = f;
    }
  });
});
