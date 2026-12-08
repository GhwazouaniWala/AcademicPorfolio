// The things that float behind the page (gl/world.js): what an AI engineer works with, as small studio objects.
//   net        a neural network, signals running through it       chip       an AI chip
//   gpu        a graphics card, fans turning                      attention  a sentence, one word looking back at the others
//   vectors    embeddings in a cube, a query finding neighbours   descent    a ball rolling down the loss
//   conv       feature maps, each layer smaller than the last     robot      an agent
//   confusion  a confusion matrix                                 drift      live data sliding away from the training data
//   loop       the MLOps loop                                     code       </>
//   tree       a decision tree                                    mic        speech
//   scatter    two classes and the plane between them             tensor     a block of numbers
//   boxes      containers
// Each object is one mesh per material (its still parts are merged and shared by every copy) plus a few moving parts.
import * as THREE from 'three';
import { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { M, puck, COLORS, ORANGE } from './materials.js';

const PI = Math.PI, V = (x, y, z = 0) => new THREE.Vector3(x, y, z);
const sphere = r => new THREE.SphereGeometry(r, 22, 14), ball = r => new THREE.SphereGeometry(r, 14, 10);
const capsule = (r, l) => new THREE.CapsuleGeometry(r, l, 6, 14);
const torus = (r, t, arc = 2 * PI) => new THREE.TorusGeometry(r, t, 10, 44, arc);
// small parts: two steps of rounding are plenty at this size, and the tiniest get none
const RB = (w, h, d, r = .04) => Math.min(w, h, d) < .06 ? new THREE.BoxGeometry(w, h, d) : new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001));
const UP = V(0, 1, 0);

// the materials a part can ask for
const MAT = {
  alu: () => M.aluminium(), white: () => M.ceramic(0xd8d6cf), ink: () => M.softTouch(COLORS.graphite), dark: () => M.screen(), gold: () => M.brass(),
  acc: a => M.ceramic(a), soft: a => M.softTouch(a), led: a => M.led(a, .75), hot: () => M.led(ORANGE, .8), eye: () => M.led(0x7fdcff, 1.2),
  glass: () => M.glass(), frost: () => M.frosted(), slate: () => M.ceramic(COLORS.slate), bowl: a => bowlMat(a),
};
const bowls = {};
const bowlMat = a => bowls[a] || (bowls[a] = new THREE.MeshStandardMaterial({ color: a, vertexColors: true, roughness: .45, metalness: .05, side: THREE.DoubleSide, flatShading: false }));

// words or marks printed on an object
function print(w, h, pw, draw) {
  const c = document.createElement('canvas'); c.width = pw; c.height = Math.round(pw * h / w); const g = c.getContext('2d');
  g.textAlign = 'center'; g.textBaseline = 'middle'; draw(g, c.width, c.height);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4;
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }));
}

/* ---------- the kit: still parts go in with put(slot, …) ---------- */
function collect(make) {
  const slots = {};
  const put = (slot, geo, pos = [0, 0, 0], rot = [0, 0, 0], scale = [1, 1, 1]) => {
    let g = geo.index ? geo.toNonIndexed() : geo.clone();
    Object.keys(g.attributes).forEach(k => { if (k !== 'position' && k !== 'normal' && k !== 'uv' && !(slot === 'bowl' && k === 'color')) g.deleteAttribute(k); });
    g.applyMatrix4(new THREE.Matrix4().compose(V(...pos), new THREE.Quaternion().setFromEuler(new THREE.Euler(...rot)), V(...scale)));
    (slots[slot] ??= []).push(g);
  };
  const rod = (slot, a, b, r) => {
    const A = V(...a), B = V(...b), d = B.clone().sub(A), len = d.length(), e = new THREE.Euler().setFromQuaternion(new THREE.Quaternion().setFromUnitVectors(UP, d.normalize()));
    put(slot, new THREE.CylinderGeometry(r, r, len, 8, 1), A.add(B).multiplyScalar(.5).toArray(), [e.x, e.y, e.z]);
  };
  make({ put, rod });
  return Object.fromEntries(Object.entries(slots).map(([k, list]) => [k, mergeGeometries(list)]));
}
const KIT = {}; const CACHE = {};

