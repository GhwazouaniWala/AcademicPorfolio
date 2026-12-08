// Teardown state, router and replay. Renderers (Three.js or SVG) only draw what this module tells them.
import { t as tr } from '../i18n.js';
import { SYSTEMS } from '../data/systems.js';
import { prefs } from '../prefs.js';
import { createSvg } from './svg.js';
import { createStory, linksHtml } from './story.js';
import { sound } from '../sound.js';
import { cut } from '../motion/camera.js';
import { jump } from '../motion/smooth.js';

const $ = id => document.getElementById(id);
const DEV = import.meta.env.DEV; // open questions and empty slots show in dev only
const RUN = tr('Watch it run');
const PATH = /^\/work\/([\w-]+)\/?$/;
let gl = (() => {
  if (new URLSearchParams(location.search).has('nogl')) return false;
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
})();

let cur = null, T = 0, sel = null, hot = [], pk = [], raf = 0, playing = false, rStep = -1;
let story = null;
let lastCard = null, renderer = null, wantStage = null, mountId = 0;
const push = () => renderer && renderer.update({ sys: cur, t: T, sel, hot, packets: pk });
const emit = open => dispatchEvent(new CustomEvent('teardown', { detail: { open } }));
const pad = n => String(n).padStart(2, '0');
// the run log beside the stage: one line per step, the current one highlighted (the live region still says it)
function logClear() { $('td-log').innerHTML = ''; }
function logLine(tag, text) {
  const ol = $('td-log'); ol.querySelectorAll('li.on').forEach(li => li.classList.remove('on'));
  const li = document.createElement('li'); li.className = 'on';
  const b = document.createElement('b'); b.textContent = tag; const s = document.createElement('span'); s.textContent = text;
  li.append(b, s); ol.append(li); ol.scrollTop = ol.scrollHeight;
  $('td-out').textContent = text; sound.tick(.35);
}
const pick = id => { select(id); sound.tick(.6); }; // a stage chosen by the visitor (with a paper tick)
export const nav = { returnY: null, returnEl: null }; // where to scroll back to after "Read the case study", and what to focus there

/* ---------- renderer: Three.js when possible, SVG otherwise ---------- */
async function mount() {
  const id = ++mountId, stage = $('tdstage');
  if (renderer) renderer.dispose();
  renderer = null; stage.innerHTML = '';
  if (gl) { // 3D with motion off too: the shared stage then renders still frames
    try {
      const { createTeardownView } = await import('../gl/views/teardown.js');
      if (id !== mountId || !cur) return;
      renderer = createTeardownView(stage, { onSelect: pick });
      stage.dataset.mode = '3d';
    } catch (e) { console.warn('3D teardown unavailable, using the drawing.', e); }
  }
  if (id !== mountId || !cur) return;
  if (!renderer) { renderer = createSvg(stage, { onSelect: pick }); stage.dataset.mode = 'svg'; }
  $('b-ride').hidden = !renderer.ride; // ride-along is 3D only
  push();
}
function unmount() { mountId++; if (renderer) renderer.dispose(); renderer = null; $('tdstage').innerHTML = ''; }

/* ---------- open / close / select ---------- */
function tween(to, done) {
  cancelAnimationFrame(raf);
  if (!prefs.motion) { T = to; push(); done && done(); return; }
  const from = T, dur = 900 * Math.abs(to - from) + 1, t0 = performance.now();
  const tick = now => { const k = Math.min(1, (now - t0) / dur); T = from + (to - from) * k; push(); k < 1 ? raf = requestAnimationFrame(tick) : done && done(); };
  raf = requestAnimationFrame(tick);
}

function select(id) {
  if (!cur || !cur.by[id]) return;
  sel = id; cur.seen.add(id);
  const n = cur.by[id];
  $('parts').querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.id === id)));
  const chips = n.tools.filter(t => t !== 'multi-agent').map(t => `<span class="chip">${t}</span>`).join('');
  $('spec').innerHTML = `<dt>${n.name}</dt><dd>${n.what}</dd>${chips ? `<dt>${tr('Built with')}</dt><dd>${chips}</dd>` : ''}`
    + (DEV ? '<dt>Why this choice</dt><dd class="slot">from the repo</dd><dt>Evidence</dt><dd class="slot">link to file or commit</dd><dt>Recorded run</dt><dd class="slot">SLOT · trace output</dd>' : '');
  push();
}

// a real capture of the app (screenshot or screen recording), pinned beside the 3D view
function capture(shot) {
  const fig = $('td-shot'); fig.hidden = !shot; fig.replaceChildren(); if (!shot) return;
  const el = document.createElement(shot.video ? 'video' : 'img'); el.width = shot.w; el.height = shot.h;
  if (shot.video) { Object.assign(el, { src: shot.video, poster: shot.src, muted: true, loop: true, playsInline: true, preload: 'metadata', autoplay: prefs.motion, controls: !prefs.motion }); el.setAttribute('aria-label', shot.alt); }
  else { el.src = shot.src; el.alt = shot.alt; }
  const c = document.createElement('figcaption'); c.textContent = shot.cap; fig.append(el, c);
}

