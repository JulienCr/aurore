import {
  AdditiveBlending,
  BufferAttribute,
  BufferGeometry,
  type DataTexture,
  Points,
  ShaderMaterial,
  Vector3,
  type WebGLRenderer,
} from 'three';
import { GPUComputationRenderer, type Variable } from 'three/examples/jsm/misc/GPUComputationRenderer.js';
import { PARTICLE_SIM_GLSL } from './shaders/particleSim';
import { PARTICLE_FRAG, PARTICLE_VERT } from './shaders/particleRender';
import { CELLO, CHLADNI, FIELD, type Palette, paletteColors, PULSE } from '../config';

/**
 * A field of GPU-simulated particles drifting along a curl-noise flow field,
 * parted/swirled by the pointer and shoved by sound ripples. Positions live in a
 * ping-pong float texture (GPUComputationRenderer); the render pass reads them
 * back per-particle. Ripples are stored in a small ring buffer of (position,
 * age, strength), shared by reference with both the sim and render shaders.
 */
export class ParticleField {
  readonly points: Points;
  private readonly gpu: GPUComputationRenderer;
  private readonly posVar: Variable;
  private readonly material: ShaderMaterial;
  private readonly mouse = new Vector3();
  private mouseStrength = 0;
  private energy = 0;

  // Chladni pattern state (smoothed toward targets so it morphs between notes).
  private chladniAmp = 0;
  private chladniTarget = 0;
  private modeM = 2;
  private modeN = 3;
  private modeMTarget = 2;
  private modeNTarget = 3;

  // Cello attractors (gravity wells from played notes).
  private readonly celloPos = new Float32Array(CELLO.maxAttractors * 3);
  private celloCount = 0;
  private celloStrength = 0;
  private celloColorMix = 0; // slower fade, just for the colour shift
  private celloTarget = 0;

  // Ripple ring buffer (flat arrays so they upload straight as uniform arrays).
  private readonly pulsePos = new Float32Array(PULSE.count * 3);
  private readonly pulseAge = new Float32Array(PULSE.count).fill(-1);
  private readonly pulseStr = new Float32Array(PULSE.count);
  private pulseIdx = 0;

  constructor(renderer: WebGLRenderer, size: number, palette: Palette) {
    // --- Simulation ---
    this.gpu = new GPUComputationRenderer(size, size, renderer);
    const tex = this.gpu.createTexture();
    this.fillPositions(tex);

    this.posVar = this.gpu.addVariable('texturePosition', PARTICLE_SIM_GLSL, tex);
    this.gpu.setVariableDependencies(this.posVar, [this.posVar]);

    const su = this.posVar.material.uniforms;
    su.uTime = { value: 0 };
    su.uDelta = { value: 0 };
    su.uMouse = { value: new Vector3() };
    su.uMouseStrength = { value: 0 };
    su.uMouseRadius = { value: FIELD.mouseRadius };
    su.uMousePush = { value: FIELD.mousePush };
    su.uBounds = { value: new Vector3(...FIELD.bounds) };
    su.uFlowScale = { value: FIELD.flowScale };
    su.uFlowSpeed = { value: FIELD.flowSpeed };
    su.uMinLife = { value: FIELD.minLife };
    su.uLifeRange = { value: FIELD.maxLife - FIELD.minLife };
    su.uEnergy = { value: 0 };
    su.uChladni = { value: 0 };
    su.uChladniZ = { value: 0 };
    su.uModeM = { value: 2 };
    su.uModeN = { value: 3 };
    su.uCello = { value: this.celloPos };
    su.uCelloCount = { value: 0 };
    su.uCelloStrength = { value: 0 };
    su.uCelloRadius = { value: CELLO.radius };
    su.uPulses = { value: this.pulsePos };
    su.uPulseT = { value: this.pulseAge };
    su.uPulseStr = { value: this.pulseStr };
    su.uPulseLife = { value: PULSE.life };
    su.uPulseSpeed = { value: PULSE.speed };
    su.uPulseForce = { value: PULSE.force };
    su.uPulseBand = { value: PULSE.band };

    const err = this.gpu.init();
    if (err) console.error('GPUComputationRenderer init failed:', err);

    // --- Render geometry: one vertex per particle, carrying its texel coord. ---
    const count = size * size;
    const geom = new BufferGeometry();
    const positions = new Float32Array(count * 3); // overwritten in the shader
    const refs = new Float32Array(count * 2);
    for (let i = 0; i < count; i++) {
      refs[i * 2] = ((i % size) + 0.5) / size;
      refs[i * 2 + 1] = (Math.floor(i / size) + 0.5) / size;
    }
    geom.setAttribute('position', new BufferAttribute(positions, 3));
    geom.setAttribute('aRef', new BufferAttribute(refs, 2));

    const c = paletteColors(palette);
    this.material = new ShaderMaterial({
      uniforms: {
        uPositions: { value: null },
        uSize: { value: FIELD.particleSize },
        uPixelRatio: { value: renderer.getPixelRatio() },
        uMouse: { value: new Vector3() },
        uMouseRadius: { value: FIELD.mouseRadius },
        uColA: { value: c.colA },
        uColB: { value: c.colB },
        uColC: { value: c.colC },
        uBounds: { value: new Vector3(...FIELD.bounds) },
        uEnergy: { value: 0 },
        uPulses: { value: this.pulsePos },
        uPulseT: { value: this.pulseAge },
        uPulseLife: { value: PULSE.life },
        uPulseSpeed: { value: PULSE.speed },
        uCello: { value: this.celloPos },
        uCelloCount: { value: 0 },
        uCelloRadius: { value: CELLO.radius },
        uCelloMix: { value: 0 },
        uCelloColor: { value: c.cello },
      },
      vertexShader: PARTICLE_VERT,
      fragmentShader: PARTICLE_FRAG,
      transparent: true,
      depthWrite: false,
      blending: AdditiveBlending,
    });

    this.points = new Points(geom, this.material);
    this.points.frustumCulled = false;
  }

