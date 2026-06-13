import { NOISE_GLSL } from './noise';
import { CELLO, PULSE } from '../../config';

const N = PULSE.count;
const M = CELLO.maxAttractors;

/**
 * GPUComputationRenderer position pass. Each texel holds one particle:
 * xyz = world position, w = remaining life. Particles drift along a curl-noise
 * flow field, get parted/swirled by the pointer, pushed by sound ripples, and
 * respawn when their life runs out.
 *
 * `texturePosition` (the variable's own previous frame) and `resolution` are
 * injected automatically by GPUComputationRenderer.
 */
export const PARTICLE_SIM_GLSL = /* glsl */ `
uniform float uTime;
uniform float uDelta;
uniform vec3  uMouse;        // pointer position projected onto the z=0 plane
uniform float uMouseStrength;
uniform float uMouseRadius;
uniform float uMousePush;
uniform vec3  uBounds;       // half-extents of the spawn volume
uniform float uFlowScale;
uniform float uFlowSpeed;
uniform float uMinLife;
uniform float uLifeRange;
uniform float uEnergy;
uniform float uChladni;   // strength of the cymatics pull (0 = off)
uniform float uChladniZ;  // flattening toward the plane
uniform float uModeM;     // standing-wave mode numbers, set by the drone's note
uniform float uModeN;

uniform vec3  uPulses[${N}];   // ripple origins
uniform float uPulseT[${N}];   // ripple ages (s), <0 = inactive
uniform float uPulseStr[${N}]; // ripple strengths
uniform float uPulseLife;
uniform float uPulseSpeed;
uniform float uPulseForce;
uniform float uPulseBand;

uniform vec3  uCello[${M}];      // cello note attractor positions
uniform float uCelloForce[${M}]; // per-well force activation (0..1), faded per note
uniform float uCelloStrength;    // global vortex strength
uniform float uCelloRadius;

${NOISE_GLSL}

void main(){
  vec2 uv = gl_FragCoord.xy / resolution.xy;
  vec4 data = texture2D(texturePosition, uv);
  vec3 pos = data.xyz;
  float life = data.w;

  // Base drift along the curl-noise flow field, faster when the music swells.
  vec3 vel = curlNoise(pos * uFlowScale + vec3(0.0, 0.0, uTime * 0.03)) * uFlowSpeed;
  vel *= 1.0 + uEnergy * 0.4;

  // Cymatics: pull particles toward the nodal lines of a standing wave whose
  // mode numbers track the drone's note (descend C² toward C=0). The figure
  // reshapes as the nappe changes — like sand on a vibrating plate.
  if (uChladni > 0.0) {
    const float PI = 3.14159265;
    float X = pos.x / uBounds.x;
    float Y = pos.y / uBounds.y;
    float a = uModeM * PI;
    float b = uModeN * PI;
    float C = cos(a * X) * cos(b * Y) - cos(b * X) * cos(a * Y);
    float dCx = -a * sin(a * X) * cos(b * Y) + b * sin(b * X) * cos(a * Y);
    float dCy = -b * cos(a * X) * sin(b * Y) + a * cos(b * X) * sin(a * Y);
    vec2 grad = vec2(dCx / uBounds.x, dCy / uBounds.y);
    vel.xy += -C * grad * uChladni;
    vel.z += -pos.z * uChladniZ; // flatten gently into a sheet
  }

  // Pointer: part the mist (push outward) plus a swirling wake.
  vec3 toMouse = uMouse - pos;
  float dist = length(toMouse);
  if (dist < uMouseRadius) {
    float falloff = 1.0 - dist / uMouseRadius;
    falloff *= falloff;
    vec3 dir = normalize(toMouse + 1e-5);
    vec3 tangent = normalize(cross(dir, vec3(0.0, 0.0, 1.0)) + 1e-5);
    vel += (-dir * 1.3 + tangent * 1.7) * falloff * uMouseStrength * uMousePush;
  }

  // Sound ripples: every note sends an expanding ring that shoves particles out.
  for (int k = 0; k < ${N}; k++) {
    float age = uPulseT[k];
    if (age < 0.0 || age > uPulseLife) continue;
    vec3 d = pos - uPulses[k];
    float pd = length(d) + 1e-5;
    float ringR = age * uPulseSpeed;
    float band = exp(-pow((pd - ringR) / uPulseBand, 2.0));
    float decay = 1.0 - age / uPulseLife;
    vel += (d / pd) * band * decay * uPulseForce * uPulseStr[k];
  }

  // Cello: each played note is a vortex. Rotation dominates, with a gentle
  // inward draw and a small core repulsion that opens an "eye" so the particles
  // spiral around the centre instead of collapsing into it.
  for (int k = 0; k < ${M}; k++) {
    float act = uCelloForce[k];
    if (act <= 0.001) continue;
    vec3 d = uCello[k] - pos;
    float dist = length(d) + 1e-5;
    if (dist < uCelloRadius) {
      float fall = 1.0 - dist / uCelloRadius;
      fall *= fall;
      vec3 dir = d / dist; // toward the centre
      vec3 tang = normalize(cross(dir, vec3(0.0, 0.0, 1.0)) + 1e-5);
      float core = 1.0 - smoothstep(0.0, uCelloRadius * 0.22, dist);
      vel += (tang * 2.6 + dir * (0.75 - core * 1.15)) * fall * uCelloStrength * act;
    }
  }

  pos += vel * uDelta;
  life -= uDelta;

  // Respawn dead particles somewhere new inside the volume.
  if (life <= 0.0) {
    vec3 r = hash31(uv.x * 311.7 + uv.y * 547.3 + uTime);
    pos = (r - 0.5) * 2.0 * uBounds;
    life = uMinLife + r.x * uLifeRange;
  }

  gl_FragColor = vec4(pos, life);
}
`;
