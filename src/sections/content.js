// Content renderers: everything here runs with or without motion.
import { SYSTEMS, DECK } from '../data/systems.js';
import { REVISIONS, MODELS, CERTIFICATES } from '../data/facts.js';
import { openStage } from '../teardown/state.js';

const $ = id => document.getElementById(id);
const lams = k => Array.from({ length: k }, (_, j) => `<span class="lam" style="--k:${j + 1}" aria-hidden="true"></span>`).join('');

/* reel: card edge = one stripe (and in 3D one layer) per real stage */
export function renderReel() {
  const metric = s => s.metric ? `<span class="metric">${s.metric}</span>` : '';
  $('reel').innerHTML = DECK.map(s => s.st.length
    ? `<button type="button" class="card" data-id="${s.id}"><span class="face"><span class="eb">${s.st.length} stages</span><h3>${s.name}</h3><span class="mut">${s.sub || ''}</span>${metric(s)}<small>Read the case study →</small></span><span class="edge" aria-hidden="true">${'<i></i>'.repeat(s.st.length)}</span>${lams(s.st.length)}</button>`
    : `<article class="card todo"><span class="face"><h3>${s.name}</h3><span class="mut">${s.sub || ''}</span>${metric(s)}</span>${lams(1)}</article>`).join('');
}

/* revisions, models, certificates */
export function renderTables() {
  $('revbody').innerHTML = REVISIONS.map(r => `<tr class="${r[3] ? 'next' : ''}"><td>${r[0]}</td><td>${r[1]}</td><td>${r[2]}</td></tr>`).join('');
  if (MODELS.length) $('models-body').innerHTML = MODELS.map(m => `<tr><td>${m.name}</td><td>${m.task}</td><td><a href="${m.url}">${m.url.replace(/^https?:\/\//, '')}</a></td></tr>`).join('');
  if (CERTIFICATES.length) $('certs-body').innerHTML = CERTIFICATES.map(c => `<tr><td>${c.verify ? `<a href="${c.verify}">${c.title} ↗</a>` : c.title}</td><td>${c.issuer}</td><td>${c.date || '—'}</td></tr>`).join('');
}

/* where-used: table of every skill, plus a wire diagram of the skills proven in 2+ projects */
export function renderWhere() {
  const used = {}, all = [];
  const add = (t, s, n) => {
    (used[t] ??= []).push([s, n]);
    if (!all.some(p => p.t === t && p.s === s)) all.push({ t, s, n });
  };
  SYSTEMS.forEach(s => {
    s.st.forEach(n => n.tools.forEach(t => add(t, s, n)));
    if (s.st.length) s.tools.forEach(t => add(t, s, null)); // project-level skill → opens at the first stage
  });
  const label = (s, n) => n ? `${s.name} · ${n.name}` : s.name;

  const tb = $('where');
  tb.innerHTML = Object.keys(used).sort((a, b) => a.localeCompare(b)).map(t => `<tr><td>${t}</td><td>${used[t].map(([s, n]) => `<a href="/work/${s.id}" data-sys="${s.id}" data-stage="${n ? n.id : ''}">${label(s, n)}</a>`).join(' ')}</td></tr>`).join('');
  tb.addEventListener('click', e => { const a = e.target.closest('a'); if (!a) return; e.preventDefault(); openStage(a.dataset.sys, a.dataset.stage); });

}

/* the closing screen stays clear: the floating objects behind the page (gl/world.js) fade out while it is in view */
export function initSignoff() {
  new IntersectionObserver(([e]) => document.documentElement.classList.toggle('at-end', e.isIntersecting), { rootMargin: '0px 0px -55% 0px' }).observe($('signoff'));
  // and they nearly fade out behind the sections that are mostly text on the bare page
  const inView = new Set(), io = new IntersectionObserver(es => { es.forEach(e => inView[e.isIntersecting ? 'add' : 'delete'](e.target)); document.documentElement.classList.toggle('quiet', inView.size > 0); }, { rootMargin: '-30% 0px -30% 0px' });
  ['more', 'teardown', 'roles'].forEach(id => io.observe($(id)));
}

/* split the name into letters and sheet titles into words, for the rise animations */
export function splitHeadings() {
  const h1 = document.querySelector('#s01 h1');
  [...h1.childNodes].forEach(nd => {
    if (nd.nodeType !== 3) return;
    // letters sit inside an unbreakable word, so a line can only wrap between words
    const fr = document.createDocumentFragment();
    nd.textContent.split(' ').forEach((word, i) => {
      if (i) fr.append(' ');
      if (!word) return;
      const w = document.createElement('span'); w.className = 'wd';
      [...word].forEach(ch => { const s = document.createElement('span'); s.className = 'ch'; s.textContent = ch; w.append(s); });
      fr.append(w);
    });
    nd.replaceWith(fr);
  });
  document.querySelectorAll('.sheet h2:not(#td-h, #s-h)').forEach(h => h.innerHTML = h.textContent.split(' ').map(w => `<span class="w"><span>${w}</span></span>`).join(' '));
}
