// One modelled 3D object per published model, drawn inside its Hugging Face card preview (each its own view on the stage).
//   tts  silma-tts-derja        a fabric smart speaker: the top glows with the voice and sound waves leave it
//   ser  emotions_speech        a studio condenser microphone on a shock mount: waves arrive at the grille, a 7-light meter
//                               (one light per emotion class) lights one class after another
//   ocr  trocr-tunisian-arabic  a flatbed scanner, lid open, scanning a handwritten page; an extracted-fields card fills in
// The animations illustrate what each model does; they are not recorded outputs. The camera cranes in when the
// card first appears, then orbits and rises gently as the card scrolls through the window.
import * as THREE from 'three';
import { stage } from '../stage.js';
import { M, RB, puck, ORANGE, COLORS, studioLights, contactShadow, glowSprite, grille, castShadows, shadowCatcher } from '../materials.js';
import { spring, backOut } from '../../motion/spring.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z);
const clamp = (v, a = 0, b = 1) => Math.max(a, Math.min(b, v));
const smooth = t => t * t * (3 - 2 * t);
const P = o => new THREE.MeshPhysicalMaterial(o);

/* ---------- shared procedural textures ---------- */
const tex = {};
function canvasTex(key, w, h, draw, { repeat = [1, 1], color = true } = {}) {
  if (tex[key]) return tex[key];
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...repeat); t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return (tex[key] = t);
}
// speaker fabric: a fine knit, light threads over darker gaps
const knit = () => canvasTex('knit', 128, 128, (g, w, h) => {
  g.fillStyle = '#b9b7b1'; g.fillRect(0, 0, w, h);
  for (let y = 0; y < h; y += 4) for (let x = (y / 4 % 2) * 2; x < w; x += 4) { g.fillStyle = `rgba(250,249,245,${.78 + Math.random() * .2})`; g.beginPath(); g.ellipse(x + 1.5, y + 1.5, 1.6, 1.25, .5, 0, 7); g.fill(); }
}, { repeat: [14, 7] });
// an illustrative handwritten form: two field boxes, then lines of cursive written right to left, with dots
const handwriting = () => canvasTex('hand', 512, 680, (g, w, h) => {
  let s = 11; const r = () => (s = s * 16807 % 2147483647) / 2147483647;
  g.fillStyle = '#fbfaf6'; g.fillRect(0, 0, w, h);
  g.strokeStyle = '#c9ccd2'; g.lineWidth = 2; [[300, 60, 170, 46], [60, 60, 200, 46]].forEach(([x, y, bw, bh]) => { g.beginPath(); g.roundRect(x, y, bw, bh, 6); g.stroke(); });
  g.strokeStyle = 'rgba(80,110,160,.18)'; g.lineWidth = 1.5; for (let y = 170; y < h - 40; y += 64) { g.beginPath(); g.moveTo(40, y + 22); g.lineTo(w - 40, y + 22); g.stroke(); }
  g.strokeStyle = '#1d2b5a'; g.fillStyle = '#1d2b5a'; g.lineCap = 'round'; g.lineJoin = 'round';
  const line = (x0, y0, len) => { // one line of cursive, right to left
    let x = x0; g.lineWidth = 3.2; g.beginPath(); g.moveTo(x, y0);
    while (x > x0 - len) { const step = 14 + r() * 22, up = r() < .3 ? -18 - r() * 12 : -4 - r() * 8; g.bezierCurveTo(x - step * .3, y0 + up, x - step * .7, y0 + 6, x - step, y0 + (r() < .2 ? 8 : 0)); x -= step;
      if (r() < .18) { g.stroke(); x -= 10; g.beginPath(); g.moveTo(x, y0); } }
    g.stroke();
    for (let k = 0; k < len / 40; k++) { g.beginPath(); g.arc(x0 - r() * len, y0 + (r() < .5 ? -24 : 14), 2.6, 0, 7); g.fill(); }
  };
  line(452, 90, 120); line(240, 90, 150);
  for (let y = 186, i = 0; y < h - 50; y += 64, i++) line(w - 50 - (i % 3) * 18, y, 300 + r() * 110);
}, {});

/* ---------- rounded lathe shapes ---------- */
function roundedCyl(r, h, f, seg = 96) {
  const pts = [new THREE.Vector2(0, 0)];
  for (let i = 0; i <= 10; i++) { const a = -Math.PI / 2 + i / 10 * Math.PI / 2; pts.push(new THREE.Vector2(r - f + Math.cos(a) * f, f + Math.sin(a) * f)); }
  for (let i = 0; i <= 10; i++) { const a = i / 10 * Math.PI / 2; pts.push(new THREE.Vector2(r - f + Math.cos(a) * f, h - f + Math.sin(a) * f)); }
  pts.push(new THREE.Vector2(0, h));
  return new THREE.LatheGeometry(pts, seg);
}
const ringOf = (r, tube, mat) => new THREE.Mesh(new THREE.TorusGeometry(r, tube, 10, 160), mat);

