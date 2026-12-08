// Pegboard: every tool hangs on the board; pointing at a project lifts the tools it uses.
import { SYSTEMS } from '../data/systems.js';
import { openStage } from '../teardown/state.js';

const $ = id => document.getElementById(id);

export function initPegboard() {
  const uses = {}; // tool → [[system, stage|null]]
  SYSTEMS.forEach(s => {
    s.st.forEach(n => n.tools.forEach(t => (uses[t] ??= []).push([s, n])));
    if (s.st.length) s.tools.forEach(t => (uses[t] ??= []).push([s, null]));
  });
  const tools = Object.keys(uses).sort((a, b) => a.localeCompare(b));
  const projs = SYSTEMS.filter(s => s.st.length);

  $('pegboard').innerHTML = tools.map(t => {
    const by = [...new Set(uses[t].map(([s]) => s.id))];
    return `<button type="button" class="tool" data-tool="${t}" data-p="${by.join(' ')}" title="Used in ${uses[t].map(([s]) => s.name).filter((v, i, a) => a.indexOf(v) === i).join(', ')}"><b class="peg" aria-hidden="true"></b>${t}${by.length > 1 ? `<small>×${by.length}</small>` : ''}</button>`;
  }).join('');
  $('peg-projects').innerHTML = projs.map(s => `<button type="button" data-p="${s.id}" aria-pressed="false">${s.name}</button>`).join('');

  const board = $('pegboard');
  let locked = null;
  const lift = id => {
    board.classList.toggle('focus', !!id);
    board.querySelectorAll('.tool').forEach(b => b.classList.toggle('lift', !!id && b.dataset.p.split(' ').includes(id)));
    $('peg-projects').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.p === id)));
  };
  const row = $('peg-projects');
  row.addEventListener('pointerover', e => { const b = e.target.closest('button'); if (b && !locked) lift(b.dataset.p); });
  row.addEventListener('pointerleave', () => { if (!locked) lift(null); });
  row.addEventListener('focusin', e => { const b = e.target.closest('button'); if (b && !locked) lift(b.dataset.p); });
  row.addEventListener('click', e => { const b = e.target.closest('button'); if (!b) return; locked = locked === b.dataset.p ? null : b.dataset.p; lift(locked); });
  board.addEventListener('click', e => {
    const b = e.target.closest('.tool'); if (!b) return;
    const list = uses[b.dataset.tool], pick = list.find(([s]) => s.id === locked) || list[0];
    openStage(pick[0].id, pick[1] && pick[1].id);
  });
}
