// The proof on the front of each project card: one small moving thing per project, instead of the same three numbers.
//   grid      ClaimShield: one tile per test output. 20 of 80 are lit; the rest turn over until all 80 are (real numbers)
//   channels  Solace: face, voice and words as three lines; where they disagree, it is flagged (an illustration, and says so)
//   dial      AutoPilot: a release moving through its stops: shadow, 10%, 50%, a human, 100%
// What it shows comes from sys.card.proof (src/data/systems.js). print() draws the fixed parts on the card's front;
// the rest is 3D, standing on the card. update(p, now): p ∈ [0,1] is how far it has played (the scroll drives it).
// Positions are in the print's own units (640×896), so print and pieces line up.
import { t as tr } from '../i18n.js';
import * as THREE from 'three';
import { buildPin } from './notes.js';
import { PW, PHt, TW, TH, T, FH, FB, FM, K, IMG, hexStr, flex } from './cardprint.js';
import { clamp, smooth } from '../sections/deckphase.js';
import { backOut } from '../motion/spring.js';

const X = x => (x / TW - .5) * PW, Y = y => (.5 - y / TH) * PHt, SX = w => w / TW * PW, SY = h => h / TH * PHt;
const Z = T / 2 + .002; // the printed surface
const INK = '#16171a', MUTE = '#5f636b';
const obj = new THREE.Object3D();
const ink = c => new THREE.Color(c).multiplyScalar(.62); // the studio lights are bright: a deeper colour comes out as the project's own
const text = (g, t, x, y, font, color = INK, align = 'left') => { g.font = font; g.fillStyle = color; g.textAlign = align; g.fillText(t, x, y); g.textAlign = 'left'; };

// a flat piece on the card, placed in print units
function plane(x, y, w, h, z, seg = 6) { return new THREE.PlaneGeometry(SX(w), SY(h), seg, seg).translate(X(x + w / 2), Y(y + h / 2), Z + z); }
// a piece of print that can change: redrawn only when its content does
function livePrint(U, x, y, w, h, draw) {
  const c = document.createElement('canvas'); c.width = w * K; c.height = h * K; const g = c.getContext('2d', { willReadFrequently: true }); g.scale(K, K);
  const tex = new THREE.CanvasTexture(c); tex.colorSpace = THREE.SRGBColorSpace; tex.anisotropy = 8;
  const mesh = new THREE.Mesh(plane(x, y, w, h, .003), flex(new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false }), U));
  let last; const set = (v, again) => { if (v === last && !again) return; last = v; g.clearRect(0, 0, w, h); g.textBaseline = 'alphabetic'; draw(g, v); tex.needsUpdate = true; };
  return { mesh, set, redraw: () => { if (last !== undefined) set(last, true); } };
}
let seed = 41; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