/* ---------- silma-tts-derja: smart speaker ---------- */
function buildSpeaker(rig, { levels }) {
  const R = .72, H = 1.28, own = [];
  const fab = knit();
  const body = new THREE.Mesh(roundedCyl(R, H, .3), P({ color: 0xf2f0eb, map: fab, bumpMap: fab, bumpScale: 1.2, roughness: .95, sheen: .9, sheenRoughness: .55, sheenColor: 0xffffff }));
  rig.add(body);
  const foot = new THREE.Mesh(new THREE.CylinderGeometry(.5, .52, .05, 64), M.rubber()); foot.position.y = -.01; rig.add(foot);
  // the top: dark glass with a glowing voice ring and a soft orb that swells with the voice
  const top = new THREE.Mesh(new THREE.CircleGeometry(.38, 64), M.screen()); top.rotation.x = -Math.PI / 2; top.position.y = H + .004; rig.add(top);
  const ringMat = new THREE.MeshStandardMaterial({ color: ORANGE, emissive: ORANGE, emissiveIntensity: 2 }); own.push(ringMat);
  const ring = ringOf(.27, .018, ringMat); ring.rotation.x = Math.PI / 2; ring.position.y = H + .012; rig.add(ring);
  const orbA = glowSprite(ORANGE, .5), orbB = glowSprite(0xffb066, .36); orbA.position.y = orbB.position.y = H + .06; orbB.position.x = .06; rig.add(orbA, orbB);
  // sound waves leaving the speaker
  const waves = [0, 1, 2].map(() => { const m = new THREE.MeshBasicMaterial({ color: ORANGE, transparent: true, opacity: 0, depthWrite: false }); own.push(m); const w = ringOf(1, .006, m); w.rotation.x = Math.PI / 2; w.position.y = H * .55; rig.add(w); return w; });
  return {
    w: 3.3, h: 1.6, cy: .66, elev: .36,
    tick(dt, t) {
      const L = levels(t, 8), lv = L.reduce((a, b) => a + b, 0) / L.length;
      ringMat.emissiveIntensity = 1.2 + lv * 4;
      orbA.scale.setScalar(.42 + lv * .9); orbB.scale.setScalar(.3 + lv * .7); orbB.position.x = Math.sin(t * 1.7) * .08;
      waves.forEach((w, i) => { const ph = ((t * .45 + i / 3) % 1); w.scale.setScalar(R + .05 + ph * .95); w.material.opacity = (1 - ph) * (.18 + lv * .7); });
    },
    dispose() { own.forEach(m => m.dispose()); },
  };
}

