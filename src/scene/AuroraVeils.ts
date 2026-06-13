import { AdditiveBlending, Group, Mesh, PlaneGeometry, ShaderMaterial } from 'three';
import { AURORA_FRAG, AURORA_VERT } from './shaders/aurora';
import { type Palette, paletteColors } from '../config';

interface Layer {
  z: number;
  w: number;
  h: number;
  intensity: number;
  speed: number;
}

const LAYERS: Layer[] = [
  { z: -34, w: 260, h: 140, intensity: 0.18, speed: 1.0 },
  { z: -56, w: 330, h: 165, intensity: 0.12, speed: 0.78 },
  { z: -80, w: 410, h: 190, intensity: 0.07, speed: 1.22 },
];

/** Stacked translucent "curtain" planes that give the soft aurora backdrop. */
export class AuroraVeils {
  readonly group = new Group();
  private readonly veils: { mat: ShaderMaterial; speed: number }[] = [];

  constructor(palette: Palette) {
    const c = paletteColors(palette);
    for (const l of LAYERS) {
      const geom = new PlaneGeometry(l.w, l.h, 64, 32);
      const mat = new ShaderMaterial({
        uniforms: {
          uTime: { value: Math.random() * 100 },
          uIntensity: { value: l.intensity },
          uColA: { value: c.colA.clone() },
          uColB: { value: c.colB.clone() },
          uColC: { value: c.colC.clone() },
        },
        vertexShader: AURORA_VERT,
        fragmentShader: AURORA_FRAG,
        transparent: true,
        depthWrite: false,
        depthTest: false,
        blending: AdditiveBlending,
      });
      const mesh = new Mesh(geom, mat);
      mesh.position.z = l.z;
      this.group.add(mesh);
      this.veils.push({ mat, speed: l.speed });
    }
  }

  setPalette(p: Palette) {
    const c = paletteColors(p);
    for (const { mat } of this.veils) {
      mat.uniforms.uColA.value.copy(c.colA);
      mat.uniforms.uColB.value.copy(c.colB);
      mat.uniforms.uColC.value.copy(c.colC);
    }
  }

  update(dt: number) {
    for (const { mat, speed } of this.veils) {
      mat.uniforms.uTime.value += dt * speed;
    }
  }
}