/** live(g, accent, own) adds moving parts; own(slot, geo) makes one; it returns tick(dt, t) */
export function buildDomain(kind, accent) {
  const k = KIT[kind], geos = CACHE[kind] ||= collect(k.make), g = new THREE.Group();
  Object.entries(geos).forEach(([slot, geo]) => g.add(new THREE.Mesh(geo, MAT[slot](accent))));
  const own = (slot, geo, parent = g) => { const m = new THREE.Mesh(geo, MAT[slot](accent)); parent.add(m); return m; };
  const tick = k.live ? k.live(g, accent, own) : null;
  return { obj: g, tick, spin: !!k.spin };
}

/* ---------- a neural network ---------- */
const LAYERS = [3, 4, 4, 2].map((n, i) => Array.from({ length: n }, (_, j) => [(i - 1.5) * .46, (j - (n - 1) / 2) * .34, 0]));
const EDGES = LAYERS.slice(0, -1).flatMap((l, i) => l.flatMap(a => LAYERS[i + 1].map(b => [a, b])));
KIT.net = {
  make({ put, rod }) {
    EDGES.forEach(([a, b]) => rod('alu', a, b, .009));
    LAYERS.forEach((l, i) => l.forEach(p => put(i === 0 ? 'white' : i === 3 ? 'hot' : 'acc', sphere(i === 3 ? .115 : .1), p)));
  },
  live(g, a, own) { // signals run from one side to the other
    const geo = ball(.042), ps = Array.from({ length: 4 }, () => ({ m: own('hot', geo), at: 0, path: null }));
    const route = () => LAYERS.map(l => l[Math.floor(Math.random() * l.length)]);
    ps.forEach((p, i) => { p.path = route(); p.at = -i * .75; });
    return dt => ps.forEach(p => {
      p.at += dt * 1.1; if (p.at >= 3) { p.at = 0; p.path = route(); }
      p.m.visible = p.at >= 0; if (p.at < 0) return;
      const s = Math.floor(p.at), f = p.at - s, A = p.path[s], B = p.path[s + 1]; p.m.position.set(A[0] + (B[0] - A[0]) * f, A[1] + (B[1] - A[1]) * f, 0);
    });
  },
};

/* ---------- an AI chip ---------- */
KIT.chip = {
  make({ put }) {
    put('ink', RB(1.06, 1.06, .13, .06));
    put('alu', RB(.62, .62, .08, .04), [0, 0, .07]);
    for (let s = 0; s < 4; s++) for (let i = 0; i < 8; i++) { const a = s * PI / 2, u = (i - 3.5) * .118, x = .59; put('gold', RB(.16, .055, .05, .02), [Math.cos(a) * x - Math.sin(a) * u, Math.sin(a) * x + Math.cos(a) * u, -.01], [0, 0, a]); }
    [[-.42, .42], [.42, .42], [-.42, -.42], [.42, -.42]].forEach(([x, y]) => put('led', RB(.09, .018, .02, .006), [x, y, .07]));
    [-.18, 0, .18].forEach(u => { [[-.42, u], [.42, u]].forEach(([x, y]) => put('led', RB(.16, .02, .02, .008), [x, y, .07])); });
  },
  live(g) {
    const p = print(.56, .56, 256, (c, w, h) => { c.fillStyle = '#2a2c31'; c.font = '700 128px "Inter Tight", Inter, sans-serif'; c.fillText('AI', w / 2, h / 2 + 6); c.strokeStyle = '#2a2c31'; c.lineWidth = 6; c.beginPath(); c.roundRect(16, 16, w - 32, h - 32, 22); c.stroke(); });
    p.position.z = .115; g.add(p); return null;
  },
};

/* ---------- a graphics card ---------- */
const blades = () => { const list = []; for (let i = 0; i < 9; i++) { const b = new THREE.BoxGeometry(.2, .062, .012).toNonIndexed(); b.applyMatrix4(new THREE.Matrix4().makeRotationX(.6)); b.translate(.12, 0, 0); b.applyMatrix4(new THREE.Matrix4().makeRotationZ(i * 2 * PI / 9)); list.push(b); } return mergeGeometries(list); };
let fanGeo = null;
KIT.gpu = {
  make({ put }) {
    put('ink', RB(1.56, .68, .2, .07)); put('soft', RB(1.5, .07, .215, .03), [0, .27, 0]);
    put('alu', RB(.05, .84, .3, .02), [-.81, -.03, 0]);
    put('gold', RB(.62, .1, .05, .02), [-.1, -.38, -.05]);
    [-.38, .38].forEach(x => { put('dark', puck(.27, .04, .015), [x, -.04, .09], [PI / 2, 0, 0]); put('alu', torus(.27, .02), [x, -.04, .115]); put('alu', puck(.075, .05, .02), [x, -.04, .14], [PI / 2, 0, 0]); });
    put('led', RB(.34, .025, .02, .008), [.5, .27, .115]);
  },
  live(g, a, own) {
    fanGeo ||= blades();
    const f = [-.38, .38].map(x => { const m = own('slate', fanGeo); m.position.set(x, -.04, .125); return m; });
    return dt => f.forEach((m, i) => { m.rotation.z += dt * (i ? -4.5 : 4.5); });
  },
};

