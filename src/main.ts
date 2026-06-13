import './styles.css';
import { Vector3 } from 'three';
import * as Tone from 'tone';

import { Stage } from './scene/Stage';
import { ParticleField } from './scene/ParticleField';
import { AuroraVeils } from './scene/AuroraVeils';
import { Pointer } from './interaction/Pointer';
import { IdleDriver } from './idle/IdleDriver';
import { Soundscape } from './audio/Soundscape';
import { PadEngine } from './audio/PadEngine';
import { ChimeEngine } from './audio/ChimeEngine';
import { CelloEngine, CELLO_KEY_COUNT } from './audio/CelloEngine';
import { IntroOverlay } from './ui/IntroOverlay';
import { SettingsPanel } from './ui/SettingsPanel';
import { Fullscreen } from './ui/Fullscreen';
import { DroneHud } from './ui/DroneHud';
import { Toast } from './ui/Toast';
import { SCALES } from './audio/scales';
import {
  CELLO,
  DEFAULT_DENSITY,
  DENSITY,
  ENERGY,
  FIELD,
  INTERACTION,
  PALETTES,
  type Palette,
  paletteColors,
} from './config';

// --- Scene ---
const container = document.getElementById('scene')!;
const stage = new Stage(container);

let palette: Palette = PALETTES[0];
stage.setBackground(paletteColors(palette).background);

let density = DENSITY[DEFAULT_DENSITY];
let field = new ParticleField(stage.renderer, density, palette);
stage.scene.add(field.points);

const veils = new AuroraVeils(palette);
stage.scene.add(veils.group);

// --- Input ---
const pointer = new Pointer(stage.camera, stage.renderer.domElement);
const idle = new IdleDriver();

// --- Audio (built lazily on the first user gesture) ---
let soundscape: Soundscape | null = null;
let pad: PadEngine | null = null;
let chime: ChimeEngine | null = null;
let cello: CelloEngine | null = null;
let motionScale = 1;
let padOn = true;
let chimeOn = true;

async function startAudio() {
  await Tone.start();
  const transport = Tone.getTransport();
  transport.bpm.value = 90; // arpeggio tempo
  transport.start();
  soundscape = new Soundscape();
  pad = new PadEngine(soundscape);
  chime = new ChimeEngine(soundscape);
  cello = new CelloEngine(soundscape);
  pad.start();
  soundscape.setPadEnabled(padOn);
  soundscape.setChimeEnabled(chimeOn);
}

// --- UI ---
new IntroOverlay(startAudio);
new Fullscreen();
new SettingsPanel({
  onDensity(size) {
    if (size === density) return;
    density = size;
    stage.scene.remove(field.points);
    field.dispose();
    field = new ParticleField(stage.renderer, density, palette);
    field.setMotion(motionScale);
    stage.scene.add(field.points);
  },
  onPalette(id) {
    palette = PALETTES.find((p) => p.id === id) ?? palette;
    stage.setBackground(paletteColors(palette).background);
    field.setPalette(palette);
    veils.setPalette(palette);
  },
  onScale(id) {
    const s = SCALES.find((x) => x.id === id);
    if (!s || !soundscape) return;
    soundscape.setScale(s);
    pad?.setScale();
    cello?.setScale();
  },
  onMotion(scale) {
    motionScale = scale;
    field.setMotion(scale);
  },
  onVolume(v) {
    soundscape?.setVolume(v);
  },
});

// Clicking fires a little arpeggio at the pointer's height + a strong ripple.
pointer.onPress = () => {
  if (!chimeOn) return;
  field.pulse(pointer.world, 1.4);
  if (!chime) return;
  chime.arpeggio(pointer.ndc.y * 0.5 + 0.5, 0.6);
};

// Scrolling plays the drone's pitch: glides up as you scroll up, down as down.
const droneHud = new DroneHud();
let droneControl = 0.5;
pointer.onWheel = (deltaY) => {
  droneControl = Math.min(1, Math.max(0, droneControl - deltaY * 0.0009));
  droneHud.show(droneControl);
};

// The top-row 1 / 2 keys (which type "&" / "é" on AZERTY) toggle the two sound
// layers; the home row plays the cello. Match by physical key code so it works
// on any keyboard layout.
const toast = new Toast();
window.addEventListener('keydown', (e) => {
  if (e.code === 'Digit1') {
    padOn = !padOn;
    soundscape?.setPadEnabled(padOn);
    toast.show(`nappe ${padOn ? 'on' : 'off'}`);
  } else if (e.code === 'Digit2') {
    chimeOn = !chimeOn;
    soundscape?.setChimeEnabled(chimeOn);
    toast.show(`souris ${chimeOn ? 'on' : 'off'}`);
  } else if (e.code === 'Digit4') {
    if (cello) toast.show(`violoncelle ${cello.toggleArpMode() ? 'arpège' : 'ensemble'}`);
  } else if (!e.repeat) {
    cello?.noteOn(e.code); // ignored for non-cello keys
  }
});
window.addEventListener('keyup', (e) => cello?.noteOff(e.code));

