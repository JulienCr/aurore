import { CELLO, PULSE } from '../../config';

const N = PULSE.count;
const M = CELLO.maxAttractors;

/**
 * Point-cloud rendering. The vertex shader reads each particle's position from
 * the simulation texture (via the per-particle `aRef` texel coordinate), colours
 * it by height, brightens points near the pointer, and flashes them as a sound
 * ripple sweeps past. The fragment shader draws a soft additive disc whose
 * brightness also lifts with the overall audio energy.
 */
export const PARTICLE_VERT = /* glsl */ `
uniform sampler2D uPositions;
uniform float uSize;
uniform float uPixelRatio;
uniform vec3  uMouse;
uniform float uMouseRadius;
uniform vec3  uColA;
uniform vec3  uColB;
uniform vec3  uColC;
uniform vec3  uBounds;
uniform vec3  uPulses[${N}];
uniform float uPulseT[${N}];
uniform float uPulseLife;
uniform float uPulseSpeed;
uniform vec3  uCello[${M}];
uniform float uCelloColorMix[${M}]; // per-well colour activation (0..1), faded per note
uniform float uCelloRadius;
uniform vec3  uCelloColor;

attribute vec2 aRef;

varying float vLife;
varying float vGlow;
varying vec3  vColor;

void main(){
  vec4 data = texture2D(uPositions, aRef);
  vec3 pos = data.xyz;
  vLife = data.w;

  float h = clamp(pos.y / uBounds.y * 0.5 + 0.5, 0.0, 1.0);
  vec3 col = mix(uColA, uColB, smoothstep(0.0, 0.6, h));
  col = mix(col, uColC, smoothstep(0.5, 1.0, h));

  // Particles caught in a cello gravity well shift toward the complementary accent.
  // Each well fades by its own per-note activation, so a new note isn't snapped to
  // full colour just because another note is already active.
  float celloAmt = 0.0;
  for (int k = 0; k < ${M}; k++) {
    float cm = uCelloColorMix[k];
    if (cm <= 0.001) continue;
    float prox = 1.0 - smoothstep(0.0, uCelloRadius, length(uCello[k] - pos));
    celloAmt = max(celloAmt, prox * cm);
  }
  celloAmt = celloAmt * celloAmt * (3.0 - 2.0 * celloAmt); // ease the colour shift in/out
  col = mix(col, uCelloColor, celloAmt * 0.85);
  vColor = col;

  float glow = 1.0 - smoothstep(0.0, uMouseRadius, length(uMouse - pos));

  // Flash brightly along each active sound-ripple ring.
  float flash = 0.0;
  for (int k = 0; k < ${N}; k++) {
    float age = uPulseT[k];
    if (age < 0.0 || age > uPulseLife) continue;
    float pd = length(pos - uPulses[k]);
    float ringR = age * uPulseSpeed;
    flash += exp(-pow((pd - ringR) / 6.0, 2.0)) * (1.0 - age / uPulseLife);
  }
  vGlow = clamp(max(glow, flash * 0.9), 0.0, 1.2);

  vec4 mv = modelViewMatrix * vec4(pos, 1.0);
  gl_Position = projectionMatrix * mv;
  gl_PointSize = uSize * uPixelRatio * (70.0 / -mv.z) * (0.85 + 0.4 * vGlow);
}
`;

export const PARTICLE_FRAG = /* glsl */ `
precision highp float;

uniform float uEnergy;

varying float vLife;
varying float vGlow;
varying vec3  vColor;

void main(){
  vec2 c = gl_PointCoord - 0.5;
  float d = length(c);
  if (d > 0.5) discard;
  float soft = smoothstep(0.5, 0.0, d);
  float alpha = soft * smoothstep(0.0, 0.8, vLife) * 0.6;
  vec3 col = vColor * (0.5 + 0.8 * vGlow + 0.55 * uEnergy);
  gl_FragColor = vec4(col, alpha);
}
`;
