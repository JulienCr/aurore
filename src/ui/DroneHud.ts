/**
 * A subtle bottom-centre indicator that fades in while the user scrolls the
 * drone, so the scroll-to-drone mapping is discoverable, then fades away.
 */
export class DroneHud {
  private readonly el: HTMLDivElement;
  private readonly fill: HTMLDivElement;
  private hideTimer = 0;

  constructor() {
    this.el = document.createElement('div');
    this.el.id = 'drone-hud';
    this.el.innerHTML = `<span>nappe</span><div class="track"><div class="fill"></div></div>`;
    document.body.appendChild(this.el);
    this.fill = this.el.querySelector<HTMLDivElement>('.fill')!;
  }

  show(level: number) {
    this.fill.style.width = `${Math.round(level * 100)}%`;
    this.el.classList.add('show');
    window.clearTimeout(this.hideTimer);
    this.hideTimer = window.setTimeout(() => this.el.classList.remove('show'), 1300);
  }
}
