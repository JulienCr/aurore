import * as Tone from 'tone';
import { buildPool, DEFAULT_SCALE, type Scale } from './scales';

/**
 * The master audio chain and the shared musical state (scale + note pool).
 * Pad and chime engines connect to `padInput` / `chimeInput`; everything is
 * summed, reverberated and limited before the destination.
 */
export class Soundscape {
  readonly padInput: Tone.Gain;
  readonly chimeInput: Tone.Gain;
  readonly celloInput: Tone.Gain;
  private readonly master: Tone.Gain;
  private readonly reverb: Tone.Reverb;
  private readonly limiter: Tone.Limiter;
  private readonly meter: Tone.Meter;

  scale: Scale = DEFAULT_SCALE;
  pool: number[] = buildPool(DEFAULT_SCALE);

  constructor() {
    this.limiter = new Tone.Limiter(-1).toDestination();
    this.meter = new Tone.Meter({ normalRange: true, smoothing: 0.85 });
    this.limiter.connect(this.meter); // tap for audio-reactive visuals
    this.reverb = new Tone.Reverb({ decay: 9, preDelay: 0.02, wet: 0.5 }).connect(this.limiter);
    this.master = new Tone.Gain(0.9).connect(this.reverb);
    this.padInput = new Tone.Gain(1).connect(this.master);
    this.chimeInput = new Tone.Gain(1).connect(this.master);
    this.celloInput = new Tone.Gain(1).connect(this.master);
  }

  /** Current overall output level, ~0..1 (linear). */
  getLevel(): number {
    const v = this.meter.getValue();
    return typeof v === 'number' ? v : v[0];
  }

  /** Mute / unmute the pad (nappe) bus. */
  setPadEnabled(on: boolean) {
    this.padInput.gain.rampTo(on ? 1 : 0, 0.3);
  }

  /** Mute / unmute the chime (mouse-reaction) bus. */
  setChimeEnabled(on: boolean) {
    this.chimeInput.gain.rampTo(on ? 1 : 0, 0.3);
  }

  setScale(scale: Scale) {
    this.scale = scale;
    this.pool = buildPool(scale);
  }

  setVolume(v: number) {
    this.master.gain.rampTo(v, 0.2);
  }
}
