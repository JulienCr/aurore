import * as Tone from 'tone';
import type { Soundscape } from './Soundscape';
import { midiToFreq } from './scales';

interface Layer {
  gain: Tone.Gain;
  oscs: Tone.Oscillator[];
}

/**
 * The background pad / drone: two fixed 4-oscillator layers (A/B) that crossfade.
 * Scroll changes the "nappe" — the SILENT layer is instantly retuned to the new
 * chord (inaudible, so no pitch glide), then the two layers crossfade, swapping
 * roles. Because the oscillators are fixed and always running, the pad can never
 * exhaust polyphony (no cut-outs) and there's no portamento (no ugly pitch
 * slide). The filter breathes slowly, opening a touch while stirring.
 */
export class PadEngine {
  private readonly layers: Layer[];
  private readonly filter: Tone.Filter;
  private readonly chorus: Tone.Chorus;
  private static readonly VOICES = 4;

  private control = 0.5; // scroll 0..1 → target voicing register
  private currentRegister = -1;
  private activeIdx = 0;
  private readonly fadeTime = 1.4; // crossfade seconds
  private cooldown = 0; // gate so fast scrolls don't thrash crossfades
  private breath = 0;
  private activity = 0;
  private started = false;

  constructor(private readonly soundscape: Soundscape) {
    this.filter = new Tone.Filter({ type: 'lowpass', frequency: 700, Q: 0.6 });
    this.chorus = new Tone.Chorus({ frequency: 0.3, delayTime: 4, depth: 0.7, wet: 0.5 }).start();
    this.filter.connect(this.chorus);
    this.chorus.connect(soundscape.padInput);

    this.layers = [0, 1].map(() => {
      const gain = new Tone.Gain(0).connect(this.filter);
      const oscs = Array.from(
        { length: PadEngine.VOICES },
        () => new Tone.Oscillator({ type: 'sine', frequency: 220, volume: -19 }).connect(gain),
      );
      return { gain, oscs };
    });
  }

  start() {
    this.currentRegister = this.registerFor(this.control);
    const notes = this.chordFor(this.currentRegister);
    this.layers.forEach((layer) =>
      layer.oscs.forEach((o, i) => {
        o.frequency.value = notes[i];
        o.start();
      }),
    );
    this.layers[this.activeIdx].gain.gain.rampTo(1, 3.5); // soft fade-in
    this.started = true;
  }

  /** Crossfade onto the (changed) current scale at the same register. */
  setScale() {
    if (!this.started) return;
    this.crossfadeTo(this.registerFor(this.control));
  }

  /** Scroll-driven nappe selector (0..1) — picks which chord the drone holds. */
  setControl(level: number) {
    this.control = Math.min(1, Math.max(0, level));
  }

  /** How hard the user is stirring (0..1) — opens the filter a touch. */
  setActivity(level: number) {
    this.activity += (level - this.activity) * 0.08;
  }

  /** The currently sounding voicing register (for cymatics mode mapping). */
  get register(): number {
    return Math.max(0, this.currentRegister);
  }

  private registerFor(level: number): number {
    const max = Math.max(1, this.soundscape.pool.length - 7);
    return Math.round(level * max);
  }

  private chordFor(register: number): number[] {
    const pool = this.soundscape.pool;
    const start = Math.max(0, Math.min(pool.length - 7, register));
    return [start, start + 2, start + 4, start + 6].map((i) =>
      midiToFreq(pool[Math.min(i, pool.length - 1)]),
    );
  }

  /** Retune the silent layer to the new chord, then crossfade the two layers. */
  private crossfadeTo(register: number) {
    const next = 1 - this.activeIdx;
    const notes = this.chordFor(register);
    // Instant retune while silent → inaudible, so no pitch glide.
    this.layers[next].oscs.forEach((o, i) => {
      o.frequency.value = notes[i];
    });
    this.layers[next].gain.gain.rampTo(1, this.fadeTime);
    this.layers[this.activeIdx].gain.gain.rampTo(0, this.fadeTime);
    this.activeIdx = next;
    this.currentRegister = register;
  }

  update(dt: number) {
    // Scroll changes the nappe via a clean crossfade (no pitch slide). The
    // cooldown stops fast scrolls from restarting the crossfade every frame.
    this.cooldown -= dt;
    const target = this.registerFor(this.control);
    if (this.started && target !== this.currentRegister && this.cooldown <= 0) {
      this.crossfadeTo(target);
      this.cooldown = this.fadeTime * 0.6;
    }

    // Filter breathes slowly on its own, opening a touch while stirring.
    this.breath += dt;
    const breath = Math.sin(this.breath * 0.3) * 0.5 + 0.5; // 0..1
    this.filter.frequency.rampTo(700 + breath * 400 + this.activity * 700, 0.15);
  }
}
