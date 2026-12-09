// Pegboard: every field and tool hangs on the board; pointing at a project lifts the tools it uses.
import { t as tr } from '../i18n.js';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SYSTEMS } from '../data/systems.js';
import { skillUses } from '../data/fields.js';
import { openStage } from '../teardown/state.js';

const $ = id => document.getElementById(id);

export function initPegboard() {
  const skills = skillUses(), uses = Object.fromEntries(skills.map(k => [k.name, k.uses]));
  const projs = SYSTEMS.filter(s => s.st.length);
  const tag = ({ name, uses, field }) => {
    const by = [...new Set(uses.map(([s]) => s))];
    return `<button type="button" class="tool${field ? ' field' : ''}" data-tool="${name}" data-p="${by.map(s => s.id).join(' ')}" title="${tr('Used in')} ${by.map(s => s.name).join(', ')}"><b class="peg" aria-hidden="true"></b>${name}${by.length > 1 ? `<small>×${by.length}</small>` : ''}</button>`;
  };
  // the fields hang in the top row, the tools under them
  $('pegboard').innerHTML = skills.filter(k => k.field).map(tag).join('') + '<span class="peg-rail" aria-hidden="true"></span>' + skills.filter(k => !k.field).map(tag).join('');
  $('peg-projects').innerHTML = projs.map(s => `<button type="button" data-p="${s.id}" aria-pressed="false">${s.name}</button>`).join('');

  const board = $('pegboard'), all = $('peg-all');
  all.addEventListener('click', () => { const on = board.classList.toggle('all'); all.setAttribute('aria-expanded', String(on)); all.textContent = tr(on ? 'Show fewer' : 'Show all tools'); ScrollTrigger.refresh(); });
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
