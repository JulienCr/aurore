/**
 * The "click to begin" overlay. Its click both fades the overlay away and runs
 * `onStart` — which is where the audio context gets unlocked (browsers require
 * a user gesture before any sound can play).
 */
export class IntroOverlay {
  constructor(onStart: () => void) {
    const el = document.createElement('div');
    el.id = 'intro';
    el.innerHTML = `
      <h1>AURORE</h1>
      <div class="sub">cliquez pour commencer</div>
      <div class="hint">
        remuez à la souris &nbsp;·&nbsp; <kbd>molette</kbd> nappes &nbsp;·&nbsp; <kbd>rangée du milieu</kbd> violoncelle<br />
        <kbd>&</kbd> nappe <kbd>é</kbd> souris <kbd>'</kbd> arpège/ensemble &nbsp;·&nbsp; <kbd>P</kbd> réglages &nbsp;·&nbsp; <kbd>Entrée</kbd> plein écran
      </div>
    `;
    document.body.appendChild(el);

    const begin = () => {
      el.removeEventListener('click', begin);
      el.classList.add('hide');
      window.setTimeout(() => el.remove(), 1500);
      onStart();
    };
    el.addEventListener('click', begin);
  }
}
