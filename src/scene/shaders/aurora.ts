import { NOISE_GLSL } from './noise';

/**
 * Aurora veils: large translucent planes behind the particle field. The vertex
 * shader nudges them with low-frequency noise; the fragment shader paints
 * vertical "curtain" streaks (fbm stretched along x) with a height-based colour
 * gradient and soft top/bottom fades, drawn additively so bloom makes them glow.
 */
export const AURORA_VERT = /* glsl */ `
uniform float uTime;
varying vec2 vUv;

${NOISE_GLSL}

void main(){
  vUv = uv;
  vec3 p = position;
  p.z += snoise(vec3(uv * 2.0, uTime * 0.05)) * 3.0;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
}
`;

export const AURORA_FRAG = /* glsl */ `
precision highp float;

uniform float uTime;
uniform float uIntensity;
uniform vec3  uColA;
uniform vec3  uColB;
uniform vec3  uColC;

varying vec2 vUv;

${NOISE_GLSL}

void main(){
  vec2 uv = vUv;
  // Stretch along x and scroll up in y → tall vertical curtains.
  vec3 p = vec3(uv.x * 3.2, uv.y * 1.1 - uTime * 0.05, uTime * 0.035);
  float n = fbm(p) * 0.5 + 0.5;
  float streak = pow(n, 2.2);

  vec3 col = mix(uColA, uColB, smoothstep(0.0, 0.7, uv.y));
  col = mix(col, uColC, smoothstep(0.55, 1.0, uv.y));

  // Fade out at the very top and bottom edges.
  float vmask = smoothstep(0.0, 0.28, uv.y) * smoothstep(1.0, 0.62, uv.y);
  float alpha = streak * vmask * uIntensity;

  gl_FragColor = vec4(col * streak, alpha);
}
`;