async function openSys(id) {
  const s = SYSTEMS.find(x => x.id === id && x.st.length);
  if (!s) { history.replaceState(null, '', '/'); if (cur) closeSys(); return; }
  if (cur === s) { if (wantStage && s.by[wantStage]) select(wantStage); wantStage = null; return; }
  stopRun(); cur = s; T = 0; hot = []; pk = [];
  lastCard = document.querySelector(`.card[data-id="${id}"]`);
  $('td-h').textContent = s.name; $('td-sub').textContent = s.sub || ''; $('td-out').textContent = ''; logClear(); rStep = -1;
  $('td-flag').textContent = DEV && s.flag ? '⚑ ' + s.flag : '';
  $('td-facts').innerHTML = [s.metric, ...s.facts].filter(Boolean).map(f => `<li>${f}</li>`).join('');
  $('td-links').innerHTML = linksHtml(s.links);
  capture(s.shot);
  $('parts').innerHTML = s.st.map((n, i) => `<li><button type="button" data-id="${n.id}" aria-pressed="false"><span class="b">${i + 1}</span><span>${n.name}</span></button></li>`).join('');
  $('teardown').hidden = false;
  select(s.by[wantStage] ? wantStage : s.st[0].id); wantStage = null;
  story.show(s.story);
  emit(true);
  cut(() => jump($('teardown').getBoundingClientRect().top + scrollY - 72), 'sheet'); // its page slides up over the dimmed one
  $('td-h').setAttribute('tabindex', '-1'); $('td-h').focus({ preventScroll: true });
  await mount();
  if (cur === s) tween(1);
}

function closeSys(opt = {}) {
  if (!cur) return;
  stopRun();
  const s = cur;
  tween(0, () => {
    if (cur !== s) return;
    // the page slides back down (a plain close when a link already started its own camera move)
    if (opt.noScroll) finishClose(s, opt); else cut(() => finishClose(s, opt), 'unsheet');
  });
}
function finishClose(s, opt) {
  unmount(); $('teardown').hidden = true; cur = null; capture(null); emit(false);
  const el = nav.returnEl; nav.returnEl = null;
  if (el) { el.focus({ preventScroll: true }); if (!opt.noScroll && nav.returnY != null) jump(nav.returnY); nav.returnY = null; return; } // back to its row in the list
  if (!lastCard || !lastCard.offsetParent) { // 3D deck in use: return to the same card
    const back = $('ch-open'); if (back) back.focus({ preventScroll: true });
    if (!opt.noScroll) {
      if (nav.returnY != null) jump(nav.returnY);
      else if ($('work')) jump($('work').getBoundingClientRect().top + scrollY);
    }
    nav.returnY = null;
    return;
  }
  let tag = lastCard.querySelector('.stamp');
  if (!tag) { tag = document.createElement('span'); tag.className = 'stamp'; lastCard.append(tag); }
  tag.textContent = `viewed ${s.seen.size}/${s.st.length}`;
  lastCard.focus({ preventScroll: true });
  if (!opt.noScroll) lastCard.scrollIntoView({ block: 'center', behavior: 'instant' });
}

/* ---------- router: /work/<id> ---------- */
function route() { const m = location.pathname.match(PATH); if (m) openSys(m[1]); else if (cur) closeSys(); }
export function openStage(id, stage) {
  wantStage = stage || null;
  // only one /work entry above the page, so Close (history.back) always returns to the page
  if (location.pathname !== '/work/' + id) history[cur ? 'replaceState' : 'pushState']({ site: 1 }, '', '/work/' + id);
  route();
  if (cur) settle();
}

// opened straight on a project (a shared link): the page above it keeps growing while it builds itself, so stay at the
// top of the project until that is done or the visitor moves
function settle() {
  const moves = ['wheel', 'touchstart', 'pointerdown', 'keydown'];
  const ro = new ResizeObserver(() => { if (cur) jump($('teardown').getBoundingClientRect().top + scrollY - 72); });
  const stop = () => { ro.disconnect(); moves.forEach(t => removeEventListener(t, stop)); };
  moves.forEach(t => addEventListener(t, stop, { passive: true }));
  ro.observe(document.body); setTimeout(stop, 8000);
}
function leave() {
  if (history.state && history.state.site) history.back(); // popstate → route → close
  else { history.replaceState(null, '', '/'); closeSys(); }
}