// Map a cello key index (0..N-1) to a world position for its gravity well:
// spread left→right across the field, sitting a bit low (cello = grounded).
const celloWells: Vector3[] = Array.from({ length: CELLO.maxAttractors }, () => new Vector3());
function celloWellAt(index: number, out: Vector3): Vector3 {
  const t = CELLO_KEY_COUNT > 1 ? index / (CELLO_KEY_COUNT - 1) : 0.5;
  return out.set((t - 0.5) * 2 * FIELD.bounds[0] * 0.78, (-0.32 + t * 0.22) * FIELD.bounds[1], 0);
}

// --- Render loop ---
const activeWorld = new Vector3();
let lastChime = 0;
let idleChimeTimer = 0;
let energy = 0;
let clock = performance.now();
let elapsed = 0;

function frame() {
  const now = performance.now();
  const dt = Math.min((now - clock) / 1000, 0.05);
  clock = now;
  elapsed += dt;

  pointer.update();
  const idleSeconds = (now - pointer.lastMoveTime) / 1000;
  idle.update(dt, idleSeconds, INTERACTION.idleDelay);

  // When the mouse layer is off, the pointer drives neither sound nor particles
  // — the field just drifts on its own.
  let strength = 0;
  if (chimeOn) {
    if (idle.active) {
      activeWorld.copy(idle.target);
      strength = INTERACTION.idleStrength;
      idleChimeTimer += dt;
      if (idleChimeTimer >= INTERACTION.idleChimeInterval) {
        idleChimeTimer = 0;
        chime?.trigger(idle.height, 0.18 + Math.random() * 0.12);
        field.pulse(activeWorld, 0.45);
      }
    } else {
      const speedFactor = Math.min(1, pointer.speed / INTERACTION.refSpeed);
      activeWorld.copy(pointer.world);
      strength = INTERACTION.baseStrength + (1 - INTERACTION.baseStrength) * speedFactor;
      idleChimeTimer = 0;
      if (pointer.speed > INTERACTION.chimeSpeedGate && now - lastChime > INTERACTION.chimeThrottleMs) {
        lastChime = now;
        chime?.trigger(pointer.ndc.y * 0.5 + 0.5, Math.min(1, 0.25 + speedFactor));
        field.pulse(pointer.world, 0.5 + speedFactor * 0.6);
      }
    }
  } else {
    activeWorld.copy(pointer.world);
    idleChimeTimer = 0;
  }

  // Audio-reactive energy: the overall sound level lifts brightness + bloom.
  const level = soundscape ? soundscape.getLevel() : 0;
  energy += (Math.min(1, level * ENERGY.levelGain) - energy) * ENERGY.smoothing;

  // Drone first, so the field can react to the note actually sounding.
  pad?.setControl(droneControl);
  pad?.setActivity(strength);
  pad?.update(dt);

  // Cymatics: the nappe's register picks the standing-wave modes; the pattern
  // fades out when the nappe is muted.
  // n is always > m, otherwise the Chladni function vanishes (no pattern).
  const reg = pad ? pad.register : 0;
  const m = 2 + (reg % 4); // 2..5
  const n = m + 1 + (reg % 3); // m+1 .. m+3
  field.setChladni(padOn && pad ? 1 : 0, m, n);

  // Cello: the notes currently sounding become gravity wells in the field. Each
  // carries its note index as a stable id so its fade is independent per note.
  const celloActive = cello ? cello.activeNoteIndices() : [];
  const wells: { id: number; pos: Vector3 }[] = [];
  for (let k = 0; k < Math.min(celloActive.length, CELLO.maxAttractors); k++) {
    wells.push({ id: celloActive[k], pos: celloWellAt(celloActive[k], celloWells[k]) });
  }
  field.setCelloAttractors(wells);

  field.setMouse(activeWorld, strength);
  field.setEnergy(energy);
  field.update(dt, elapsed);
  veils.update(dt);
  stage.update(elapsed);
  stage.setBloomBoost(energy);

  // Hide the cursor once the pointer has been still for a moment.
  document.body.classList.toggle('immersive', idleSeconds > 2.5);

  stage.render();
  requestAnimationFrame(frame);
}

requestAnimationFrame(frame);
