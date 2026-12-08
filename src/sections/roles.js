// The roles I'm looking for: one name badge each, hanging from a rail on a lanyard. The badges drop in, swing as the page
// scrolls (motion/notes.js) and turn over when pressed: the front says the role, the back says what proves it, with links.
// With motion off they hang still and turn over at once.
import { t as tr } from '../i18n.js';
import { ROLES } from '../data/stories.js';
import { openStage, nav } from '../teardown/state.js';
import { swingNote } from '../motion/notes.js';
import { prefs } from '../prefs.js';
import { sound } from '../sound.js';

// a small drawing per role: it draws itself again when its badge is pointed at
const ART = {
  ai: '<path class="r-flow" d="M60 22v16M60 38C60 52 26 44 26 58M60 38v20M60 38c0 14 34 6 34 20"/><rect x="44" y="6" width="32" height="18" rx="6"/><circle cx="26" cy="66" r="9"/><circle cx="60" cy="66" r="9"/><circle cx="94" cy="66" r="9"/>',
  ml: '<path class="r-axis" d="M14 8v66h96"/><path class="r-draw" pathLength="1" d="M20 16c8 34 18 44 36 48s34 3 48 3"/><circle class="r-pop" cx="104" cy="67" r="6"/>',
  ops: '<path class="r-axis" d="M60 40C48 22 38 18 30 18a22 22 0 1 0 0 44c8 0 18-4 30-22s22-22 30-22a22 22 0 1 1 0 44c-8 0-18-4-30-22z"/><circle class="r-loop" r="7"/>',
  data: '<path class="r-axis" d="M14 8v66h96"/><rect class="r-bar" x="26" y="46" width="14" height="26" rx="3"/><rect class="r-bar" x="50" y="34" width="14" height="38" rx="3"/><rect class="r-bar" x="74" y="40" width="14" height="32" rx="3"/><rect class="r-bar" x="98" y="16" width="14" height="56" rx="3"/>',
  speech: [10, 26, 52, 34, 64, 44, 22, 12].map((h, i) => `<rect class="r-wave" style="--i:${i}" x="${14 + i * 12}" y="${40 - h / 2}" width="7" height="${h}" rx="3.5"/>`).join(''),
};
const pad = n => String(n).padStart(2, '0');

export function initRoles() {
  const ul = document.getElementById('badges');
  ul.innerHTML = ROLES.map((r, i) => `<li class="badge" style="--bc:${r.color}"><div class="bd-drop">
    <i class="bd-strap" aria-hidden="true"></i><i class="bd-clip" aria-hidden="true"></i>
    <div class="bd-card">
      <button type="button" class="bd-face bd-front" aria-label="${r.title}: ${r.line}. ${tr('Turn over to see the proof')}">
        <span class="bd-art"><svg viewBox="0 0 120 80" aria-hidden="true">${ART[r.id]}</svg></span>
        <span class="bd-no">${r.best ? tr('Best match') : `${pad(i + 1)} / ${pad(ROLES.length)}`}</span>
        <strong>${r.title}</strong><span class="bd-line">${r.line}</span>
        <span class="bd-turn">${tr('See the proof')} <i aria-hidden="true">↻</i></span>
      </button>
      <div class="bd-face bd-back" inert><b>${r.title}</b>
        <ul>${r.proof.map(([who, what, to]) => `<li><a href="${to[0] === '#' ? to : '/work/' + to}"${to[0] === '#' ? '' : ` data-id="${to}"`}>${who}</a>${what}</li>`).join('')}</ul>
        <button type="button" class="bd-turn">${tr('Turn back')} <i aria-hidden="true">↻</i></button>
      </div>
    </div></div></li>`).join('');

  function turn(li, byKey) {
    const back = li.classList.toggle('flip'), f = li.querySelector('.bd-front'), b = li.querySelector('.bd-back');
    f.inert = back; b.inert = !back; sound.tick(.5);
    if (prefs.motion) swingNote(li, back ? 2.4 : -2.4, 0);
    if (byKey) (back ? b.querySelector('a') : f).focus({ preventScroll: true });
  }
  ul.addEventListener('click', e => {
    const a = e.target.closest('a[data-id]');
    if (a) {
      if (e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
      e.preventDefault(); nav.returnY = scrollY; nav.returnEl = a; openStage(a.dataset.id); return;
    }
    if (e.target.closest('a')) return;
    const li = e.target.closest('.badge'); if (li && e.target.closest('.bd-face')) turn(li, e.detail === 0);
  });
  // phones: the rail slides sideways, and the badges sway with it
  let x = 0; ul.addEventListener('scroll', () => { const d = ul.scrollLeft - x; x = ul.scrollLeft; if (prefs.motion) ul.querySelectorAll('.badge').forEach(li => swingNote(li, Math.max(-.5, Math.min(.5, d * .03)), 0)); }, { passive: true });
}
