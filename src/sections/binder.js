// Binder: experience and education, one page each, with a front and a back; motion/index.js flips them with scroll.
// The table stays for still mode (motion off).
import { t as tr } from '../i18n.js';
import { REVISIONS } from '../data/facts.js';
import { SYSTEMS } from '../data/systems.js';
import { openStage, nav } from '../teardown/state.js';
import { prefs } from '../prefs.js';

const $ = id => document.getElementById(id);

export function initBinder() {
  const n = REVISIONS.length;
  const pages = REVISIONS.map((r, k) => {
    const [where, what] = r[2].split(' · '), work = r[4] && SYSTEMS.find(s => s.id === r[4]);
    const top = `<span class="rev">${r[0]}</span><span class="when">${r[1]}</span><p><b>${where}</b>${what}</p>`;
    const front = r[3]
      ? `${top}<span class="signline">${tr('Your name here')}</span><a class="btn go" href="#signoff">${tr('Let’s fill it in')}</a>`
      : `${top}${work ? `<a class="btn" href="/work/${work.id}" data-id="${work.id}">${tr('See')} ${work.name}</a>` : ''}<span class="pgno">${k + 1} / ${n}</span>`;
    return `<article class="page${r[3] ? ' last' : ''}" style="--k:${k};z-index:${n - k}"><div class="face front">${front}</div><div class="face back"></div></article>`;
  }).join('');
  $('binder').innerHTML = `<div class="rings">${'<i></i>'.repeat(5)}</div>${pages}`;
  $('binder').addEventListener('click', e => {
    const a = e.target.closest('a[data-id]'); if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); nav.returnY = scrollY; nav.returnEl = a; openStage(a.dataset.id);
  });
  const sync = () => { $('revtable').open = !prefs.motion; };
  sync(); prefs.on(sync);
}
