// The project cards: the slab itself, and its printing: the front (the proof and what it was built with) and the back
// (the real stage diagram, laid out by rank, top to bottom = pipeline order, and lane). Printed on canvases in 640×896 units at K× resolution.
import { t as tr } from '../i18n.js';
import * as THREE from 'three';
import { PHONE } from './support.js';

export const W = 2, H = 2.8, T = .05;            // card size (scene units)
export const PW = W - .14, PHt = H - .14;        // printed area
export const TW = 640, TH = 896;                 // drawing units (5:7, like the card)
export const K = PHONE ? 1.8 : 1.6;                    // print resolution: sharp in the camera's close-ups
export const FH = '"Inter Tight", Inter, system-ui, sans-serif', FB = 'Inter, system-ui, sans-serif', FM = '"IBM Plex Mono", ui-monospace, monospace';
const pad = n => String(n).padStart(2, '0');
export const hexStr = c => '#' + c.toString(16).padStart(6, '0');
export const tint = (c, k) => { const r = c >> 16 & 255, g = c >> 8 & 255, b = c & 255, m = v => Math.round(v * k + 255 * (1 - k)); return `rgb(${m(r)},${m(g)},${m(b)})`; };

function wrap(g, text, maxW) {
  const words = String(text || '').split(' '), lines = []; let line = '';
  for (const w of words) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
  if (line) lines.push(line); return lines;
}
export function canvasTex() {
  const c = document.createElement('canvas'); c.width = TW * K; c.height = TH * K;
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 16;
  const g = c.getContext('2d', { willReadFrequently: true }); g.scale(K, K); // kept in memory: reprinting a card from a GPU canvas stalled the scroll for 150 ms
  return { c, g, tex };
}
function paper(g, a = '#ffffff', b = '#f3f1ec') { const bg = g.createLinearGradient(0, 0, 0, TH); bg.addColorStop(0, a); bg.addColorStop(1, b); g.fillStyle = bg; g.fillRect(0, 0, TW, TH); }

/* ---------- the front: the project's proof (gl/cardproof.js draws it) over what it was built with ---------- */
// The text beside the card already says the name, the role and the results, so the card shows something instead.
export const IMG = { x: 44, y: 92, w: TW - 88, h: 255 }; // where a real capture of the app sits, when the project has one
export function drawFront(f, sys, i, N, proof, img) {
  const g = f.g, col = hexStr(sys.color), X = 44, R = TW - 44, IW = R - X, p = sys.card && sys.card.proof;
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  paper(g);
  g.fillStyle = col; g.fillRect(0, 0, TW, 14);
  g.font = `700 32px ${FH}`; g.fillStyle = '#16171a'; g.fillText(sys.name, X, 68);
  g.font = `500 20px ${FM}`; g.fillStyle = '#8a8f98'; g.textAlign = 'right'; g.fillText(`${pad(i + 1)} / ${pad(N)}`, R, 66); g.textAlign = 'left';
  if (sys.shot && p && p.kind !== 'grid') {
    g.save(); g.beginPath(); g.roundRect(IMG.x, IMG.y, IMG.w, IMG.h, 14); g.clip();
    g.fillStyle = '#16171a'; g.fillRect(IMG.x, IMG.y, IMG.w, IMG.h); if (img) g.drawImage(img, IMG.x, IMG.y, IMG.w, IMG.h); g.restore();
    g.font = `500 20px ${FB}`; g.fillStyle = '#5f636b'; g.fillText(sys.shot.cap, X, 378);
  }
  proof.print(g);
  // built with: as many rows of chips as fit
  const top = 700; g.fillStyle = '#e4e1db'; g.fillRect(X, top, IW, 2);
  g.font = `500 20px ${FM}`; let cx = X, cy = top + 20;
  for (const t of (sys.card && sys.card.stack) || sys.tools) {
    const w = g.measureText(t).width + 26;
    if (cx + w > R) { cx = X; cy += 47; }
    if (cy + 38 > TH - 24) break;
    g.beginPath(); g.roundRect(cx, cy, w, 38, 10); g.fillStyle = tint(sys.color, .1); g.fill();
    g.fillStyle = '#2b2e33'; g.fillText(t, cx + 13, cy + 26); cx += w + 8;
  }
  f.tex.needsUpdate = true;
}

