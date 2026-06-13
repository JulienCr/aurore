import * as Tone from 'tone';
import type { Soundscape } from './Soundscape';
import { midiToFreq } from './scales';

/** Physical home-row keys (layout-independent), low → high. */
const KEYS = ['KeyA', 'KeyS', 'KeyD', 'KeyF', 'KeyG', 'KeyH', 'KeyJ', 'KeyK', 'KeyL'];

/** Number of playable cello keys (for mapping notes → screen positions). */
export const CELLO_KEY_COUNT = KEYS.length;

/**
 * A bowed cello played on the keyboard's home row. Each key holds a note from
 * the current scale (low register); notes stay in harmony with pad and chimes.
 *
 * Two modes (toggle with `setArpMode`):
 *  - ensemble (default): all held keys sound together as a sustained chord.
 *  - arpeggio: holding 2+ keys cycles through them on the Transport clock.
 *
 * Timbre: a tightly-detuned sawtooth through a mostly-static warm filter, with a
 * peaking "body" resonance, light chorus and vibrato — a string, not the brassy
 * filter-sweep of before.
 */
export class CelloEngine {
  private readonly synth: Tone.PolySynth<Tone.MonoSynth>;
  private readonly body: Tone.Filter;
  private readonly vibrato: Tone.Vibrato;
  private readonly chorus: Tone.Chorus;
  private readonly arpLoop: Tone.Loop;

  private notes: number[] = [];
  private readonly held = new Set<number>(); // key indices physically down
  private readonly sustained = new Set<number>(); // frequencies currently bowed
  private arpMode = false;
  private arpActive = false;
  private arpIndex = 0;
  private arpCurrentIdx = -1; // key index the arp is currently sounding

  constructor(private readonly soundscape: Soundscape) {
    this.synth = new Tone.PolySynth(Tone.MonoSynth);
    this.synth.set({
      oscillator: { type: 'fatsawtooth', count: 2, spread: 14 },
      filter: { type: 'lowpass', Q: 0.6, rolloff: -12 },
      envelope: { attack: 0.18, decay: 0.4, sustain: 0.9, release: 0.9 },
      filterEnvelope: {
        attack: 0.25,
        decay: 0.5,
        sustain: 1.0,
        release: 1.0,
        baseFrequency: 900,
        octaves: 0.6, // barely opens → no brass "blat"
      },
      volume: -14,
    });
    this.synth.maxPolyphony = 8;

    this.body = new Tone.Filter({ type: 'peaking', frequency: 300, Q: 1.2, gain: 6 });
    this.vibrato = new Tone.Vibrato({ frequency: 5, depth: 0.09 });
    this.chorus = new Tone.Chorus({ frequency: 0.6, delayTime: 3, depth: 0.5, wet: 0.15 }).start();
    this.synth.chain(this.body, this.vibrato, this.chorus, soundscape.celloInput);

    this.arpLoop = new Tone.Loop((time) => this.arpTick(time), '4n');
    this.arpLoop.start(0);

    this.notes = this.buildNotes();
  }

  noteOn(code: string) {
    const i = KEYS.indexOf(code);
    if (i < 0 || this.held.has(i)) return;
    this.held.add(i);
    this.refreshMode();
  }

  noteOff(code: string) {
    const i = KEYS.indexOf(code);
    if (i < 0 || !this.held.has(i)) return;
    this.held.delete(i);
    this.refreshMode();
  }

  /** Switch between arpeggio and ensemble (chord) mode; returns the new state. */
  setArpMode(arp: boolean): boolean {
    this.arpMode = arp;
    this.refreshMode();
    return this.arpMode;
  }

  toggleArpMode(): boolean {
    return this.setArpMode(!this.arpMode);
  }

  /** Key indices currently sounding — for the visual gravity wells. */
  activeNoteIndices(): number[] {
    if (this.arpActive) return this.arpCurrentIdx >= 0 ? [this.arpCurrentIdx] : [];
    return [...this.held];
  }

  /** Rebuild the key→note map onto the (changed) current scale. */
  setScale() {
    this.synth.releaseAll();
    this.held.clear();
    this.sustained.clear();
    this.arpActive = false;
    this.arpCurrentIdx = -1;
    this.notes = this.buildNotes();
  }

  /** Reconcile what's sounding with the held keys and the current mode. */
  private refreshMode() {
    if (this.arpMode && this.held.size >= 2) {
      this.releaseSustained();
      if (!this.arpActive) this.arpIndex = 0;
      this.arpActive = true;
      return;
    }

    // Ensemble / single note: bow exactly the held notes as a sustained chord.
    this.arpActive = false;
    this.arpCurrentIdx = -1;
    const target = new Set([...this.held].map((i) => midiToFreq(this.notes[i])));
    for (const f of this.sustained) {
      if (!target.has(f)) {
        this.synth.triggerRelease(f);
        this.sustained.delete(f);
      }
    }
    for (const f of target) {
      if (!this.sustained.has(f)) {
        this.synth.triggerAttack(f);
        this.sustained.add(f);
      }
    }
  }

  private releaseSustained() {
    for (const f of this.sustained) this.synth.triggerRelease(f);
    this.sustained.clear();
  }

  private arpTick(time: number) {
    if (!this.arpActive) return;
    const indices = [...this.held].sort((a, b) => a - b);
    if (indices.length === 0) return;
    const idx = indices[this.arpIndex % indices.length];
    this.arpIndex++;
    this.arpCurrentIdx = idx;
    this.synth.triggerAttackRelease(midiToFreq(this.notes[idx]), '4n', time);
  }

  private buildNotes(): number[] {
    const { root, steps } = this.soundscape.scale;
    const low = root - 12; // one octave below the pad's root → cello register
    const notes: number[] = [];
    for (let o = 0; notes.length < KEYS.length; o++) {
      for (const s of steps) {
        notes.push(low + o * 12 + s);
        if (notes.length >= KEYS.length) break;
      }
    }
    return notes;
  }
}
