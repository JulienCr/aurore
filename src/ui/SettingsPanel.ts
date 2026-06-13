import { DEFAULT_DENSITY, DENSITY, PALETTES } from '../config';
import { SCALES } from '../audio/scales';

export interface PanelCallbacks {
  onDensity(size: number): void;
  onPalette(id: string): void;
  onScale(id: string): void;
  onMotion(scale: number): void;
  onVolume(v: number): void;
}

/** Hidden settings panel toggled with the "P" key. */
export class SettingsPanel {
  private readonly el: HTMLDivElement;
  private open = false;

  constructor(cb: PanelCallbacks) {
    this.el = document.createElement('div');
    this.el.id = 'panel';

    const densityOpts = (Object.keys(DENSITY) as (keyof typeof DENSITY)[])
      .map((k) => `<option value="${k}"${k === DEFAULT_DENSITY ? ' selected' : ''}>${k}</option>`)
      .join('');
    const paletteOpts = PALETTES.map((p) => `<option value="${p.id}">${p.name}</option>`).join('');
    const scaleOpts = SCALES.map((s) => `<option value="${s.id}">${s.name}</option>`).join('');

    this.el.innerHTML = `
      <h2>Réglages</h2>
      <label>Densité</label>
      <select data-k="density">${densityOpts}</select>
      <label>Ambiance</label>
      <select data-k="palette">${paletteOpts}</select>
      <label>Gamme</label>
      <select data-k="scale">${scaleOpts}</select>
      <label>Mouvement</label>
      <input type="range" data-k="motion" min="0.2" max="2" step="0.05" value="1" />
      <label>Volume</label>
      <input type="range" data-k="volume" min="0" max="1" step="0.02" value="0.9" />
      <div class="foot"><kbd>P</kbd> fermer &nbsp;·&nbsp; <kbd>F</kbd> plein écran</div>
    `;
    document.body.appendChild(this.el);

    const sel = (k: string) => this.el.querySelector<HTMLSelectElement>(`[data-k="${k}"]`)!;
    const rng = (k: string) => this.el.querySelector<HTMLInputElement>(`[data-k="${k}"]`)!;

    sel('density').addEventListener('change', (e) => {
      const key = (e.target as HTMLSelectElement).value as keyof typeof DENSITY;
      cb.onDensity(DENSITY[key]);
    });
    sel('palette').addEventListener('change', (e) => cb.onPalette((e.target as HTMLSelectElement).value));
    sel('scale').addEventListener('change', (e) => cb.onScale((e.target as HTMLSelectElement).value));
    rng('motion').addEventListener('input', (e) =>
      cb.onMotion(parseFloat((e.target as HTMLInputElement).value)),
    );
    rng('volume').addEventListener('input', (e) =>
      cb.onVolume(parseFloat((e.target as HTMLInputElement).value)),
    );

    window.addEventListener('keydown', (e) => {
      if (e.key === 'p' || e.key === 'P') this.toggle();
    });
  }

  private toggle() {
    this.open = !this.open;
    this.el.classList.toggle('open', this.open);
  }
}
