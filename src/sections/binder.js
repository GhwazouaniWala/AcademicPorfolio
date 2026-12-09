// Binder: experience and education, all on one sheet of binder paper, readable at a glance.
import { t as tr } from '../i18n.js';
import { REVISIONS } from '../data/facts.js';
import { SYSTEMS } from '../data/systems.js';
import { openStage, nav } from '../teardown/state.js';

const $ = id => document.getElementById(id);

export function initBinder() {
  const rows = REVISIONS.map(r => {
    const [where, what] = r[2].split(' · '), work = r[4] && SYSTEMS.find(s => s.id === r[4]);
    const link = r[3] ? `<a class="btn go" href="#signoff">${tr('Let’s fill it in')}</a>` : work ? `<a class="btn" href="/work/${work.id}" data-id="${work.id}">${tr('See')} ${work.name}</a>` : '';
    return `<li><span class="when">${r[1]}</span><div><b>${where}</b><span class="rev">${r[0]}</span><p>${what}</p></div>${link}</li>`;
  }).join('');
  $('binder').innerHTML = `<div class="rings" aria-hidden="true">${'<i></i>'.repeat(5)}</div><ol>${rows}</ol>`;
  $('binder').addEventListener('click', e => {
    const a = e.target.closest('a[data-id]'); if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); nav.returnY = scrollY; nav.returnEl = a; openStage(a.dataset.id);
  });
}
