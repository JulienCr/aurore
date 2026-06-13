/** A brief top-centre message that fades in then out — used for layer toggles. */
export class Toast {
  private readonly el: HTMLDivElement;
  private hideTimer = 0;

  constructor() {
    this.el = document.createElement('div');
    this.el.id = 'toast';
    document.body.appendChild(this.el);
  }

  show(text: string) {
    this.el.textContent = text;
    this.el.classList.add('show');
    window.clearTimeout(this.hideTimer);
    this.hideTimer = window.setTimeout(() => this.el.classList.remove('show'), 1200);
  }
}
