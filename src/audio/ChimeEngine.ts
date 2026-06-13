import * as Tone from 'tone';
import type { Soundscape } from './Soundscape';
import { midiToFreq, quantizeHeight } from './scales';

/**
 * The crystalline chime: a bell-like FM poly-synth triggered by gestures. Pitch
 * is quantised from the pointer height onto the current scale; a ping-pong delay
 * adds shimmer. Sweeping sprinkles single notes; clicking fires a short arpeggio.
 */
export class ChimeEngine {
  private readonly synth: Tone.PolySynth<Tone.FMSynth>;
  private readonly delay: Tone.PingPongDelay;

  constructor(private readonly soundscape: Soundscape) {
    this.synth = new Tone.PolySynth(Tone.FMSynth);
    this.synth.set({
      harmonicity: 2.8,
      modulationIndex: 7,
      oscillator: { type: 'sine' },
      modulation: { type: 'sine' },
      envelope: { attack: 0.001, decay: 0.4, sustain: 0, release: 2.2 },
      modulationEnvelope: { attack: 0.002, decay: 0.2, sustain: 0, release: 0.5 },
      volume: -7,
    });
    this.synth.maxPolyphony = 24;

    this.delay = new Tone.PingPongDelay({ delayTime: '8n.', feedback: 0.32, wet: 0.28 });
    this.synth.connect(this.delay);
    this.delay.connect(soundscape.chimeInput);
  }

  /** height: 0 (low) .. 1 (high); velocity 0..1. */
  trigger(height: number, velocity: number) {
    const freq = quantizeHeight(height, this.soundscape.pool);
    this.synth.triggerAttackRelease(freq, '2n', undefined, clampVel(velocity));
  }

  /** A short rising arpeggio for clicks. */
  arpeggio(height: number, velocity: number) {
    const pool = this.soundscape.pool;
    const base = Math.round(Math.min(1, Math.max(0, height)) * (pool.length - 1));
    const now = Tone.now();
    [0, 2, 4, 5].forEach((step, k) => {
      const i = Math.min(pool.length - 1, base + step);
      this.synth.triggerAttackRelease(
        midiToFreq(pool[i]),
        '2n',
        now + k * 0.08,
        clampVel(velocity * (1 - k * 0.12)),
      );
    });
  }
}

function clampVel(v: number): number {
  return Math.min(1, Math.max(0.05, v));
}