/* ---------- ClaimShield: the outputs, tile by tile ---------- */
function grid(sys, P, U) {
  const group = new THREE.Group(), n = P.of, cols = 10, px = IMG.w / cols, py = 44, y0 = 150;
  const off = new THREE.Color(0xa8a59d), on = ink(sys.color), mat = () => flex(new THREE.MeshStandardMaterial({ roughness: .55 }), U);
  const tiles = new THREE.InstancedMesh(new THREE.BoxGeometry(SX(47), SY(36), .014), mat(), n);
  const dots = new THREE.InstancedMesh(new THREE.CylinderGeometry(SX(11), SX(11), .014, 28).rotateX(Math.PI / 2), mat(), P.of2);
  tiles.frustumCulled = dots.frustumCulled = false;
  // which tiles start lit: scattered, as they were; the others turn over in a wave from the top left
  const order = Array.from({ length: n }, (_, k) => k).sort(() => rnd() - .5), lit = new Set(order.slice(0, P.from));
  const rest = order.slice(P.from, P.to).sort((a, b) => (a % cols + Math.floor(a / cols)) - (b % cols + Math.floor(b / cols)));
  const at = {}; rest.forEach((k, j) => { at[k] = j / rest.length * .62 + rnd() * .06; });
  const count = livePrint(U, 44, 508, IMG.w, 96, (g, v) => {
    const [num, done] = v.split('|'), col = hexStr(sys.color);
    text(g, num, 0, 78, `700 84px ${FH}`); const w = g.measureText(num).width;
    text(g, `/${P.of}`, w + 4, 78, `700 44px ${FH}`, '#8a8f98'); g.font = `700 44px ${FH}`; const x = w + 4 + g.measureText(`/${P.of}`).width + 24;
    text(g, tr('valid outputs'), x, 44, `600 25px ${FB}`); text(g, done === '1' ? tr('after QLoRA') : +num > P.from ? 'fine-tuning…' : tr('before QLoRA'), x, 76, `500 25px ${FB}`, done === '1' ? col : MUTE);
  });
  group.add(tiles, dots, count.mesh);
  let lastP = -1;
  return {
    group, redraw: count.redraw,
    print(g) {
      text(g, P.title, 44, 126, `600 27px ${FB}`);
      g.fillStyle = '#e4e1db'; g.fillRect(44, 612, IMG.w, 2);
      text(g, P.title2, 44, 648, `600 24px ${FB}`); text(g, `${P.from2} → ${P.to2}${tr(' of ')}${P.of2} ${P.unit2}`, TW - 44, 648, `500 22px ${FB}`, hexStr(sys.color), 'right');
    },
    update(p) {
      if (Math.abs(p - lastP) < 1e-4) return; lastP = p;
      let num = P.from;
      for (let k = 0; k < n; k++) {
        const q = lit.has(k) ? 1 : clamp((p - at[k]) / .24), a = Math.PI * smooth(q);
        if (!lit.has(k) && q > .5) num++;
        obj.position.set(X(44 + px * (k % cols + .5)), Y(y0 + py * (Math.floor(k / cols) + .5)), Z + .008 + Math.abs(Math.sin(a)) * .06);
        obj.rotation.set(a, 0, 0); obj.scale.setScalar(1); obj.updateMatrix(); tiles.setMatrixAt(k, obj.matrix); tiles.setColorAt(k, q > .5 ? on : off);
      }
      for (let k = 0; k < P.of2; k++) {
        const q = k < P.from2 ? 1 : k < P.to2 ? clamp((p - .7 - (k - P.from2) * .035) / .14) : 0;
        obj.position.set(X(44 + IMG.w / P.of2 * (k + .5)), Y(674), Z + .008); obj.rotation.set(0, 0, 0); obj.scale.setScalar(1 + Math.sin(Math.PI * q) * .35); obj.updateMatrix();
        dots.setMatrixAt(k, obj.matrix); dots.setColorAt(k, q > .5 ? on : off);
      }
      obj.scale.setScalar(1);
      [tiles, dots].forEach(m => { m.instanceMatrix.needsUpdate = true; m.instanceColor.needsUpdate = true; });
      count.set(`${num}|${num >= P.to ? 1 : 0}`);
    },
  };
}

