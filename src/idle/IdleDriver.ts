import { Vector3 } from 'three';
import { FIELD } from '../config';

/**
 * When the user stops interacting, a virtual pointer takes over and drifts along
 * a slow Lissajous path, feeding the same stirring + chime pipeline at low
 * intensity. Keeps the scene alive on load and after inactivity.
 */
export class IdleDriver {
  active = false;
  readonly target = new Vector3();
  private t = 0;

  update(dt: number, idleSeconds: number, idleDelay: number) {
    this.active = idleSeconds > idleDelay;
    if (!this.active) return;
    this.t += dt;
    const [bx, by] = FIELD.bounds;
    this.target.set(
      Math.sin(this.t * 0.13) * bx * 0.7,
      Math.sin(this.t * 0.19 + 1.0) * by * 0.6,
      0,
    );
  }

  /** Normalised height (0..1) of the virtual pointer, for chime pitch. */
  get height(): number {
    return (this.target.y / FIELD.bounds[1]) * 0.5 + 0.5;
  }
}
