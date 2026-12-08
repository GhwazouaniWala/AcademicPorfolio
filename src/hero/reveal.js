// Hero portrait with a reveal lens: Wala's photo on top; under it, his silhouette filled with the tools he uses (every
// tool named in src/data/systems.js, so nothing here goes beyond the fact bank; the ones used in more than one project
// in orange). With WebGL the under layer is a field of extruded 3D logos (hero/logos3d.js) and the lens names the tool
// at its centre; without it, a typographic portrait of the tool names, lit by the photo.
// A lens follows the pointer and shows the under layer through a CSS mask; on load it sweeps once to show it is there.
import { t as tr } from '../i18n.js';
import { SYSTEMS } from '../data/systems.js';
import { prefs } from '../prefs.js';
import { GL_OK } from '../gl/support.js';

const MONO = '"IBM Plex Mono", ui-monospace, monospace';

function toolList() {
  const n = {};
  for (const s of SYSTEMS) for (const t of [...s.tools, ...s.st.flatMap(x => x.tools)]) { const k = t.trim(); if (k) n[k] = (n[k] || 0) + 1; }
  return Object.entries(n).sort((a, b) => b[1] - a[1]).map(([name, uses]) => ({ name: name.toUpperCase(), raw: name, uses, hot: uses > 1 }));
}

// draws the under layer at the element's size: rows of tool names, lit by the photo, cut to the silhouette
function drawStack(canvas, photo, tools) {
  const r = canvas.getBoundingClientRect(), dpr = Math.min(2, devicePixelRatio || 1);
  const W = Math.round(r.width * dpr), H = Math.round(r.height * dpr); if (!W || !H) return;
  canvas.width = W; canvas.height = H;
  const g = canvas.getContext('2d');
  const fs = Math.max(8, r.width / 52) * dpr, lh = fs * 1.32, sep = '  /  ';
  g.font = `500 ${fs}px ${MONO}`; g.textBaseline = 'top';
  let seed = 7; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const hot = [];
  for (let y = 0, row = 0; y < H; y += lh, row++) {
    // each row starts at a different tool and offset, so the columns never line up
    let x = -rnd() * fs * 8, i = Math.floor(rnd() * tools.length);
    while (x < W) {
      const t = tools[i++ % tools.length];
      g.fillStyle = '#fff'; g.fillText(t.name, x, y);
      const w = g.measureText(t.name).width;
      if (t.hot) hot.push([t.name, x, y]);
      x += w + g.measureText(sep).width;
    }
  }
  // brightness from the photo (with a floor, so the dark shirt still shows its text)
  g.globalCompositeOperation = 'source-in';
  g.filter = 'grayscale(1) brightness(1.55) contrast(1.15)'; g.drawImage(photo, 0, 0, W, H); g.filter = 'none';
  g.globalCompositeOperation = 'source-atop'; g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(0, 0, W, H);
  // the tools used across projects, in the site's orange
  g.globalCompositeOperation = 'source-over'; g.fillStyle = '#FF5A1F';
  for (const [s, x, y] of hot) g.fillText(s, x, y);
  // dark ground behind the text, then everything cut to his silhouette
  g.globalCompositeOperation = 'destination-over'; g.fillStyle = '#121316'; g.fillRect(0, 0, W, H);
  g.globalCompositeOperation = 'destination-in'; g.drawImage(photo, 0, 0, W, H);
  g.globalCompositeOperation = 'source-over';
}