/* ---------- run the flow: the project's script, or rank by rank ---------- */
// how long a step holds, so its effect can finish (ms)
const FXDUR = { loop: 3600, canary: 6200, flag: 2200, chip: 2400, ink: 1800, stamp: 2000, beams: 1600, scan: 1600, dossier: 1000, lenses: 1000, channels: 900, lift: 1200 };
const fxRun = name => renderer && renderer.fx && renderer.fx(name);
function stopRun(clearFx) { if (playing) cancelAnimationFrame(raf); playing = false; hot = []; pk = []; $('b-run').textContent = RUN; if (clearFx) fxRun('clear'); }
const names = ids => ids.map(id => cur.by[id].name).join(' + ');
function steps() {
  if (cur.script) return cur.script;
  const R = Math.max(...cur.st.map(n => n.r)), out = [];
  for (let r = 0; r <= R; r++) {
    const ids = cur.st.filter(n => n.r === r).map(n => n.id);
    out.push({ hot: ids, say: `${names(ids)}: ${ids.length === 1 ? cur.by[ids[0]].what : tr('in parallel.')}` });
    const go = cur.ed.filter(e => cur.by[e[0]].r === r);
    if (go.length) out.push({ go });
  }
  return out;
}
function run() {
  if (!cur) return;
  if (playing) { stopRun(true); push(); return; }
  const list = steps(), hs = list.filter(s => s.hot), total = pad(hs.length);
  T = 1;
  if (!prefs.motion) { // one step per click, no effects
    rStep = (rStep + 1) % hs.length; hot = hs[rStep].hot; pk = [];
    $('b-run').textContent = rStep === hs.length - 1 ? tr('Start again') : tr('Next step');
    if (rStep === 0) logClear();
    logLine(`${pad(rStep + 1)}/${total}`, hs[rStep].say || names(hot)); push(); return;
  }
  cancelAnimationFrame(raf); fxRun('clear'); playing = true; $('b-run').textContent = tr('Stop'); logClear();
  let i = -1, t0 = 0, n = 0;
  const dur = s => Math.max(s.hot ? 1500 : 700, FXDUR[s.fx] || 0);
  const enter = s => { if (s.fx) fxRun(s.fx); if (s.hot) { hot = s.hot; pk = []; logLine(`${pad(++n)}/${total}`, s.say || names(s.hot)); } else hot = []; };
  const tick = now => {
    if (!playing || !cur) return;
    if (i < 0 || now - t0 >= dur(list[i])) {
      i++; t0 = now;
      if (i >= list.length) { stopRun(false); push(); logLine(tr('done'), tr('Run complete.')); return; }
      enter(list[i]);
    }
    const s = list[i];
    if (s.go) pk = s.go.map(([a, c]) => [a, c, Math.min(1, (now - t0) / 700)]);
    push(); raf = requestAnimationFrame(tick);
  };
  raf = requestAnimationFrame(tick);
}

/* ---------- ride along: the camera follows the flow (3D only) ---------- */
async function ride() {
  if (!cur || !renderer || !renderer.ride) return;
  stopRun(true); T = 1; push();
  $('b-ride').disabled = true; logClear();
  const layers = pad(Math.max(...cur.st.map(n => n.r)) + 1);
  await renderer.ride(r => { const ids = cur.st.filter(n => n.r === r).map(n => n.id); hot = ids; push(); logLine(`${pad(r + 1)}/${layers}`, `${names(ids)}: ${ids.length === 1 ? cur.by[ids[0]].what : tr('in parallel.')}`); });
  hot = []; push(); $('b-ride').disabled = false;
}

export function initTeardown() {
  history.scrollRestoration = 'manual';
  story = createStory($('td-story'));
  $('reel').addEventListener('click', e => { const c = e.target.closest('button.card'); if (c) openStage(c.dataset.id); });
  $('parts').addEventListener('click', e => { const b = e.target.closest('button'); if (b) pick(b.dataset.id); });
  $('parts').addEventListener('keydown', e => {
    if (e.key !== 'ArrowDown' && e.key !== 'ArrowUp') return;
    const bs = [...$('parts').querySelectorAll('button')], i = bs.indexOf(document.activeElement);
    if (i < 0) return;
    e.preventDefault();
    const j = (i + (e.key === 'ArrowDown' ? 1 : -1) + bs.length) % bs.length;
    bs[j].focus(); pick(bs[j].dataset.id);
  });
  $('b-run').addEventListener('click', run);
  $('b-ride').addEventListener('click', ride);
  $('b-close').addEventListener('click', leave);
  addEventListener('keydown', e => { if (e.key === 'Escape' && cur) leave(); });
  addEventListener('popstate', route);
  // a "#section" link clicked while a teardown is open: drop the /work path and close in place
  addEventListener('hashchange', () => { if (cur && PATH.test(location.pathname)) { history.replaceState(null, '', '/' + location.hash); closeSys({ noScroll: true }); } });
  prefs.on(v => {
    if (cur) { stopRun(true); push(); if (!v) story.still(); }
    const vid = $('td-shot').querySelector('video'); if (vid) { vid.controls = !v; if (v) vid.play().catch(() => {}); else vid.pause(); }
  });
  route();
}
