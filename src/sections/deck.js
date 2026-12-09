// Selected work controller: pins the full-screen #work scene, maps scroll to a place in it (deckphase.js), and drives the
// text laid over the 3D scene: the project's name, its role, the sticky note (its numbers on the front, the current
// step on the back), the step list, buttons and progress.
// The text does not read the scroll: the 3D scene reports where it has got to (onState) and the text follows that, so
// the words and the picture always match. Changing project, the old name rolls out as the new one rolls in.
// With motion off: Prev / Next step / Next buttons step through the same states as still frames.
import { t } from '../i18n.js';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import { CustomEase } from 'gsap/CustomEase';
import gsap from 'gsap';
import { DECK, SYSTEMS } from '../data/systems.js';
import { openStage, nav } from '../teardown/state.js';
import { GL_OK } from '../gl/support.js';
import { prefs } from '../prefs.js';
import { theme, roomColor } from '../theme.js';
import { setRoom } from '../walls.js';
import { sound } from '../sound.js';
import { swingNote } from '../motion/notes.js';
import { glide, jump, lenis } from '../motion/smooth.js';
import { PH, INTRO, OUTRO, FRONT_C, FLIPS, changeStart, changeEnd, stepOf, stageC } from './deckphase.js';

gsap.registerPlugin(ScrollTrigger, SplitText, CustomEase);
CustomEase.create('cine', '0.16,1,0.3,1');
CustomEase.create('roll', '0.65,0,0.18,1');
const $ = id => document.getElementById(id);
const hex = c => '#' + c.toString(16).padStart(6, '0');
const pad = n => String(n).padStart(2, '0');
const coarse = matchMedia('(pointer:coarse)').matches;
const SPAN = FLIPS ? 145 : 85; // % of the screen's height scrolled per project
const COUNT = ['No', 'One', 'Two', 'Three', 'Four', 'Five', 'Six', 'Seven', 'Eight'];

/** change a line of text: the old one rolls out as the new one rolls in. by: 'chars' | 'lines' | '' (all at once) */
function roll(el, text, dir, by, { dur = .85, stagger = .016, delay = 0 } = {}) {
  el.querySelectorAll('.rl.out').forEach(o => o.remove()); // a change still under way gives way to this one
  const old = el.querySelector('.rl'), nu = document.createElement('span'); nu.className = 'rl'; nu.textContent = text;
  if (el._split) { gsap.killTweensOf(el._split); el._split = null; }
  if (!prefs.motion || !old || !old.textContent) { el.replaceChildren(nu); return; }
  if (old._st) old._st.revert();
  gsap.killTweensOf(old); gsap.set(old, { clearProps: 'all' });
  const w = old.offsetWidth; old.style.width = w + 'px'; // keep the old line breaks
  old.classList.add('out'); old.setAttribute('aria-hidden', 'true'); el.append(nu);
  const parts = e => { if (!by) return [e]; e._st = SplitText.create(e, { type: by === 'chars' ? 'words,chars' : by, mask: by, aria: 'none' }); return e._st[by]; };
  const out = parts(old), inn = parts(nu); el._split = inn;
  gsap.to(out, { yPercent: -112 * dir, duration: dur, stagger, delay, ease: 'roll', onComplete: () => old.remove() });
  gsap.fromTo(inn, { yPercent: 112 * dir }, { yPercent: 0, duration: dur, stagger, delay, ease: 'roll', onComplete: () => { el._split = null; if (nu._st) { nu._st.revert(); nu._st = null; } else gsap.set(nu, { clearProps: 'all' }); } });
}

/** a number's digits spin, then settle from left to right */
function scramble(el, delay) {
  const text = el.textContent, digits = text.match(/\d/g).length, o = { t: 0 }; let last = -1;
  const draw = () => { const f = Math.floor(o.t * 16); if (f === last) return; last = f; let d = 0; el.textContent = text.replace(/\d/g, n => ++d / (digits + 1) <= (o.t - .3) / .7 || o.t >= 1 ? n : Math.floor(Math.random() * 10)); };
  draw(); gsap.to(o, { t: 1, duration: 1, delay, ease: 'none', onUpdate: draw, onComplete: () => { el.textContent = text; } });
}