/* ---------- the card itself: a thin rounded slab, cut fine enough to bend ---------- */
export function cardBody() {
  const r = .09, cuts = (L, mid) => { const a = []; for (let i = 0; i <= 5; i++) a.push(-L / 2 + r * i / 5); for (let i = 1; i < mid; i++) a.push(-L / 2 + r + (L - 2 * r) * i / mid); for (let i = 5; i >= 0; i--) a.push(L / 2 - r * i / 5); return a; };
  const xs = cuts(W, 8), ys = cuts(H, 22), nx = xs.length - 1, ny = ys.length - 1;
  const g = new THREE.BoxGeometry(1, 1, T, nx, ny, 1), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    let x = xs[Math.round((p.getX(i) + .5) * nx)], y = ys[Math.round((p.getY(i) + .5) * ny)];
    const dx = Math.abs(x) - (W / 2 - r), dy = Math.abs(y) - (H / 2 - r);
    if (dx > 0 && dy > 0) { const k = Math.max(dx, dy) / Math.hypot(dx, dy); x = Math.sign(x) * (W / 2 - r + dx * k); y = Math.sign(y) * (H / 2 - r + dy * k); } // round the corner
    p.setXY(i, x, y);
  }
  g.computeVertexNormals();
  return g;
}
// Paper flex: a moving card bends, its edges lagging behind (bow: top and bottom; tw: the two sides, as it turns).
// Applied in the card's own space, so everything printed on it or standing on it bends with it. U = { bow, tw } uniforms.
// side −1: something on the back, which is mounted the other way round.
export function flex(mat, U, side = 1) {
  mat.onBeforeCompile = sh => {
    sh.uniforms.uBow = U.bow; sh.uniforms.uTw = U.tw;
    sh.vertexShader = 'uniform float uBow, uTw; varying float vLit;\n' + sh.vertexShader.replace('#include <project_vertex>', `
      vec4 mvPosition = vec4(transformed, 1.);
      #ifdef USE_INSTANCING
        mvPosition = instanceMatrix * mvPosition;
      #endif
      float fx = mvPosition.x, fy = mvPosition.y;
      mvPosition.z += ${side.toFixed(1)} * uBow * fy * fy + uTw * fx * abs(fx);
      vLit = dot(vec2(-2. * uTw * abs(fx), ${(-2 * side).toFixed(1)} * uBow * fy), vec2(.35, .65));
      mvPosition = modelViewMatrix * mvPosition;
      gl_Position = projectionMatrix * mvPosition;`);
    sh.fragmentShader = 'varying float vLit;\n' + sh.fragmentShader.replace('#include <opaque_fragment>', 'outgoingLight *= clamp(1. + vLit * .9, .78, 1.06);\n#include <opaque_fragment>');
  };
  mat.customProgramCacheKey = () => 'flex' + side;
  return mat;
}

/* ---------- the back: the stage diagram ---------- */
export function layoutBack(sys) {
  const R = Math.max(0, ...sys.st.map(n => n.r)), L = Math.max(.5, ...sys.st.map(n => Math.abs(n.l)));
  const top = 168, bottom = TH - 50, nh = 84;
  const gap = Math.min(150, (bottom - top - nh) / Math.max(1, R)), used = R * gap + nh, off = (bottom - top - used) / 2;
  const pitch = Math.min(200, (TW - 70) / (2 * L + 1));
  const per = {}; sys.st.forEach(n => { per[n.r] = (per[n.r] || 0) + 1; });
  return sys.st.map((n, j) => ({ j, n, x: TW / 2 + n.l * pitch, y: top + off + n.r * gap + nh / 2, w: per[n.r] > 1 ? Math.min(230, pitch - 10) : 270, h: nh }));
}
// k = the current step (sys.steps): its stages light up together, stages of earlier steps read as done
export function drawBack(b, sys, k) {
  const g = b.g, col = hexStr(sys.color), nodes = b.nodes, by = Object.fromEntries(nodes.map(o => [o.n.id, o]));
  const cur = new Set(k >= 0 ? sys.steps[k].nodes : []), past = new Set(k > 0 ? sys.steps.slice(0, k).flatMap(s => s.nodes) : []);
  g.textAlign = 'left'; g.textBaseline = 'alphabetic';
  paper(g, '#fcfbf8', '#f1efea');
  g.font = `500 18px ${FM}`; g.fillStyle = '#8a8f98'; g.fillText(tr('HOW IT WORKS'), 44, 70);
  if (k >= 0) { g.textAlign = 'right'; g.fillStyle = col; g.fillText(`${tr('STEP')} ${pad(k + 1)} / ${pad(sys.steps.length)}`, TW - 44, 70); g.textAlign = 'left'; }
  g.font = `700 36px ${FH}`; g.fillStyle = '#16171a'; g.fillText(sys.name, 44, 114);
  g.fillStyle = '#e2dfd9'; g.fillRect(44, 136, TW - 88, 2);
  sys.ed.forEach(([a, c]) => {
    const A = by[a], C = by[c]; if (!A || !C) return;
    const x0 = A.x, y0 = A.y + A.h / 2, x1 = C.x, y1 = C.y - C.h / 2, my = (y0 + y1) / 2, into = cur.has(c);
    g.beginPath(); g.moveTo(x0, y0); g.bezierCurveTo(x0, my, x1, my, x1, y1);
    g.strokeStyle = into ? col : '#a9adb5'; g.lineWidth = into ? 5 : 3; g.stroke();
  });
  nodes.forEach(o => {
    const on = cur.has(o.n.id), done = !on && past.has(o.n.id), x = o.x - o.w / 2, y = o.y - o.h / 2;
    g.beginPath(); g.roundRect(x, y, o.w, o.h, 14);
    g.fillStyle = on ? tint(sys.color, .17) : '#ffffff'; g.fill();
    g.lineWidth = on ? 5 : 2.5; g.strokeStyle = on ? col : done ? '#3f434a' : '#b9bcc3'; g.stroke();
    g.font = `500 15px ${FM}`; g.fillStyle = on ? col : '#7d828b'; g.textAlign = 'left'; g.fillText(pad(o.j + 1), x + 10, y + 20);
    let size = 25, lines;
    const weight = on ? 700 : 600;
    do { g.font = `${weight} ${size}px ${FB}`; lines = wrap(g, o.n.name, o.w - 16); size--; } while ((lines.length > 2 || lines.some(l => g.measureText(l).width > o.w - 12)) && size > 12);
    g.fillStyle = on || done ? '#16171a' : '#4a4e56'; g.textAlign = 'center';
    const lh = size + 4, y0 = o.y + 12 - (Math.min(2, lines.length) - 1) * lh / 2;
    lines.slice(0, 2).forEach((l, i) => g.fillText(l, o.x, y0 + i * lh));
  });
  g.textAlign = 'left';
  b.tex.needsUpdate = true;
}
