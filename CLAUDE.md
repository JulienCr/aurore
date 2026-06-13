# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## What this is

**Aurore** — an immersive, contemplative browser experience: a GPU particle field rendered
like a silky aurora that you play as an instrument. Mouse, scroll and the keyboard each drive
a sound layer, and every sound layer pushes back on the particles. All audio is synthesised
(no samples); all visuals are GPU shaders. Desktop-only, single page.

## Commands

```bash
pnpm dev          # Vite dev server (auto-opens browser)
pnpm typecheck    # tsc --noEmit — run this after edits; the dev server (esbuild) does NOT type-check
pnpm test         # Vitest (currently only src/audio/scales.test.ts — pure pitch logic)
pnpm vitest run src/audio/scales.test.ts   # a single test file
pnpm build        # typecheck + production bundle
```

Verification is mostly **manual/visual** (it's an audiovisual toy). After changes, refresh the
browser; for shader / GPU-sim changes do a **full reload**, not just HMR. `pnpm typecheck` is the
main automated gate and catches almost all Tone.js / three.js API misuse.

## Stack

Vanilla **TypeScript + Vite**, **three.js** (GPU particles + custom GLSL + UnrealBloom), **Tone.js**
(all synthesis). No UI framework. Use **pnpm**.

## Architecture — the core idea

Everything is a **bidirectional coupling between an input, a sound layer, and a particle force.**
There are three playable layers plus the pointer:

| Input | Sound | Effect on particles |
|-------|-------|---------------------|
| Mouse move | **chimes** (`ChimeEngine`, FM bells) | stir/swirl force + outward **ripples** (pulses) on each note |
| Scroll wheel | **nappe/drone** (`PadEngine`, A/B osc crossfade) picks a chord register | **Chladni cymatics** — particles settle on the standing-wave nodal lines for that note |
| Home-row keys | **cello** (`CelloEngine`, bowed sawtooth) | each note is a **vortex** gravity well; particles spiral in and shift toward a complementary colour |
| (any audio) | master level via `Tone.Meter` | global brightness + bloom pulse (`energy`) |

`main.ts` is the conductor: it owns the `requestAnimationFrame` loop, reads input state, and each
frame pushes values into the field (`setMouse`, `setEnergy`, `setChladni`, `setCelloAttractors`,
`pulse`) and the audio engines. Read it first to understand the data flow.

### Particle simulation (the visual heart)

`ParticleField` runs a **GPUComputationRenderer** ping-pong: `scene/shaders/particleSim.ts` is the
position-update fragment shader (xyz + life per texel). All visual forces are summed there in one
place: curl-noise drift, pointer stir, sound ripples, Chladni pull, cello vortex. `particleRender.ts`
reads the position texture per-particle and colours points (height gradient + mouse glow + ripple
flash + cello complementary tint), drawn **additively** with bloom. `noise.ts` holds shared simplex/
curl/fbm GLSL injected into the other shaders. Shader uniform **arrays** (pulses, cello wells) are
sized at build time from `config.ts` constants via template-literal interpolation, and updated by
mutating shared `Float32Array`s in place.

### Audio

`Soundscape` is the master chain (reverb → limiter) and the **single source of musical truth**:
`soundscape.pool = buildPool(scale)`. Pad, chime **and** cello all draw their notes from this same
pool, so changing the scale (settings panel) keeps every layer in harmony — keep it that way. It
exposes per-layer buses (`padInput`/`chimeInput`/`celloInput`) for muting, and a meter for `energy`.
Audio is **lazily constructed on the first user gesture** (`startAudio` → `Tone.start()`), required
by browser autoplay policy; the render loop guards every engine with `?.`. The cello arpeggiator
runs on `Tone.getTransport()` (started in `startAudio`).

### Conventions that matter

- **Tuning lives in `config.ts`** (`FIELD`, `BLOOM`, `ENERGY`, `PULSE`, `CHLADNI`, `CELLO`,
  `PALETTES`) and `audio/scales.ts`. Prefer adjusting a named constant over hard-coding in a module.
- **Smoothed coupling**: visual responses lerp toward targets (e.g. `celloStrength`,
  `celloColorMix`) so they fade in/out instead of popping. Fade-out keeps the last state alive until
  the smoothed value reaches ~0, then clears (see `ParticleField.setCelloAttractors` + `update`).
- **Keyboard is matched by `e.code`** (physical position), not `e.key`, so it works on AZERTY.
  Digit1/2/4 = layer toggles (`&`/`é`/`'`), home row `KeyA…KeyL` = cello, Enter = fullscreen, P = panel.
- **Idle mode** (`IdleDriver`): a virtual pointer keeps the scene alive when the mouse is still.
- Modules are small and single-purpose with an `init`/`update(dt)`/event interface; the field can
  be disposed and rebuilt (density changes) — keep `dispose()` complete when adding GPU resources.