/* ---------- emotions_speech: condenser microphone ---------- */
function buildMic(rig) {
  const own = [];
  const satin = P({ color: 0x1d1e22, metalness: .6, roughness: .42, clearcoat: .6, clearcoatRoughness: .25 }); own.push(satin);
  const mesh = grille(); const gr = mesh.clone(); gr.repeat.set(10, 6); gr.needsUpdate = true;
  const grilleMat = P({ color: 0xd9dbe0, metalness: 1, roughness: .32, bumpMap: gr, bumpScale: 1.5, roughnessMap: gr }); own.push(grilleMat);
  // stand: weighted base, pole, U-shaped yoke
  const base = new THREE.Mesh(puck(.6, .09, .035), satin); base.position.y = .045; rig.add(base);
  const pole = new THREE.Mesh(new THREE.CylinderGeometry(.035, .035, .62, 24), M.aluminium()); pole.position.y = .4; rig.add(pole);
  const yoke = new THREE.Mesh(new THREE.TorusGeometry(.44, .028, 14, 64, Math.PI), M.aluminium()); yoke.rotation.z = Math.PI; yoke.position.y = 1.15; rig.add(yoke);
  // body, brass band, grille capsule
  const body = new THREE.Mesh(new THREE.CylinderGeometry(.24, .21, .82, 64), satin); body.position.y = 1.15; rig.add(body);
  const band = ringOf(.245, .022, M.brass()); band.rotation.x = Math.PI / 2; band.position.y = 1.565; rig.add(band);
  const head = new THREE.Mesh(new THREE.CapsuleGeometry(.3, .46, 16, 64), grilleMat); head.position.y = 1.565 + .52; rig.add(head);
  const rim = ringOf(.302, .014, M.aluminium()); rim.rotation.x = Math.PI / 2; rim.position.y = head.position.y; rig.add(rim);
  // shock mount: a ring around the body held by crossed elastic bands
  const mount = ringOf(.44, .026, M.aluminium()); mount.rotation.x = Math.PI / 2; mount.position.y = 1.15; rig.add(mount);
  const up = V(0, 1, 0), bandGeo = new THREE.CapsuleGeometry(.008, 1, 4, 8);
  [0, 1, 2, 3].forEach(k => { const a = k / 4 * Math.PI * 2 + Math.PI / 4, A = V(Math.cos(a) * .44, 1.36, Math.sin(a) * .44), B = V(Math.cos(a + 1.2) * .24, .96, Math.sin(a + 1.2) * .24);
    const m = new THREE.Mesh(bandGeo, M.rubber()), d = B.clone().sub(A); m.position.copy(A).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(up, d.clone().normalize()); m.scale.y = d.length(); rig.add(m); });
  // the 7-class meter on the base: one light per emotion class
  const cols = [0x3b6fd6, 0x23a88e, 0xe2a21b, 0xd4475f, 0x2f9fc4, 0x8a8f98, 0xff5a1f];
  const pills = cols.map((c, k) => { const a = (k - 3) * .2, m = P({ color: c, emissive: c, emissiveIntensity: .1, roughness: .35, clearcoat: 1 }); own.push(m);
    const p = new THREE.Mesh(RB(.09, .04, .16, .02, 3), m); p.position.set(Math.sin(a) * .5, .1, Math.cos(a) * .5); p.rotation.y = a; rig.add(p); return m; });
  // sound arriving at the grille
  const waves = [0, 1, 2].map(() => { const m = new THREE.MeshBasicMaterial({ color: 0x2f7fb8, transparent: true, opacity: 0, depthWrite: false }); own.push(m); const w = ringOf(1, .007, m); w.position.y = head.position.y; rig.add(w); return w; });
  return {
    w: 2.3, h: 2.75, cy: 1.3, elev: .16,
    tick(dt, t) {
      const pick = Math.floor(t * .8) % 7; // one class after another: an illustration, not a prediction
      pills.forEach((m, k) => { m.emissiveIntensity += ((k === pick ? 2.6 : .08) - m.emissiveIntensity) * (dt ? Math.min(1, dt * 8) : 1); });
      waves.forEach((w, i) => { const ph = ((t * .5 + i / 3) % 1); w.scale.setScalar(1.15 - ph * .78); w.material.opacity = smooth(ph) * (1 - ph) * 1.6 * .5; });
    },
    dispose() { own.forEach(m => m.dispose()); gr.dispose(); bandGeo.dispose(); },
  };
}

/* ---------- trocr-tunisian-arabic: flatbed scanner ---------- */
function buildScanner(rig) {
  const W = 2.5, D = 1.75, own = [];
  const shell = M.ceramic(COLORS.white);
  const base = new THREE.Mesh(RB(W, .26, D, .07, 5), shell); base.position.y = .13; rig.add(base);
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(W - .26, D - .26), P({ color: 0x2c2e33, roughness: .6 })); own.push(bed.material); bed.rotation.x = -Math.PI / 2; bed.position.y = .262; rig.add(bed);
  const page = new THREE.Mesh(new THREE.PlaneGeometry(1.05, 1.4), P({ map: handwriting(), roughness: .9 })); own.push(page.material);
  page.rotation.set(-Math.PI / 2, 0, .05); page.position.set(-.1, .268, .02); rig.add(page);
  const glass = new THREE.Mesh(RB(W - .2, .014, D - .2, .006, 2), M.glass()); glass.position.y = .274; rig.add(glass);
  const led = new THREE.Mesh(new THREE.SphereGeometry(.022, 16, 12), M.led(0x34c759, 2)); led.position.set(W / 2 - .2, .2, D / 2 + .001); rig.add(led);
  // the lid, hinged at the back and open
  const hinge = new THREE.Group(); hinge.position.set(0, .27, -D / 2 + .02); hinge.rotation.x = -1.12; rig.add(hinge);
  const lid = new THREE.Mesh(RB(W, .07, D, .05, 5), shell); lid.position.set(0, .035, D / 2); hinge.add(lid);
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(W - .2, D - .2), P({ color: 0xf4f4f2, roughness: .95 })); own.push(pad.material); pad.rotation.x = Math.PI / 2; pad.position.set(0, -.002, D / 2); hinge.add(pad);
  // the light bar sweeping under the glass, and its glow on the page
  const bar = new THREE.Group(); rig.add(bar);
  const tube = new THREE.Mesh(new THREE.CapsuleGeometry(.018, W - .4, 4, 12), M.led(0xfff1e0, 3)); tube.rotation.z = Math.PI / 2; tube.position.y = .265; bar.add(tube);
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffe6cc, transparent: true, opacity: .55, depthWrite: false, toneMapped: false }); own.push(glowMat);
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(W - .4, .22), glowMat); glow.rotation.x = -Math.PI / 2; glow.position.y = .272; bar.add(glow);
  // the extracted fields: a card beside the scanner whose lines fill in as the page is read
  const card = new THREE.Group(); card.position.set(W / 2 + .62, .95, .15); card.rotation.y = -.45; rig.add(card);
  card.add(new THREE.Mesh(RB(.92, 1.14, .04, .05, 4), M.ceramic(COLORS.white)));
  const lines = [.36, .2, .04, -.12, -.28].map((y, i) => { const m = new THREE.Mesh(RB(.66, .055, .02, .027, 3), i === 0 ? M.led(ORANGE, 1.4) : M.ceramic(0x1d2b5a)); m.position.set(0, y, .03); card.add(m); return m; });
  const T = 5.2;
  return {
    w: 4.1, h: 1.9, cy: .62, elev: .5,
    tick(dt, t) {
      const c = dt ? t % T : 3.9, s = clamp((c - .4) / 3.2);
      bar.position.z = D / 2 - .2 - smooth(s) * (D - .4); bar.visible = c < 3.8;
      lines.forEach((m, i) => { const f = c < 4.6 ? clamp((s - i * .17) / .2) : clamp(1 - (c - 4.6) / .5); m.scale.x = Math.max(.02, f); m.position.x = -.33 * (1 - f); });
    },
    dispose() { own.forEach(m => m.dispose()); },
  };
}

