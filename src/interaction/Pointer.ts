import { type PerspectiveCamera, Plane, Raycaster, Vector2, Vector3 } from 'three';

/**
 * Tracks the mouse: normalised device coords, the world position where the
 * cursor ray meets the z=0 plane, and a smoothed speed in px/s. Emits `onPress`
 * for clicks. Speed decays each frame so stirring eases out when the user stops.
 */
export class Pointer {
  readonly ndc = new Vector2();
  readonly world = new Vector3();
  speed = 0;
  isDown = false;
  lastMoveTime = 0;

  onPress?: () => void;
  onWheel?: (deltaY: number) => void;

  private readonly raycaster = new Raycaster();
  private readonly plane = new Plane(new Vector3(0, 0, 1), 0);
  private prevX = 0;
  private prevY = 0;
  private prevT = 0;

  constructor(
    private readonly camera: PerspectiveCamera,
    dom: HTMLElement,
  ) {
    dom.addEventListener('pointermove', this.onMove);
    dom.addEventListener('pointerdown', this.onDown);
    window.addEventListener('pointerup', this.onUp);
    window.addEventListener('wheel', this.onWheelEvent, { passive: false });
  }

  private onWheelEvent = (e: WheelEvent) => {
    e.preventDefault();
    this.onWheel?.(e.deltaY);
  };

  private onMove = (e: PointerEvent) => {
    const now = performance.now();
    this.ndc.set(
      (e.clientX / window.innerWidth) * 2 - 1,
      -(e.clientY / window.innerHeight) * 2 + 1,
    );

    const dt = Math.max(1, now - this.prevT);
    const dx = e.clientX - this.prevX;
    const dy = e.clientY - this.prevY;
    const instant = (Math.sqrt(dx * dx + dy * dy) / dt) * 1000;
    // Ignore the very first event (prevT=0 → bogus huge delta).
    this.speed = this.prevT === 0 ? 0 : this.speed * 0.6 + instant * 0.4;

    this.prevX = e.clientX;
    this.prevY = e.clientY;
    this.prevT = now;
    this.lastMoveTime = now;
    this.project();
  };

  private onDown = () => {
    this.isDown = true;
    this.lastMoveTime = performance.now();
    this.onPress?.();
  };

  private onUp = () => {
    this.isDown = false;
  };

  private project() {
    this.raycaster.setFromCamera(this.ndc, this.camera);
    this.raycaster.ray.intersectPlane(this.plane, this.world);
  }

  /** Call once per frame to ease the speed back toward zero. */
  update() {
    this.speed *= 0.9;
  }
}