/* ---------- attention: the last word looks back at the others ---------- */
const WORDS = [['Every', .34], ['answer', .42], ['has', .26], ['a', .18], ['source', .42]];
let wx = -(WORDS.reduce((s, w) => s + w[1], 0) + .05 * 4) / 2;
const TOK = WORDS.map(([t, w]) => { const x = wx + w / 2; wx += w + .05; return { t, w, x }; });
KIT.attention = {
  make({ put }) {
    TOK.forEach((k, i) => put(i === 4 ? 'soft' : 'white', RB(k.w, .25, .1, .05), [k.x, -.2, 0]));
    const from = TOK[4].x; [[0, .011], [1, .034], [2, .012], [3, .009]].forEach(([i, r]) => { const R = (from - TOK[i].x) / 2; put('led', torus(1, r / R, PI), [from - R, -.07, 0], [0, 0, 0], [R, Math.min(R, .62), R]); });
  },
  live(g) {
    const W = 1.84, p = print(W, .25, 1024, (c, w, h) => { c.font = '600 58px Inter, sans-serif'; TOK.forEach((k, i) => { c.fillStyle = i === 4 ? '#fff' : '#2a2c31'; c.fillText(k.t, (k.x / W + .5) * w, h / 2 + 2); }); });
    p.position.set(0, -.2, .053); g.add(p); return null;
  },
};

/* ---------- embeddings: a query finds its nearest neighbours ---------- */
let vs = 5; const vr = () => (vs = vs * 16807 % 2147483647) / 2147483647, around = (c, r) => c.map(v => v + (vr() - .5) * r);
const Q = [.2, .16, .12], CLOUD = [['white', [-.28, -.2, -.1]], ['slate', [-.1, .3, -.24]]].flatMap(([s, c]) => Array.from({ length: 9 }, () => [s, around(c, .42)])).concat(Array.from({ length: 9 }, () => ['acc', around(Q, .5)]));
KIT.vectors = {
  spin: true,
  make({ put, rod }) {
    const e = .55; [-e, e].forEach(a => [-e, e].forEach(b => { rod('alu', [-e, a, b], [e, a, b], .011); rod('alu', [a, -e, b], [a, e, b], .011); rod('alu', [a, b, -e], [a, b, e], .011); }));
    CLOUD.forEach(([s, p]) => put(s, ball(.052), p));
    CLOUD.filter(([s]) => s === 'acc').map(([, p]) => [p, V(...p).distanceTo(V(...Q))]).sort((a, b) => a[1] - b[1]).slice(0, 4).forEach(([p]) => rod('hot', Q, p, .013));
    put('hot', sphere(.09), Q);
  },
};

/* ---------- gradient descent: a bowl with its contour lines ---------- */
const loss = r => .95 * r * r - .34;
KIT.descent = {
  make({ put }) {
    const g = new THREE.RingGeometry(.001, .8, 40, 9), p = g.attributes.position, c = new THREE.Color();
    for (let i = 0; i < p.count; i++) p.setZ(i, loss(Math.hypot(p.getX(i), p.getY(i))));
    const n = g.toNonIndexed(), q = n.attributes.position, col = [];
    for (let i = 0; i < q.count; i++) { c.setScalar(1.15 - Math.hypot(q.getX(i), q.getY(i)) * .8); col.push(c.r, c.g, c.b); }
    n.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); n.computeVertexNormals();
    const tilt = -PI / 2 + .5, put2 = (slot, geo, z) => put(slot, geo.translate(0, 0, z), [0, 0, 0], [tilt, 0, 0]);
    put2('bowl', n, 0);
    [.2, .36, .52, .66].forEach(r => put2('white', torus(r, .009), loss(r) + .012)); put2('white', torus(.8, .022), loss(.8));
  },
  live(g, a, own) { // the ball spirals down to the lowest point, then starts again
    const w = new THREE.Group(); w.rotation.x = -PI / 2 + .5; g.add(w); const m = own('hot', sphere(.1), w);
    return (dt, t) => { const u = (t * .2) % 1.25, f = Math.min(1, u), r = .74 * (1 - f) ** 1.6, th = f * 6.5 - 1; m.position.set(Math.cos(th) * r, Math.sin(th) * r, loss(r) + .1); m.scale.setScalar(Math.min(1, u * 12)); };
  },
};