/* ---------- Solace: three channels, and the moment they disagree ---------- */
function channels(sys, P, U) {
  const group = new THREE.Group(), M = 110, x0 = 140, x1 = TW - 44, ys = [472, 542, 612], A = 20, c0 = .78, half = .15;
  const col = new THREE.Color(sys.color), warn = new THREE.Color(0xff5a1f), tmp = new THREE.Color();
  const lines = ys.map(() => {
    const geo = new THREE.BufferGeometry(), idx = []; for (let j = 0; j < M - 1; j++) idx.push(2 * j, 2 * j + 1, 2 * j + 2, 2 * j + 1, 2 * j + 3, 2 * j + 2);
    geo.setIndex(idx); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(M * 6), 3)); geo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(M * 6), 3));
    const m = new THREE.Mesh(geo, flex(new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide }), U)); m.frustumCulled = false; group.add(m); return m;
  });
  const bx = x0 + (c0 - half) * (x1 - x0), bw = 2 * half * (x1 - x0);
  const band = new THREE.Mesh(plane(bx, ys[0] - 38, bw, ys[2] - ys[0] + 76, .002), flex(new THREE.MeshBasicMaterial({ color: 0xff5a1f, transparent: true, depthWrite: false, opacity: 0 }), U)); group.add(band);
  // the flag: a sticky note, pinned over the moment
  const flag = new THREE.Group(), fc = document.createElement('canvas'); fc.width = 400; fc.height = 130; const fg = fc.getContext('2d');
  const ft = new THREE.CanvasTexture(fc); ft.colorSpace = THREE.SRGBColorSpace;
  const drawFlag = () => { fg.fillStyle = '#FFE27A'; fg.fillRect(0, 0, 400, 130); fg.textAlign = 'center'; fg.font = `700 50px ${FH}`; fg.fillStyle = '#2a2416'; fg.fillText(P.flag, 200, 90); ft.needsUpdate = true; };
  const fw = SX(176), fh = fw * 130 / 400; flag.add(new THREE.Mesh(new THREE.PlaneGeometry(fw, fh), new THREE.MeshBasicMaterial({ map: ft, side: THREE.DoubleSide })));
  const pin = buildPin(); pin.scale.setScalar(.9); pin.position.set(0, fh * .36, .005); flag.add(pin);
  flag.position.set(X(bx + bw / 2), Y(428), Z + .05); group.add(flag); drawFlag();
  const wave = (u, t) => .62 * Math.sin(u * 13 + t) + .38 * Math.sin(u * 27 + 1.3 - t * .7);
  const bump = u => { const d = Math.abs(u - c0) / half; return d < 1 ? smooth(1 - d) : 0; };
  return {
    group, redraw: drawFlag,
    print(g) {
      text(g, P.title, 44, 424, `600 25px ${FB}`);
      P.lanes.forEach((l, j) => { text(g, l, 44, ys[j] + 8, `600 23px ${FB}`); g.fillStyle = '#e4e1db'; g.fillRect(x0, ys[j], x1 - x0, 2); });
      text(g, P.note, 44, 678, `400 20px ${FB}`, MUTE);
    },
    update(p, now, live) {
      const d = smooth(clamp(p / .7)), k = smooth(clamp((p - .55) / .25)), t = live ? now * .9 : 0, half2 = SX(3.2);
      lines.forEach((m, j) => {
        const pos = m.geometry.attributes.position, cl = m.geometry.attributes.color, odd = j === P.odd;
        let prev = 0;
        for (let i = 0; i < M; i++) {
          const u = i / (M - 1), b = bump(u);
          // the three read the same thing, each with its own hand; at the moment in question, one goes the other way
          let v = wave(u + j * .012, t) * (1 - .12 * j) * (1 - b) + b * (odd ? -1.15 : .95);
          const y = Y(ys[j]) + v * SY(A), x = X(x0 + u * (x1 - x0)), th = half2 * Math.min(2.2, Math.hypot(1, (y - (i ? prev : y)) / SX((x1 - x0) / (M - 1)))); prev = y;
          pos.setXYZ(2 * i, x, y + th, Z + .006); pos.setXYZ(2 * i + 1, x, y - th, Z + .006);
          tmp.copy(col); if (odd) tmp.lerp(warn, Math.min(1, b * 2.4) * k); cl.setXYZ(2 * i, tmp.r, tmp.g, tmp.b); cl.setXYZ(2 * i + 1, tmp.r, tmp.g, tmp.b);
        }
        pos.needsUpdate = cl.needsUpdate = true; m.geometry.setDrawRange(0, Math.max(0, Math.floor(d * (M - 1))) * 6);
      });
      band.material.opacity = .13 * k;
      const f = clamp((p - .68) / .24), s = f > 0 ? backOut(f, 1.6) : 0; flag.visible = s > .01; flag.scale.setScalar(Math.max(.001, s));
      flag.rotation.z = -.05 + (1 - f) * .35; flag.position.z = Z + .02 + (1 - f) * .25;
    },
  };
}