const BUILD = { tts: buildSpeaker, ser: buildMic, ocr: buildScanner };

export function createModelObject(el, kind, opts = {}) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(28, 1, .1, 60);
  studioLights(scene, 1.08, 3.6);
  const rig = new THREE.Group(); scene.add(rig);
  const obj = BUILD[kind](rig, opts);
  castShadows(rig);
  const floor = shadowCatcher(12, 12, .17); floor.rotation.x = -Math.PI / 2; floor.position.y = .001; scene.add(floor);
  const sh = contactShadow(obj.w * 1.2, obj.w * .75, .42); sh.position.y = .002; scene.add(sh);
  const center = V(0, obj.cy, 0), el0 = Math.atan(obj.elev);
  let dist = 6;
  function frame() { // far enough for the object to fill ~80% of the preview, whichever side is tighter
    const tan = 2 * Math.tan(camera.fov * Math.PI / 360);
    dist = Math.max(obj.h / .8 / tan, obj.w / .86 / (tan * camera.aspect));
  }
  const ry = spring(0, { k: 60, c: 10 }), rx = spring(0, { k: 60, c: 10 }), crane = spring(1, { k: 18, c: 7.5 });
  const st = { hover: false, px: 0, py: 0, entered: false, enterT: 0, ph: (opts.index || 0) * 1.7 };

  const view = {
    el, scene, camera,
    resize: frame,
    update(dt, t, rect) {
      const live = dt > 0;
      if (st.entered) st.enterT += dt;
      const e = !st.entered ? 0 : live ? clamp((st.enterT - (opts.index || 0) * .12) / .8) : 1, s = e >= 1 ? 1 : backOut(e, 1.3);
      // the object turns toward the pointer while you are over its card, and idles slowly otherwise
      const ty = st.hover ? st.px * .8 : (live ? Math.sin(t * .3 + st.ph) * .25 : 0), tx = st.hover ? st.py * .14 : 0;
      if (live) { ry.step(ty, dt); rx.step(tx, dt); crane.step(st.entered ? 0 : 1, dt); } else { ry.set(ty); rx.set(tx); crane.set(st.entered ? 0 : 1); }
      rig.rotation.set(rx.x, ry.x, 0); rig.scale.setScalar(Math.max(.001, s)); sh.material.opacity = .42 * s;
      // camera: cranes down from high and wide as the card appears, then orbits and rises with the card's place in the window
      const p = rect ? clamp((rect.top + rect.height / 2) / innerHeight - .5, -.7, .7) : 0;
      const az = p * .55, elv = el0 - p * .22 + crane.x * .55, d = dist * (1 + crane.x * .45);
      camera.position.set(Math.sin(az) * Math.cos(elv), Math.sin(elv), Math.cos(az) * Math.cos(elv)).multiplyScalar(d).add(center);
      camera.lookAt(center);
      obj.tick(dt, t);
    },
  };
  frame();
  const remove = stage.add(view);
  return {
    hover(on, px = 0, py = 0) { st.hover = on; st.px = px; st.py = py; stage.invalidate(); },
    enter() { if (!st.entered) { st.entered = true; st.enterT = 0; stage.invalidate(); } },
    dispose() { remove(); obj.dispose && obj.dispose(); },
  };
}