export function createDeckController() {
  const list = DECK, N = list.length, LEN = N + INTRO + OUTRO, box = document.querySelector('.chapters');
  let arr = 1, view = null, st = null, ci = null, c = FRONT_C, k = -2;

  $('ch-dots').innerHTML = list.map((s, i) => `<button type="button" aria-label="${s.name}" data-i="${i}"></button>`).join('');

  // before the first project and after the last one, the camera looks down on all the cards
  const more = COUNT[SYSTEMS.length - N].toLowerCase();
  const TABLE = { '-1': [t('Selected work'), t(`${COUNT[N]} systems, and the evidence that they work.`)], [N]: [t(`And ${more} more`), t('Each one with its problem, its key decision and its code.')] };

  // the sticky note: the numbers while the front shows (each one scrambles, then settles), then the current step
  function note(s, kk, arriving) {
    const el = $('ch-note'), b = document.createElement('b');
    if (kk >= 0) { const n = s.steps[kk]; b.textContent = n.title; el.replaceChildren(b, n.text); }
    else if (s.card) {
      b.textContent = t('Key results');
      const dl = document.createElement('span'); dl.className = 'kpis';
      s.card.kpis.forEach(([v, what]) => { const n = document.createElement('i'), l = document.createElement('span'); n.textContent = v; n.setAttribute('aria-label', v); l.textContent = what; dl.append(n, l); });
      el.replaceChildren(b, dl);
      if (arriving && prefs.motion) dl.querySelectorAll('i').forEach((n, j) => scramble(n, .2 + j * .12));
    } else { b.textContent = t('In numbers'); el.replaceChildren(b, s.metric || ''); }
    el.hidden = kk < 0 && !s.metric && !s.card;
  }

  // the room's colour behind the text, the same one the 3D scene fades to
  const paint = s => { box.style.setProperty('--room', hex(roomColor(s && s.id))); setRoom(s && s.id); };
  theme.on(() => paint(list[ci]));

  function change(i, dir) {
    const s = list[i];
    paint(s);
    box.classList.toggle('idle', !s);
    roll($('ch-name'), s ? s.name : TABLE[i][0], dir, 'chars');
    // what it is, then role · context · period
    roll($('ch-sub'), s ? (s.card ? `${s.card.summary}. ${[s.card.role, s.card.org, s.card.period].join(' · ')}` : s.sub || '') : TABLE[i][1], dir, 'lines', { stagger: .06, delay: .08 });
    if (!s) return;
    roll($('ch-count'), `${pad(i + 1)} / ${pad(N)}`, dir, '', { dur: .7 });
    const ol = $('ch-stages');
    if (prefs.motion && ol.children.length) { // the old list slips out as the new one slips in
      const gh = ol.cloneNode(true); gh.removeAttribute('id'); gh.setAttribute('aria-hidden', 'true'); gh.classList.add('ghost');
      Object.assign(gh.style, { left: ol.offsetLeft + 'px', top: ol.offsetTop + 'px', width: ol.offsetWidth + 'px' }); ol.after(gh);
      gsap.to(gh, { opacity: 0, x: -24 * dir, duration: .4, ease: 'power2.in', onComplete: () => gh.remove() });
    }
    ol.innerHTML = s.steps.map((n, j) => `<li data-j="${j}"><span>${pad(j + 1)}</span>${n.title}</li>`).join('');
    const repo = $('ch-repo'); repo.hidden = !s.repo; if (s.repo) repo.href = s.repo;
    box.style.setProperty('--pc', hex(s.color));
    $('ch-dots').querySelectorAll('button').forEach((b, j) => b.setAttribute('aria-current', String(j === i)));
    if (prefs.motion) gsap.fromTo('#ch-stages li', { x: 24 * dir, opacity: 0 }, { x: 0, opacity: 1, duration: .6, stagger: .05, delay: .3, ease: 'power3.out', overwrite: true, clearProps: 'transform,opacity' });
  }

  // the text for this moment: project i, cc of the way through it (−1 and N: looking down on the table)
  function hud(i, cc) {
    const newCard = i !== ci;
    if (newCard) { const first = ci === null, dir = first || i > ci ? 1 : -1; ci = i; k = -2; change(i, dir); if (!first && list[i]) sound.chime(i); }
    c = cc;
    const s = list[i];
    if (!s) { $('ch-bar').style.transform = `scaleX(${i < 0 ? 0 : 1})`; return; }
    const kk = stepOf(s, cc);
    if (kk !== k) {
      const arriving = k === -2; k = kk;
      const ol = $('ch-stages');
      ol.querySelectorAll('li').forEach((li, j) => { li.classList.toggle('on', j === k); li.classList.toggle('done', k >= 0 && j < k); });
      if (ol.scrollWidth > ol.clientWidth) { const li = ol.children[Math.max(0, k)]; if (li) ol.scrollTo({ left: li.offsetLeft - 16, behavior: prefs.motion ? 'smooth' : 'auto' }); } // phones: the row scrolls sideways
      note(s, k, arriving); swingNote($('ch-note'), (k % 2 ? 1 : -1) * (newCard ? 14 : 9));
    }
    box.classList.toggle('on-back', cc >= PH.back && cc < PH.deal);
    $('ch-bar').style.transform = `scaleX(${((i + cc) / N).toFixed(4)})`;
  }
  // motion off (and before the scene has loaded): the text follows the request itself
  function show(i, cc) { if (view) view.set(i + cc); if (!view || !prefs.motion) hud(i, cc); }

  const xOf = p => -INTRO + p * LEN, at = x => st.start + (st.end - st.start) * (x + INTRO) / LEN;
  const fromProgress = p => { const x = Math.min(N + OUTRO, Math.max(-INTRO, xOf(p))), i = x < 0 ? -1 : x >= N ? N : Math.floor(x); show(i, x - i); };
  const goTo = (i, cc) => glide(at(i + cc));
  // another project: the scroll goes there at once (gliding would play everything in between); the scene then plays
  // one direct change itself
  function goCard(i) {
    i = (i + N) % N;
    if (!st) return show(i, FRONT_C);
    if (i === ci) return goTo(i, FRONT_C);
    if (view) view.direct(); jump(at(i + FRONT_C));
  }
  function nextStage() { // motion off: front → each step on the back → the next project
    const s = list[ci], n = s.steps.length, kk = stepOf(s, c);
    if (!FLIPS) goCard(ci + 1);
    else if (n && c < PH.back) show(ci, stageC(n, 0));
    else if (n && kk >= 0 && kk < n - 1) show(ci, stageC(n, kk + 1));
    else goCard(ci + 1);
  }

  // stopped half way through a change? It finishes by itself, the way it was going.
  let idle = 0, dir = 1, touching = false;
  addEventListener('touchstart', () => { touching = true; }, { passive: true });
  ['touchend', 'touchcancel'].forEach(t => addEventListener(t, e => { touching = e.touches.length > 0; if (!touching && st && st.isActive) { clearTimeout(idle); idle = setTimeout(() => { idle = 0; settle(); }, 320); } }, { passive: true }));
  function settle() {
    if (!st || !prefs.motion || !st.isActive || touching) return; // never move the page under a finger
    const x = xOf(st.progress), go = to => glide(at(to), 1.5, t => t < .5 ? 2 * t * t : 1 - (-2 * t + 2) ** 2 / 2);
    for (let j = 0; j < N; j++) { const s = changeStart(j), e = changeEnd(j, N); if (x > s + .015 && x < e - .01) return go(dir > 0 ? e + .03 : j ? s - .02 : -INTRO); }
    const i = Math.floor(x), cc = x - i;
    if (list[i] && cc > PH.flip + .012 && cc < PH.back - .01) go(dir > 0 ? i + PH.back + .02 : i + PH.flip - .02);
  }
  function onScroll(s) {
    dir = s.direction; fromProgress(s.progress);
    if (lenis && Math.abs(lenis.velocity) > 1.5) { clearTimeout(idle); idle = 0; } // still rolling
    if (coarse) { clearTimeout(idle); idle = 0; } // a flick is still coasting: wait until it has really stopped
    if (!idle) idle = setTimeout(() => { idle = 0; settle(); }, coarse ? 260 : 140);
  }
  addEventListener('wheel', () => { clearTimeout(idle); idle = 0; }, { passive: true });
  addEventListener('touchmove', () => { clearTimeout(idle); idle = 0; }, { passive: true });

  $('ch-prev').addEventListener('click', () => goCard(ci - 1));
  $('ch-next').addEventListener('click', () => goCard(ci + 1));
  $('ch-stepbtn').addEventListener('click', nextStage);
  $('ch-dots').addEventListener('click', e => { const b = e.target.closest('button'); if (b) goCard(+b.dataset.i); });
  $('ch-stages').addEventListener('click', e => { const li = e.target.closest('li'); if (!li) return; const target = stageC(list[ci].steps.length, +li.dataset.j);
    if (st) goTo(ci, target); else show(ci, target); });
  $('ch-open').addEventListener('click', () => { if (!list[ci]) return; nav.returnY = scrollY; openStage(list[ci].id); });
  $('work').addEventListener('keydown', e => { const d = e.key === 'ArrowRight' ? 1 : e.key === 'ArrowLeft' ? -1 : 0; if (d) { e.preventDefault(); goCard(Math.max(-1, Math.min(N, ci)) + d); } });

  hud(0, FRONT_C);
  if (GL_OK) import('../gl/views/deck.js').then(({ createDeck }) => {
    const v = createDeck($('chview'), list, { onOpen: () => $('ch-open').click(), onState: (i, cc) => { if (prefs.motion) hud(i, cc); } });
    v.set(ci + c); v.arrive(arr); view = v; if (st) fromProgress(st.progress);
  }).catch(e => console.warn('3D deck unavailable, keeping the card list.', e));

  return {
    // called inside the motion layer's gsap.context, so it is reverted with it
    build(top) {
      document.documentElement.style.setProperty('--run', LEN * SPAN);
      st = ScrollTrigger.create({ trigger: '#work', start: top, end: 'bottom bottom', onUpdate: onScroll, onRefresh: s => fromProgress(s.progress) }); // (held in place by CSS sticky: about.css)
      fromProgress(st.progress);
    },
    /** how far the scene has slid up over the hero: the cards are dealt onto the table as it comes */
    arrive(a) { arr = a; if (view) view.arrive(a); },
    unbuild() { st = null; clearTimeout(idle); idle = 0; show(Math.max(0, Math.min(N - 1, ci)), FRONT_C); },
  };
}
