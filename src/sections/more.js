// More projects: the ones without a card in the deck, as a plain list. Pointing at a row (or reaching it with the
// keyboard) holds up a pinned photo print of that project, which swings from its pin as it follows the pointer; going
// from row to row, the picture inside slides to the next. On touch screens the picture sits in the row instead.
// The pictures are real: a capture of the app, the project's own steps, or its measured number.
import { t as tr } from '../i18n.js';
import { SYSTEMS, DECK } from '../data/systems.js';
import { openStage, nav } from '../teardown/state.js';
import { prefs } from '../prefs.js';
import { spring } from '../motion/spring.js';
import { sound } from '../sound.js';

const hex = c => '#' + c.toString(16).padStart(6, '0');
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

/** the project's stages, top to bottom, as a small drawing */
function steps(s) {
  const W = 310, H = 236, R = Math.max(...s.st.map(n => n.r)), gap = 15, bh = Math.min(34, (H - 24 - R * gap) / (R + 1)), y0 = (H - (bh * (R + 1) + gap * R)) / 2;
  const at = n => { const pair = s.st.some(o => o.r === n.r && o !== n); return { x: W / 2 + n.l * 74, y: y0 + n.r * (bh + gap), w: pair ? 136 : 186 }; };
  const lines = s.ed.map(([a, b]) => { const p = at(s.by[a]), q = at(s.by[b]), y1 = p.y + bh, m = (y1 + q.y) / 2; return `<path d="M${p.x} ${y1}C${p.x} ${m} ${q.x} ${m} ${q.x} ${q.y}"/>`; }).join('');
  const boxes = s.st.map(n => { const p = at(n); return `<rect x="${p.x - p.w / 2}" y="${p.y}" width="${p.w}" height="${bh}" rx="8"/><text x="${p.x}" y="${p.y + bh / 2 + .5}">${n.name}</text>`; }).join('');
  return `<svg viewBox="0 0 ${W} ${H}" role="img" aria-label="${s.name}: ${s.st.map(n => n.name).join(', ')}">${lines}${boxes}</svg>`;
}

function picture(s) {
  const cap = t => `<figcaption>${t}</figcaption>`;
  let v, c;
  if (s.shot) { v = `<img src="${s.shot.src}" width="${s.shot.w}" height="${s.shot.h}" alt="${s.shot.alt}" loading="lazy" decoding="async"${s.shot.w / s.shot.h > 1.8 ? ' class="wide"' : ''}>`; c = s.shot.cap; }
  else if (s.print !== 'number') { v = steps(s); c = tr('How it works, step by step'); }
  else { const [, n, t] = s.metric.match(/^(\S+)\s+(.*)$/); v = `<p class="pp-num"><b>${n}</b>${t}</p>`; c = tr('My module, measured'); }
  return `<figure class="pp-f" style="--pc:${hex(s.color)}"><div class="pp-v">${v}</div>${cap(c)}</figure>`;
}

export function initMore() {
  const ul = document.getElementById('more-list'), list = SYSTEMS.filter(s => !DECK.includes(s));
  ul.innerHTML = list.map((s, i) => {
    const [what, ...ctx] = s.sub.split(' · '), context = ctx.join(' · ');
    // the whole row opens the project (its name is the link, stretched over the row); GitHub sits above that
    return `<li data-i="${i}" style="--pc:${hex(s.color)}"><div class="more-row">
      <a class="more-n" href="/work/${s.id}" data-id="${s.id}"><span>${s.name}</span></a>
      <span class="more-w">${what}<small>${context.charAt(0).toUpperCase() + context.slice(1)}</small></span>
      <span class="more-m">${s.metric}<span class="more-links"><b aria-hidden="true">${tr('Read the case study')} <i>→</i></b>${s.repo ? `<a href="${s.repo}" target="_blank" rel="noopener" aria-label="${s.name} on GitHub">GitHub ↗</a>` : ''}</span></span>
    </div><div class="more-thumb">${picture(s)}</div></li>`;
  }).join('');

  ul.addEventListener('click', e => {
    const a = e.target.closest('a[data-id]');
    if (!a || e.button || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault(); hide();
    nav.returnY = scrollY; nav.returnEl = a; openStage(a.dataset.id);
  });

  /* ---------- the photo print ---------- */
  const pp = document.createElement('div'); pp.className = 'pp'; pp.setAttribute('aria-hidden', 'true');
  pp.innerHTML = `<div class="pp-card"><div class="pp-win"><div class="pp-strip">${list.map(picture).join('')}</div></div></div>`;
  document.body.append(pp);
  const strip = pp.querySelector('.pp-strip'), SIDE = 180;
  let on = false, cur = -1, tx = 0, ty = 0, raf = 0, last = 0, vx = 0;
  const X = spring(0, { k: 150, c: 21 }), Y = spring(0, { k: 150, c: 21 }), A = spring(0, { k: 60, c: 5.5 });

  const write = () => { pp.style.transform = `translate3d(${X.x.toFixed(1)}px,${Y.x.toFixed(1)}px,0)`; pp.style.setProperty('--swing', A.x.toFixed(2) + 'deg'); };
  function frame(now) {
    raf = 0;
    const dt = last ? Math.min(.04, (now - last) / 1000) : 1 / 60; last = now;
    const x0 = X.x; X.step(tx, dt); Y.step(ty, dt);
    const v = (X.x - x0) / dt; A.kick(clamp((v - vx) * -.055, -60, 60)); vx = v; // the pin speeds up, the paper lags
    A.step(on ? 1.5 : 0, dt); write();
    if (on || !A.resting(0, .05) || !X.resting(tx, .3)) raf = requestAnimationFrame(frame);
  }
  function place(x, y, now) {
    tx = clamp(x, SIDE + 8, innerWidth - SIDE - 8);
    ty = clamp(y, document.querySelector('header').offsetHeight + 22, innerHeight - 350);
    if (now || !prefs.motion) { X.set(tx); Y.set(ty); vx = 0; if (!prefs.motion) { A.set(0); write(); return; } }
    if (!raf) { last = 0; raf = requestAnimationFrame(frame); }
  }
  function show(i, x, y) {
    if (!on) { // it appears where the pointer is, already showing this project
      strip.style.transition = 'none'; strip.style.transform = `translateY(${-i * 100 / list.length}%)`; strip.offsetHeight; strip.style.transition = '';
      place(x, y, true); if (prefs.motion) { A.set(-9); write(); }
      on = true; pp.classList.add('on');
    } else if (i !== cur) { strip.style.transform = `translateY(${-i * 100 / list.length}%)`; A.kick((i > cur ? 1 : -1) * 28); sound.tick(.25); }
    cur = i; place(x, y);
  }
  function hide() { on = false; cur = -1; pp.classList.remove('on'); }

  ul.addEventListener('pointermove', e => {
    if (e.pointerType !== 'mouse') return;
    const li = e.target.closest('li'); if (li) show(+li.dataset.i, e.clientX + 210, e.clientY - 150);
  });
  ul.addEventListener('pointerleave', hide);
  ul.addEventListener('focusin', e => { if (!e.target.matches(':focus-visible')) return; const r = e.target.getBoundingClientRect(); show(+e.target.closest('li').dataset.i, innerWidth * .6, r.top - 60); });
  ul.addEventListener('focusout', hide);
  addEventListener('scroll', () => { if (on && !ul.matches(':hover') && !ul.contains(document.activeElement)) hide(); }, { passive: true });
}
