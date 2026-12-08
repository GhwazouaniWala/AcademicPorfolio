// The story behind a project: a row of pinned notes (problem, scope, choice, lessons, limits) joined by an orange thread,
// like an investigation board. When it comes into view the thread runs from pin to pin, and each note drops onto its
// pin as the thread reaches it. The thread hangs: it sways as the page scrolls, and the pointer can pluck it.
// With motion off everything is simply there.
import gsap from 'gsap';
import { STORY_NOTES } from '../data/stories.js';
import { prefs } from '../prefs.js';
import { spring } from '../motion/spring.js';
import { swingNote } from '../motion/notes.js';
import { sound } from '../sound.js';

const slack = (a, b) => 6 + Math.hypot(b.x - a.x, b.y - a.y) * .055; // how low the thread hangs
const NS = 'http://www.w3.org/2000/svg';
const ICON = {
  gh: '<svg viewBox="0 0 16 16" aria-hidden="true"><path fill="currentColor" d="M8 0C3.58 0 0 3.58 0 8c0 3.54 2.29 6.53 5.47 7.59.4.07.55-.17.55-.38 0-.19-.01-.82-.01-1.49-2.01.37-2.53-.49-2.69-.94-.09-.23-.48-.94-.82-1.13-.28-.15-.68-.52-.01-.53.63-.01 1.08.58 1.23.82.72 1.21 1.87.87 2.33.66.07-.52.28-.87.51-1.07-1.78-.2-3.64-.89-3.64-3.95 0-.87.31-1.59.82-2.15-.08-.2-.36-1.02.08-2.12 0 0 .67-.21 2.2.82.64-.18 1.32-.27 2-.27s1.36.09 2 .27c1.53-1.04 2.2-.82 2.2-.82.44 1.1.16 1.92.08 2.12.51.56.82 1.27.82 2.15 0 3.07-1.87 3.75-3.65 3.95.29.25.54.73.54 1.48 0 1.07-.01 1.93-.01 2.2 0 .21.15.46.55.38A8.01 8.01 0 0 0 16 8c0-4.42-3.58-8-8-8z"/></svg>',
  hf: '<span aria-hidden="true">🤗</span>',
  doc: '<svg viewBox="0 0 16 16" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linejoin="round"><path d="M3.5 1.5h6l3 3v10h-9zM9.5 1.5v3h3M6 8h4M6 11h4"/></svg>',
};

/** the project's links, under its title */
export const linksHtml = links => links.map(([label, url, icon]) => `<li><a href="${url}" target="_blank" rel="noopener">${ICON[icon] || ''}${label}<i aria-hidden="true">↗</i></a></li>`).join('');

