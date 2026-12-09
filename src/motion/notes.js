// Pinned paper hangs from its pin and swings on a damped spring.
//  · rest tilt: random within ±3.5° for notes (hand-placed), almost straight for tools hanging on pegs
//  · scrolling sways whatever is on screen: the paper lags behind the page, then settles
//  · hovering straightens a note; hovering a tool sets it swinging; a mouse drag turns a note round its pin
//  · the first time a note comes into view it drops in already swinging
// Only CSS custom properties are written: --rot (the `rotate` value) and --ty (the drop, via `translate`). GSAP must not
// tween transforms on these elements: it would fold `rotate` into its own transform while it runs.
// With motion off nothing runs and the CSS rest tilt stays.
import { prefs } from '../prefs.js';
import { PHONE } from '../gl/support.js'; // phones: paper doesn't sway with the scroll (a style write per note per frame)
import { spring } from './spring.js';
import { sound } from '../sound.js';

const SEL = '.sh>.eb, .note, .tool, .badge';
const items = new Map();
let raf = 0, last = 0, lastY = 0, lastV = 0;
let seed = 23; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));
const DEG = 180 / Math.PI;

function start() { if (!raf && prefs.motion) { last = 0; raf = requestAnimationFrame(frame); } }

function frame(now) {
  raf = 0;
  if (!prefs.motion || document.hidden) return;
  const dt = last ? Math.min(.05, (now - last) / 1000) : 1 / 60; last = now;
  const y = scrollY, v = (y - lastY) / dt, dv = v - lastV; lastY = y; lastV = v;
  let busy = Math.abs(v) > 1;
  items.forEach(s => {
    if (!s.vis) return;
    // the page accelerates, the paper lags: a kick proportional to the change in scroll speed
    if (!PHONE && Math.abs(dv) > 40) s.sp.kick(clamp(-dv * .03 * s.side * s.weight, -90, 90));
    const target = s.drag ? s.dragTo : s.hover ? 0 : s.rest;
    const x = s.sp.step(target, dt), yy = s.ty.step(0, dt);
    if (Math.abs(x - s.written) > .01) { s.el.style.setProperty('--rot', x.toFixed(2) + 'deg'); s.written = x; }
    if (Math.abs(yy - s.wy) > .05) { s.el.style.setProperty('--ty', yy.toFixed(1) + 'px'); s.wy = yy; }
    if (!s.sp.resting(target, .03) || !s.ty.resting(0, .1)) busy = true;
  });
  if (busy) raf = requestAnimationFrame(frame);
}

/** drop a note back onto its pin, swinging (deg ≈ the size of the first swing) */
export function swingNote(el, deg = 12, drop = 18) {
  const s = el && items.get(el);
  if (!s || !prefs.motion) return;
  s.sp.kick(deg * 7.5); if (drop) s.ty.set(-drop); start();
}

export function initNotes() {
  const io = new IntersectionObserver(es => es.forEach(e => {
    const s = items.get(e.target); if (!s) return;
    s.vis = e.isIntersecting;
    if (s.vis && !s.seen) { // drop in, already swinging
      s.seen = true;
      if (prefs.motion) { s.sp.set(s.rest + s.side * (s.badge ? 0 : s.tool ? 10 + rnd() * 8 : 16)); s.ty.set(s.badge ? 0 : s.tool ? -40 : -26); }
    }
    if (s.vis) start();
  }), { rootMargin: '60px 0px' });

  function add(el) {
    if (items.has(el)) return;
    // badge: a name badge on a lanyard (sections/roles.js). Long and heavy: it swings slowly, and drops in by itself
    const badge = el.classList.contains('badge'), tool = badge || el.classList.contains('tool');
    let rest = badge ? (rnd() * 2 - 1) * .7 : tool ? (rnd() * 2 - 1) * 1.2 : (rnd() * 2 - 1) * 3.5;
    if (!tool && Math.abs(rest) < 1) rest = rest < 0 ? -1 : 1;
    el.style.setProperty('--tilt', rest.toFixed(2) + 'deg');
    const s = {
      el, tool, badge, rest, side: rest < 0 ? -1 : 1, weight: badge ? .16 : tool ? .7 : 1,
      sp: spring(rest, badge ? { k: 26, c: 2.2 } : tool ? { k: 70, c: 4.2 } : { k: 55, c: 5 }), ty: spring(0, { k: 140, c: 15 }),
      vis: false, seen: false, hover: false, drag: false, dragTo: 0, written: Infinity, wy: Infinity,
    };
    items.set(el, s); io.observe(el);

    el.addEventListener('pointerenter', e => {
      if (!prefs.motion || e.pointerType === 'touch') return;
      if (tool) s.sp.kick((e.movementX >= 0 ? 1 : -1) * (badge ? 9 : 70)); else s.hover = true;
      start();
    });
    el.addEventListener('pointerleave', () => { s.hover = false; start(); });
    el.addEventListener('pointerdown', e => {
      if (!prefs.motion) return;
      if (tool || e.pointerType === 'touch') { if (!badge) s.sp.kick((rnd() < .5 ? -1 : 1) * 80); start(); return; }
      // grab a note: it turns round its pin, following the pointer
      const r = el.getBoundingClientRect(), px = r.left + r.width / 2, py = r.top;
      const a0 = Math.atan2(e.clientX - px, e.clientY - py) * DEG, x0 = s.sp.x;
      s.drag = true; s.sp.k = 420; s.sp.c = 30; el.setPointerCapture(e.pointerId); el.classList.add('grab');
      const move = ev => { s.dragTo = clamp(x0 - (Math.atan2(ev.clientX - px, ev.clientY - py) * DEG - a0), -40, 40); start(); };
      const up = () => {
        s.drag = false; s.sp.k = 55; s.sp.c = 5; el.classList.remove('grab'); sound.tick(.5); start();
        el.removeEventListener('pointermove', move); el.removeEventListener('pointerup', up); el.removeEventListener('pointercancel', up);
      };
      el.addEventListener('pointermove', move); el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up);
    });
  }

  const scan = () => document.querySelectorAll(SEL).forEach(add);
  scan();
  // tools and chapter notes can be rendered later: pick them up when they appear
  new MutationObserver(scan).observe(document.querySelector('main'), { childList: true, subtree: true });

  lastY = scrollY;
  addEventListener('scroll', start, { passive: true });
  prefs.on(v => {
    if (v) { lastY = scrollY; lastV = 0; start(); return; }
    items.forEach(s => { s.el.style.removeProperty('--rot'); s.el.style.removeProperty('--ty'); s.written = s.wy = Infinity; s.sp.set(s.rest); s.ty.set(0); s.hover = s.drag = false; });
  });
}