  private fillPositions(tex: DataTexture) {
    const data = tex.image.data as unknown as Float32Array;
    const [bx, by, bz] = FIELD.bounds;
    for (let i = 0; i < data.length; i += 4) {
      data[i] = (Math.random() * 2 - 1) * bx;
      data[i + 1] = (Math.random() * 2 - 1) * by;
      data[i + 2] = (Math.random() * 2 - 1) * bz;
      data[i + 3] = FIELD.minLife + Math.random() * (FIELD.maxLife - FIELD.minLife);
    }
  }

  /** Set the pointer's world position and current stirring strength (0..~1). */
  setMouse(world: Vector3, strength: number) {
    this.mouse.copy(world);
    this.mouseStrength = strength;
  }

  /** Overall audio energy (0..1) — lifts brightness and quickens the drift. */
  setEnergy(e: number) {
    this.energy = e;
  }

  /** Cymatics: `amp` (0..1) fades the pattern in/out; `m`,`n` set its shape. */
  setChladni(amp: number, m: number, n: number) {
    this.chladniTarget = amp;
    this.modeMTarget = m;
    this.modeNTarget = n;
  }

  /** Cello gravity wells: world positions of the notes currently sounding. */
  setCelloAttractors(points: Vector3[], strength: number) {
    const n = Math.min(points.length, CELLO.maxAttractors);
    if (n > 0) {
      for (let i = 0; i < n; i++) {
        this.celloPos[i * 3] = points[i].x;
        this.celloPos[i * 3 + 1] = points[i].y;
        this.celloPos[i * 3 + 2] = points[i].z;
      }
      this.celloCount = n;
      this.celloTarget = strength;
    } else {
      // Released: keep the last wells active so the force + colour fade out
      // gradually (they're cleared in update() once fully faded).
      this.celloTarget = 0;
    }
  }

  /** Emit a ripple from `world` — call this whenever a note plays. */
  pulse(world: Vector3, strength: number) {
    const i = this.pulseIdx;
    this.pulsePos[i * 3] = world.x;
    this.pulsePos[i * 3 + 1] = world.y;
    this.pulsePos[i * 3 + 2] = world.z;
    this.pulseAge[i] = 0;
    this.pulseStr[i] = strength;
    this.pulseIdx = (i + 1) % PULSE.count;
  }

  setPalette(p: Palette) {
    const c = paletteColors(p);
    this.material.uniforms.uColA.value = c.colA;
    this.material.uniforms.uColB.value = c.colB;
    this.material.uniforms.uColC.value = c.colC;
    this.material.uniforms.uCelloColor.value = c.cello;
  }

  /** Global motion multiplier (driven by the settings panel). */
  setMotion(scale: number) {
    this.posVar.material.uniforms.uFlowSpeed.value = FIELD.flowSpeed * scale;
  }

  update(dt: number, t: number) {
    // Advance / expire ripples (arrays are shared with both shaders by ref).
    for (let i = 0; i < PULSE.count; i++) {
      if (this.pulseAge[i] >= 0) {
        this.pulseAge[i] += dt;
        if (this.pulseAge[i] > PULSE.life) this.pulseAge[i] = -1;
      }
    }

    // Morph the Chladni pattern smoothly toward its target note/strength.
    this.chladniAmp += (this.chladniTarget - this.chladniAmp) * CHLADNI.smoothing;
    this.modeM += (this.modeMTarget - this.modeM) * CHLADNI.smoothing;
    this.modeN += (this.modeNTarget - this.modeN) * CHLADNI.smoothing;
    this.celloStrength += (this.celloTarget - this.celloStrength) * CELLO.smoothing;
    this.celloColorMix += (this.celloTarget - this.celloColorMix) * CELLO.colorSmoothing;
    // Once the (slowest) colour fade has died out, drop the wells for good.
    if (this.celloTarget === 0 && this.celloColorMix < 0.003) this.celloCount = 0;

    const su = this.posVar.material.uniforms;
    su.uTime.value = t;
    su.uDelta.value = Math.min(dt, 1 / 30);
    (su.uMouse.value as Vector3).copy(this.mouse);
    su.uMouseStrength.value = this.mouseStrength;
    su.uEnergy.value = this.energy;
    su.uChladni.value = this.chladniAmp * CHLADNI.strength;
    su.uChladniZ.value = this.chladniAmp * CHLADNI.zPull;
    su.uModeM.value = this.modeM;
    su.uModeN.value = this.modeN;
    su.uCelloStrength.value = this.celloStrength * CELLO.strength;
    su.uCelloCount.value = this.celloCount;

    this.gpu.compute();

    const ru = this.material.uniforms;
    ru.uPositions.value = this.gpu.getCurrentRenderTarget(this.posVar).texture;
    (ru.uMouse.value as Vector3).copy(this.mouse);
    ru.uEnergy.value = this.energy;
    ru.uCelloCount.value = this.celloCount;
    ru.uCelloMix.value = this.celloColorMix;
  }

  dispose() {
    this.points.geometry.dispose();
    this.material.dispose();
    this.gpu.dispose();
  }
}