/* ---------- feature maps ---------- */
KIT.conv = {
  make({ put }) {
    const slab = (x, n, size, gap, s) => { for (let i = 0; i < n; i++) put(s, RB(.045, size, size, .015), [x + i * gap, 0, 0]); };
    slab(-.74, 1, 1.05, 0, 'white'); slab(-.4, 3, .78, .1, 'acc'); slab(.08, 4, .5, .085, 'white'); slab(.53, 4, .26, .07, 'acc');
    for (let i = 0; i < 4; i++) put('hot', ball(.07), [.95, (i - 1.5) * .18, 0]);
    // the picture going in: a patch of lit cells
    [[0, 0], [1, 0], [0, 1], [-1, 1], [1, -1], [-2, -1]].forEach(([i, j]) => put('led', RB(.02, .13, .13, .008), [-.772, i * .16, j * .16]));
  },
};

/* ---------- an agent ---------- */
KIT.robot = {
  make({ put }) {
    put('white', RB(.92, .7, .62, .2), [0, .18, 0]); put('dark', RB(.72, .44, .08, .035), [0, .18, .3]);
    [-.5, .5].forEach(x => put('soft', puck(.14, .1, .03), [x, .18, 0], [0, 0, PI / 2]));
    put('alu', capsule(.025, .14), [0, .62, 0]); put('hot', ball(.07), [0, .75, 0]);
    put('alu', capsule(.09, .06), [0, -.24, 0]); put('soft', RB(.66, .36, .44, .16), [0, -.46, 0]); put('led', RB(.16, .05, .03, .012), [0, -.42, .215]);
  },
  live(g, a, own) {
    const e = [-.16, .16].map(x => { const m = own('eye', capsule(.05, .09)); m.position.set(x, .19, .345); return m; });
    return (dt, t) => { const b = (t * .8) % 3.4, s = b < .16 ? Math.abs(b - .08) / .08 * .9 + .1 : 1; e.forEach(m => { m.scale.y = s; }); g.rotation.z = Math.sin(t * .9) * .06; };
  },
};

/* ---------- a confusion matrix ---------- */
KIT.confusion = {
  make({ put }) {
    put('alu', RB(1.2, 1.2, .07, .06));
    for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const on = i === j, near = Math.abs(i - j) === 1 && (i + j) % 3 === 0, h = on ? .16 : near ? .1 : .06; put(on ? 'acc' : near ? 'led' : 'white', RB(.24, .24, h, .04), [(j - 1.5) * .275, (1.5 - i) * .275, .03 + h / 2]); }
  },
};

/* ---------- drift: the live data leaves the training data ---------- */
const bell = () => { const s = new THREE.Shape(); s.moveTo(-.62, 0); for (let i = 0; i <= 40; i++) { const x = -.62 + i * .031; s.lineTo(x, Math.exp(-(x * x) / .085) * .8); } s.lineTo(.62, 0); return new THREE.ExtrudeGeometry(s, { depth: .07, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 2, curveSegments: 4 }); };
let bellGeo = null;
KIT.drift = {
  make({ put, rod }) { rod('alu', [-.95, -.4, 0], [.95, -.4, 0], .02); put('white', bell(), [-.22, -.38, -.1]); for (let i = -4; i <= 4; i++) rod('alu', [i * .2, -.46, 0], [i * .2, -.4, 0], .01); },
  live(g, a, own) { bellGeo ||= bell(); const m = own('soft', bellGeo); m.position.set(0, -.38, .03); return (dt, t) => { m.position.x = .02 + .3 * (.5 - .5 * Math.cos(t * .6)); }; },
};

/* ---------- the MLOps loop ---------- */
class Eight extends THREE.Curve { constructor(a = 0, b = 1) { super(); this.a = a; this.b = b; } getPoint(u, o = V(0, 0)) { const t = (this.a + (this.b - this.a) * u) * 2 * PI, s = Math.sin(t), c = Math.cos(t), k = .86 / (1 + s * s); return o.set(c * k, s * c * k * 1.25, Math.sin(t) * .07); } }
KIT.loop = {
  make({ put }) { put('acc', new THREE.TubeGeometry(new Eight(.25, .75), 60, .085, 12)); put('white', new THREE.TubeGeometry(new Eight(.75, 1.25), 60, .085, 12)); },
  live(g, a, own) { const path = new Eight(), m = own('hot', sphere(.125)); return (dt, t) => path.getPoint((t * .16) % 1, m.position); },
};