/* ---------- AutoPilot: how far the release has got ---------- */
function dial(sys, P, U) {
  const group = new THREE.Group(), cx = 320, cy = 660, R = 136, n = 41, stops = P.stops.length - 1;
  const off = new THREE.Color(0xa8a59d), on = ink(sys.color);
  const ticks = new THREE.InstancedMesh(new THREE.BoxGeometry(SX(5.5), SX(26), .014), flex(new THREE.MeshStandardMaterial({ roughness: .5 }), U), n); ticks.frustumCulled = false;
  const metal = new THREE.MeshPhysicalMaterial({ color: 0x2a2c31, roughness: .35, metalness: .3, clearcoat: .6 });
  const needle = new THREE.Group(); needle.position.set(X(cx), Y(cy), Z + .03);
  const hand = new THREE.Mesh(new THREE.ConeGeometry(SX(7), SX(106), 4).translate(0, SX(53), 0), metal); hand.scale.z = .45;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(SX(15), SX(17), .05, 32).rotateX(Math.PI / 2), metal);
  const cap = new THREE.Mesh(new THREE.SphereGeometry(SX(7), 20, 14), new THREE.MeshPhysicalMaterial({ color: sys.color, roughness: .25, clearcoat: 1 })); cap.position.z = .03;
  needle.add(hand, hub, cap); group.add(ticks, needle);
  const a = k => Math.PI * (1 - k), tag = (g, k, label, hot) => {
    const t = a(k), r = R + 30, x = cx + Math.cos(t) * r, y = cy - Math.sin(t) * r + (k === .5 ? 4 : 8);
    text(g, label, x, y, `${hot ? 700 : 500} 22px ${FB}`, hot ? hexStr(0xc2410c) : MUTE, k < .45 ? 'right' : k > .55 ? 'left' : 'center');
  };
  const names = livePrint(U, 44, 470, IMG.w, 214, (g, v) => { g.save(); g.translate(-44, -470); P.stops.forEach((s, j) => tag(g, j / stops, s, j === v)); g.restore(); });
  group.add(names.mesh);
  let lastP = -1;
  return {
    group, redraw: names.redraw,
    print(g) { text(g, P.title, 44, 424, `600 27px ${FB}`); text(g, P.note, 44, 455, `400 20px ${FB}`, MUTE); },
    update(p) {
      if (Math.abs(p - lastP) < 1e-4) return; lastP = p;
      // stop by stop: it waits at each one, then swings on and settles
      const s = Math.min(stops - 1e-6, p * stops), j = Math.floor(s), f = s - j, k = (j + (p >= 1 ? 1 : smooth(clamp((f - .25) / .65)))) / stops;
      needle.rotation.z = a(k) - Math.PI / 2;
      for (let i = 0; i < n; i++) {
        const u = i / (n - 1), t = a(u), major = i % ((n - 1) / stops) === 0, hot = u <= k + .004;
        obj.position.set(X(cx) + Math.cos(t) * SX(R), Y(cy) + Math.sin(t) * SX(R), Z + .008); obj.rotation.set(0, 0, t - Math.PI / 2); obj.scale.set(major ? 1.5 : 1, major ? 1.25 : .8, 1); obj.updateMatrix();
        ticks.setMatrixAt(i, obj.matrix); ticks.setColorAt(i, hot ? on : off);
      }
      obj.scale.setScalar(1); ticks.instanceMatrix.needsUpdate = true; ticks.instanceColor.needsUpdate = true;
      names.set(Math.round(k * stops));
    },
  };
}

const KINDS = { grid, channels, dial };
export function buildProof(sys, U) {
  const P = sys.card && sys.card.proof, make = P && KINDS[P.kind];
  return make ? make(sys, P, U) : { group: new THREE.Group(), print() {}, redraw() {}, update() {} };
}