export function createStory(root) {
  const board = root.querySelector('.st-board'), ol = root.querySelector('ol'), svg = root.querySelector('svg');
  // the notes are made once and refilled for each project (motion/notes.js keeps hold of them)
  const notes = STORY_NOTES.map(([key, label]) => {
    const li = document.createElement('li'); li.className = `note st-note st-${key}`; li.innerHTML = '<b></b><div></div>';
    li.firstChild.textContent = label; ol.append(li); return { key, li, body: li.lastChild };
  });
  const threads = notes.slice(1).map(() => {
    const g = ['st-sh', 'st-th'].map(c => { const p = document.createElementNS(NS, 'path'); p.setAttribute('class', c); p.setAttribute('pathLength', '1'); svg.append(p); return p; });
    return { g, x: spring(0, { k: 190, c: 5 }), y: spring(0, { k: 150, c: 5 }), a: null, b: null };
  });
  let live = [], played = false, tl = null, raf = 0, last = 0, lastY = 0, lastV = 0, visible = false;

  const draw = t => {
    const { a, b } = t; if (!a) return;
    const sag = slack(a, b), mx = (a.x + b.x) / 2 + t.x.x, my = (a.y + b.y) / 2 + sag * 2 + t.y.x;
    t.g.forEach((p, i) => p.setAttribute('d', `M${a.x} ${a.y + i * -3 + 3}Q${mx} ${my + i * -4 + 4} ${b.x} ${b.y + i * -3 + 3}`)); // the first is its shadow
  };
  function measure() {
    if (root.hidden) return;
    svg.setAttribute('viewBox', `0 0 ${board.clientWidth} ${board.clientHeight}`);
    threads.forEach((t, i) => {
      const p = live[i], q = live[i + 1]; t.g.forEach(e => { e.style.display = q ? '' : 'none'; }); t.a = null; if (!q) return;
      const pin = li => ({ x: li.offsetLeft + li.offsetWidth / 2, y: li.offsetTop + 1 });
      t.a = pin(p.li); t.b = pin(q.li); draw(t);
    });
  }
  function frame(now) {
    raf = 0; if (!visible || !prefs.motion) return;
    const dt = last ? Math.min(.04, (now - last) / 1000) : 1 / 60; last = now;
    const y = scrollY, v = (y - lastY) / dt, dv = v - lastV; lastY = y; lastV = v;
    let busy = Math.abs(v) > 1;
    threads.forEach(t => {
      if (!t.a) return;
      if (Math.abs(dv) > 30) t.y.kick(Math.max(-260, Math.min(260, dv * .07))); // the page moves, the thread lags
      t.x.step(0, dt); t.y.step(0, dt);
      if (!t.x.resting(0, .05) || !t.y.resting(0, .05)) busy = true;
      draw(t);
    });
    if (busy) raf = requestAnimationFrame(frame);
  }
  const wake = () => { if (!raf && visible && prefs.motion) { last = 0; raf = requestAnimationFrame(frame); } };

  const hold = on => { root.classList.toggle('st-wait', on); threads.forEach(t => t.g.forEach(p => { p.style.strokeDashoffset = on ? 1 : 0; })); };
  function play() {
    if (played || root.hidden) return; played = true;
    if (!prefs.motion) { hold(false); return; }
    tl = gsap.timeline();
    live.forEach((n, i) => {
      const at = i * .62;
      tl.call(() => { n.li.classList.add('in'); swingNote(n.li, (i % 2 ? -1 : 1) * 13); sound.tick(.4); if (i) { threads[i - 1].y.kick(220); wake(); } }, null, at);
      if (i < live.length - 1) tl.to(threads[i].g, { strokeDashoffset: 0, duration: .58, ease: 'power2.inOut' }, at + .08);
    });
  }
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) { lastY = scrollY; lastV = 0; wake(); } }).observe(board);
  const seen = new IntersectionObserver(([e]) => { if (e.isIntersecting && !document.documentElement.dataset.cut) play(); }, { threshold: [.12, .3, .5] });
  seen.observe(board);
  new ResizeObserver(measure).observe(board);
  addEventListener('scroll', wake, { passive: true });

  // pluck: the pointer crossing the thread pulls it along
  let px = 0, py = 0;
  board.addEventListener('pointermove', e => {
    const r = board.getBoundingClientRect(), x = e.clientX - r.left, y = e.clientY - r.top, ox = px, oy = py; px = x; py = y;
    if (!prefs.motion) return;
    threads.forEach(t => {
      if (!t.a) return;
      const k = (x - t.a.x) / (t.b.x - t.a.x); if (!(k > .04 && k < .96)) return;
      const at = yy => yy - ((1 - k) * t.a.y + k * t.b.y + 4 * k * (1 - k) * slack(t.a, t.b));
      if (at(y) * at(oy) < 0) { const f = Math.sign(y - oy) * Math.min(420, 120 + Math.abs(y - oy) * 22); t.y.kick(f); t.x.kick((x - ox) * 6); sound.tick(.5); wake(); }
    });
  });

  return {
    show(story) {
      if (tl) tl.kill(); tl = null; played = false;
      root.hidden = !story; if (!story) return;
      live = notes.filter(n => { const t = story[n.key]; n.li.hidden = !t; n.li.classList.remove('in'); if (!t) return false;
        n.body.replaceChildren(...[t].flat().map(x => { const p = document.createElement('p'); p.textContent = x; return p; })); return true; });
      board.style.setProperty('--n', live.length);
      hold(prefs.motion); if (!prefs.motion) played = true;
      requestAnimationFrame(measure);
      setTimeout(() => { const r = board.getBoundingClientRect(); if (r.top < innerHeight * .8 && r.bottom > 0) play(); }, 1250); // already in view once its page has slid up
    },
    still() { if (tl) tl.progress(1); hold(false); played = true; },
  };
}