/* ---------- </> ---------- */
KIT.code = { make({ put }) {
  const bar = (slot, x, y, len, a) => put(slot, capsule(.085, len), [x, y, 0], [0, 0, a]);
  bar('white', -.6, .17, .36, -.96); bar('white', -.6, -.17, .36, .96); bar('acc', 0, 0, .78, -.32); bar('white', .6, .17, .36, .96); bar('white', .6, -.17, .36, -.96);
} };

/* ---------- a decision tree ---------- */
KIT.tree = { make({ put, rod }) {
  const L = [[[0, .55]], [[-.42, .05], [.42, .05]], [[-.64, -.48], [-.22, -.48], [.22, -.48], [.64, -.48]]];
  L[0].forEach(p => L[1].forEach(q => rod('alu', [...p, 0], [...q, 0], .022))); L[1].forEach((p, i) => [0, 1].forEach(j => rod('alu', [...p, 0], [...L[2][i * 2 + j], 0], .022)));
  put('soft', RB(.44, .26, .14, .07), [...L[0][0], 0]); L[1].forEach(p => put('white', RB(.34, .24, .14, .07), [...p, 0])); L[2].forEach((p, i) => put(i === 2 ? 'hot' : i % 2 ? 'acc' : 'white', sphere(.135), [...p, 0]));
} };

/* ---------- speech ---------- */
KIT.mic = {
  make({ put }) {
    put('alu', capsule(.21, .26), [0, .24, 0]); for (let i = 0; i < 5; i++) put('ink', torus(.213, .012), [0, .1 + i * .075, 0], [PI / 2, 0, 0]);
    put('soft', capsule(.215, .1), [0, -.02, 0]); put('ink', torus(.34, .03, PI), [0, .06, 0], [0, 0, PI]); put('ink', capsule(.03, .22), [0, -.42, 0]); put('ink', puck(.26, .06, .025), [0, -.58, 0]);
  },
  live(g, a, own) {
    const w = [.46, .64, .82].flatMap(r => [0, PI].map(z => { const m = own('led', torus(r, .018, .9)); m.position.y = .2; m.rotation.z = z - .45; return m; }));
    return (dt, t) => w.forEach((m, i) => m.scale.setScalar(.96 + .07 * Math.sin(t * 3 - Math.floor(i / 2) * 1.1)));
  },
};

/* ---------- two classes, and the plane between them ---------- */
KIT.scatter = { make({ put, rod }) {
  const o = [-.6, -.5, -.5]; rod('alu', o, [.7, -.5, -.5], .02); rod('alu', o, [-.6, .65, -.5], .02); rod('alu', o, [-.6, -.5, .6], .02);
  let s = 21; const r = () => (s = s * 16807 % 2147483647) / 2147483647 - .5;
  for (let i = 0; i < 13; i++) { put('acc', ball(.06), [-.25 + r() * .5, .25 + r() * .6, r() * .8]); put('white', ball(.06), [.32 + r() * .55, -.22 + r() * .5, r() * .8]); }
  put('frost', RB(.03, 1.25, 1, .012), [.03, .02, 0], [0, 0, -.72]);
} };

/* ---------- a tensor: its layers breathe apart ---------- */
let sheetGeo = null;
const sheet = () => { const l = []; for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) { const b = RB(.2, .2, .2, .045); b.translate((i - 1.5) * .235, (j - 1.5) * .235, 0); l.push(b); } return mergeGeometries(l); };
KIT.tensor = {
  spin: true, make() {},
  live(g, a, own) { sheetGeo ||= sheet(); const l = ['white', 'acc', 'white'].map((s, i) => own(s, sheetGeo)); return (dt, t) => { const k = .26 + .16 * (.5 - .5 * Math.cos(t * .8)); l.forEach((m, i) => { m.position.z = (i - 1) * k; }); }; },
};

/* ---------- containers ---------- */
KIT.boxes = { make({ put }) {
  const one = (slot, x, y) => { put(slot, RB(.56, .34, .34, .03), [x, y, 0]); for (let i = -3; i <= 3; i++) put('ink', RB(.018, .26, .02, .006), [x + i * .07, y, .172]); };
  one('acc', -.6, -.3); one('white', 0, -.3); one('acc', .6, -.3); one('white', -.3, .06); one('acc', .3, .06); one('white', 0, .42);
} };

export const DOMAIN = Object.keys(KIT);