export function initReveal(el) {
  const photo = el.querySelector('.rv-photo'), stack = el.querySelector('.rv-stack'), logos = el.querySelector('.rv-logos');
  const label = el.querySelector('.rv-lens span');
  const hint = el.querySelector('.rv-hint');
  if (hint && matchMedia('(pointer:coarse)').matches) hint.textContent = tr('Tap to see my toolkit');
  if (!photo || !stack) return;
  const tools = toolList();
  let layer = null;
  const decoded = photo.decode ? photo.decode().catch(() => {}) : Promise.resolve();
  // the 3D logo field, or (no WebGL, or it fails to build) the typographic stack
  const flat = () => {
    if (logos) logos.remove();
    const redraw = () => drawStack(stack, photo, tools);
    return (document.fonts ? document.fonts.load(`500 12px ${MONO}`).catch(() => {}) : Promise.resolve())
      .then(() => { redraw(); new ResizeObserver(redraw).observe(el); });
  };
  const deep = () => import('./logos3d.js').then(m => m.createLogoLayer(logos, photo, new Map(tools.map(t => [t.raw, t.uses])))).then(l => {
    layer = l; stack.remove(); el.classList.add('rv-gl');
    const fit = () => { layer.resize(el.clientWidth, el.clientHeight); set(); };
    fit(); new ResizeObserver(fit).observe(el);
  });
  decoded.then(() => (GL_OK && logos ? deep().catch(e => { console.warn('logo layer', e); layer = null; return flat(); }) : flat()))
    .then(() => { el.classList.add('rv-on'); intro(); });

  // the lens: position eases toward the pointer, radius springs open on hover and shut on leave
  const s = { x: 0, y: 0, tx: 0, ty: 0, r: 0, tr: 0, vr: 0 }; let raf = 0, demo = null;
  const R = () => el.clientWidth * .2;
  const set = () => {
    el.style.setProperty('--x', s.x.toFixed(1) + 'px'); el.style.setProperty('--y', s.y.toFixed(1) + 'px');
    el.style.setProperty('--r', Math.max(0, s.r).toFixed(1) + 'px');
    el.classList.toggle('rv-open', s.r > 2); // the ring and its label show only while the lens is open
    if (layer) { const t = layer.draw(s.x, s.y, Math.max(0, s.r)); if (t && label && label.textContent !== t) label.textContent = t; }
  };
  const tick = () => {
    raf = 0;
    const k = prefs.motion ? .22 : 1;
    s.x += (s.tx - s.x) * k; s.y += (s.ty - s.y) * k;
    if (prefs.motion) { s.vr += (s.tr - s.r) * .18; s.vr *= .68; s.r += s.vr; } else s.r = s.tr;
    set();
    if (Math.abs(s.tx - s.x) + Math.abs(s.ty - s.y) + Math.abs(s.tr - s.r) + Math.abs(s.vr) > .2) raf = requestAnimationFrame(tick);
  };
  const go = () => { if (!raf) raf = requestAnimationFrame(tick); };
  const at = e => { const b = el.getBoundingClientRect(); return [e.clientX - b.left, e.clientY - b.top]; };
  const move = e => {
    if (demo) { demo.kill(); demo = null; }
    [s.tx, s.ty] = at(e); if (!s.r) { s.x = s.tx; s.y = s.ty; }
    s.tr = R(); el.classList.add('rv-used'); go();
  };
  const leave = () => { s.tr = 0; go(); };
  el.addEventListener('pointermove', move); el.addEventListener('pointerdown', move);
  el.addEventListener('pointerleave', leave);
  el.addEventListener('pointerup', e => { if (e.pointerType !== 'mouse') setTimeout(leave, 1400); });

  // once, on load: the lens opens on the face and drifts across it, then closes (skipped with Motion off)
  function intro() {
    if (!prefs.motion) return;
    const w = el.clientWidth, h = el.clientHeight;
    let t0 = 0; const path = t => [w * (.36 + .3 * t), h * (.38 + .06 * Math.sin(t * Math.PI))];
    const step = ms => {
      if (!demo) return;
      t0 = t0 || ms; const t = Math.min(1, (ms - t0) / 2200);
      [s.tx, s.ty] = path(t); if (!s.r) { s.x = s.tx; s.y = s.ty; }
      s.tr = t < .85 ? R() * .85 : 0; go();
      if (t < 1) requestAnimationFrame(step); else demo = null;
    };
    demo = { kill() { demo = null; } };
    setTimeout(() => demo && requestAnimationFrame(step), 1100);
  }
  set();
}
