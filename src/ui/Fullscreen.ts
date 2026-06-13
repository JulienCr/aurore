/** Toggles fullscreen with Enter (the home row is reserved for the cello). */
export class Fullscreen {
  constructor() {
    window.addEventListener('keydown', (e) => {
      if (e.code === 'Enter') this.toggle();
    });
  }

  toggle() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }
}
