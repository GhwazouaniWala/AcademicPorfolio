// Teardown view on the shared stage: each stage is a studio object on a frosted-glass tray (gl/objects.js).
// Same API as before: update(state), fx(name), ride(onRank), dispose().
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import gsap from 'gsap';
import { stage, PHONE } from '../stage.js';
import { M, ORANGE, COLORS, studioLights, glowSprite, castShadows, shadowCatcher } from '../materials.js';
import { buildStage, disposeTree } from '../objects.js';
import { createFx } from '../../teardown/fx.js';
import { backOut } from '../../motion/spring.js';
import { prefs } from '../../prefs.js';

const SW = 1.14, SD = .78, GAP = .9, LANE = 1.42, LAM = .055;
const AZ0 = .62, POL0 = 1.06;
const ease = t => t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
const clamp = v => Math.max(0, Math.min(1, v));

export function createTeardownView(el, { onSelect }) {
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, .1, 100);
  const key = studioLights(scene, 1, 6.5);
  // the floor under the trays catches the stage objects' soft shadows
  const floor = shadowCatcher(40, 40, .14); floor.rotation.x = -Math.PI / 2; floor.position.y = -.08; scene.add(floor);
  const overlay = document.createElement('div'); overlay.className = 'bal3-layer'; el.append(overlay);
  const controls = new OrbitControls(camera, el);
  Object.assign(controls, { enablePan: false, enableZoom: false, enableDamping: true, rotateSpeed: .6, minAzimuthAngle: AZ0 - .75, maxAzimuthAngle: AZ0 + .75, minPolarAngle: POL0 - .4, maxPolarAngle: POL0 + .22 });
  if (PHONE) { controls.enableRotate = false; el.style.touchAction = 'pan-y'; }

  const rodGeo = new THREE.CapsuleGeometry(.012, 1, 4, 10), pktGeo = new THREE.SphereGeometry(.04, 20, 14);
  let st = null, sysId = null, items = [], map = {}, links = [], pkts = [], lastSel = null, focused = false, riding = false;
  const ov = { target: new THREE.Vector3(), dist: 6 }, tags = [], frames = new Set();

  const addTag = (text, at, cls = '') => { const t = document.createElement('span'); t.className = 'tag3 ' + cls; t.textContent = text; overlay.append(t); tags.push({ el: t, at }); return t; };
  const removeTags = () => tags.splice(0).forEach(t => t.el.remove());

  function clear() {
    items.forEach(({ obj, b }) => { scene.remove(obj); disposeTree(obj); b.remove(); });
    links.forEach(({ m }) => scene.remove(m));
    items = []; map = {}; links = [];
  }
  function build(sys) {
    clear();
    sys.st.forEach((n, i) => {
      const obj = castShadows(buildStage(n.kind, sys.color || ORANGE)); obj.userData.id = n.id; scene.add(obj);
      const b = document.createElement('button'); b.type = 'button'; b.className = 'bal3'; b.textContent = i + 1; b.tabIndex = -1; b.setAttribute('aria-hidden', 'true');
      b.addEventListener('click', () => onSelect(n.id)); overlay.append(b);
      map[n.id] = items[items.push({ n, i, obj, b, fxY: 0 }) - 1];
    });
    sys.ed.forEach(([a, c]) => { const m = new THREE.Mesh(rodGeo, M.frosted()); scene.add(m); links.push({ a, c, m }); });
    frameOverview(true);
  }

  /* ---------- camera ---------- */
  function computeOv() {
    const sys = st.sys, R = Math.max(...sys.st.map(n => n.r)), L = Math.max(...sys.st.map(n => Math.abs(n.l)));
    const h = R * GAP + 1, w = L * 2 * LANE + SW + .3, fov = camera.fov * Math.PI / 180;
    ov.target.set(0, R * GAP / 2 + .15, 0);
    ov.dist = Math.max(h, w / camera.aspect) / 2 / Math.tan(fov / 2);
  }
  function frameOverview(instant) { computeOv(); moveCam(ov.target, ov.dist, instant); }
  function moveCam(target, dist, instant) {
    const dir = instant ? new THREE.Vector3().setFromSphericalCoords(1, POL0, AZ0) : camera.position.clone().sub(controls.target).normalize();
    const pos = target.clone().addScaledVector(dir, dist);
    gsap.killTweensOf([camera.position, controls.target]);
    if (instant) { camera.position.copy(pos); controls.target.copy(target); controls.update(); return; }
    gsap.to(controls.target, { x: target.x, y: target.y, z: target.z, duration: .9, ease: 'power2.inOut' });
    gsap.to(camera.position, { x: pos.x, y: pos.y, z: pos.z, duration: .9, ease: 'power2.inOut' });
  }
  const focus = id => { const it = map[id]; if (!it || flying) return; focused = true; moveCam(new THREE.Vector3(it.obj.position.x, it.n.r * GAP + .2, 0), ov.dist * .55); };
  // fly-in when a project opens: the camera starts high, wide and to the side, then cranes down to the overview
  let flying = false;
  function flyIn() {
    const o = { k: 0 }, from = { r: ov.dist * 2.4, pol: POL0 - .62, az: AZ0 - 1.1 };
    flying = true; controls.enabled = false; focused = false;
    gsap.killTweensOf([camera.position, controls.target]); controls.target.copy(ov.target);
    const place = () => { const k = o.k; controls.target.copy(ov.target); camera.position.setFromSphericalCoords(from.r + (ov.dist - from.r) * k, from.pol + (POL0 - from.pol) * k, from.az + (AZ0 - from.az) * k).add(ov.target); camera.lookAt(ov.target); };
    place();
    gsap.to(o, { k: 1, duration: 1.9, ease: 'power3.inOut', onUpdate: place, onComplete: () => { flying = false; controls.enabled = true; controls.update(); } });
  }

  /* ---------- per-frame layout ---------- */
  const top = it => it.obj.position.y + it.obj.userData.h * it.obj.userData.body.scale.y;
  const v = new THREE.Vector3(), up = new THREE.Vector3(0, 1, 0);
  function layout(dt, t, rect) {
    const R = Math.max(1, ...items.map(it => it.n.r));
    items.forEach(it => {
      // parts separate rank by rank, in the real pipeline order (parallel stages together), and overshoot slightly
      const { n, i, obj } = it, lin = clamp((st.t - n.r / R * .3) / .7), e = ease(lin), p = backOut(lin, 1.1), sel = n.id === st.sel, hot = st.hot.includes(n.id);
      obj.userData.body.scale.y = .1 + .9 * e;
      obj.position.set(n.l * LANE * p, i * LAM * (1 - e) + n.r * GAP * p + (sel ? .1 * e : 0) + it.fxY, 0);
      const pad = obj.userData.pad.material; pad.opacity += ((sel ? .9 : hot ? .55 : 0) - pad.opacity) * .15;
      if (e > .5) obj.userData.tick(dt, t);
    });
    const show = clamp((st.t - .35) / .3);
    links.forEach(({ a, c, m }) => {
      const A = map[a], B = map[c], p0 = v.set(A.obj.position.x, top(A), 0).clone(), p1 = new THREE.Vector3(B.obj.position.x, B.obj.position.y - .05, 0), d = p1.clone().sub(p0), L = d.length();
      m.visible = show > .02 && L > .05; if (!m.visible) return;
      m.position.copy(p0).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(up, d.normalize()); m.scale.set(1, Math.max(.01, L - .03) * show, 1);
    });
    while (pkts.length < st.packets.length) { const m = new THREE.Mesh(pktGeo, M.led(ORANGE, 3)); m.add(glowSprite(ORANGE, .36)); scene.add(m); pkts.push(m); }
    pkts.forEach((m, k) => {
      const q = st.packets[k]; m.visible = !!q; if (!q) return;
      const A = map[q[0]], B = map[q[1]], y0 = top(A), y1 = B.obj.position.y;
      m.position.set(A.obj.position.x + (B.obj.position.x - A.obj.position.x) * q[2], y0 + (y1 - y0) * q[2], 0);
    });
    const showB = st.t > .6 && !riding;
    const place = (node, p) => { p.project(camera); node.style.transform = `translate(${((p.x + 1) / 2 * rect.width).toFixed(1)}px,${((1 - p.y) / 2 * rect.height).toFixed(1)}px)`; node.style.visibility = p.z < 1 ? '' : 'hidden'; };
    items.forEach(({ n, obj, b }) => { place(b, v.set(obj.position.x + SW / 2, obj.position.y, SD / 2)); b.classList.toggle('show', showB); b.classList.toggle('on', n.id === st.sel); });
    tags.forEach(tg => place(tg.el, tg.at(v)));
  }

  /* ---------- picking: a click that didn't drag selects the object under it ---------- */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let down = null;
  const pick = e => {
    const r = el.getBoundingClientRect();
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1);
    ray.setFromCamera(ndc, camera);
    const hit = ray.intersectObjects(items.map(i => i.obj), true).find(h => h.object.isMesh && h.object.material !== undefined && !h.object.material.map?.isCanvasTexture);
    let o = hit && hit.object; while (o && !o.userData.id) o = o.parent;
    return o && o.userData.id;
  };
  const onDown = e => { down = [e.clientX, e.clientY]; };
  const onUp = e => { if (down && !riding && Math.hypot(e.clientX - down[0], e.clientY - down[1]) < 5 && !e.target.closest('.bal3')) { const id = pick(e); if (id) onSelect(id); } down = null; };
  const onMove = e => { if (!e.buttons) el.style.cursor = pick(e) ? 'pointer' : 'grab'; };
  el.addEventListener('pointerdown', onDown); el.addEventListener('pointerup', onUp); el.addEventListener('pointermove', onMove);

  /* ---------- fx (per-project stories) ---------- */
  const fx = createFx({
    THREE, gsap, scene, GAP,
    col: { plate: new THREE.Color(COLORS.white), pen: new THREE.Color(COLORS.slate), acc: new THREE.Color(ORANGE), sel: new THREE.Color(0xffe3d6), ink: new THREE.Color(COLORS.graphite) },
    item: id => map[id], top, addTag, removeTags,
    frame: f => { frames.add(f); return () => frames.delete(f); },
  });

  /* ---------- ride along: the camera follows the flow, rank by rank ---------- */
  function ride(onRank) {
    if (riding || !st || st.t < .99) return Promise.resolve();
    riding = true; focused = false; controls.enabled = false;
    const ranks = [...new Set(items.map(o => o.n.r))].sort((a, b) => a - b);
    const pts = ranks.map(r => { const its = items.filter(o => o.n.r === r); return new THREE.Vector3(its.reduce((s, o) => s + o.obj.position.x, 0) / its.length, r * GAP + .35, 0); });
    if (pts.length < 2) pts.push(pts[0].clone().add(new THREE.Vector3(0, .5, 0)));
    const curve = new THREE.CatmullRomCurve3(pts), o = { u: 0 }, off = new THREE.Vector3(1.4, .75, 2);
    let last = -1;
    gsap.killTweensOf([camera.position, controls.target]);
    return new Promise(res => gsap.to(o, {
      u: 1, duration: ranks.length * 1.7, ease: 'none',
      onUpdate: () => {
        const p = curve.getPointAt(o.u); camera.position.copy(p).add(off); controls.target.copy(curve.getPointAt(Math.min(1, o.u + .1)));
        const k = Math.min(ranks.length - 1, Math.round(o.u * (ranks.length - 1))); if (k !== last) { last = k; onRank && onRank(ranks[k]); }
      },
      onComplete: () => { riding = false; controls.enabled = true; moveCam(ov.target, ov.dist, false); res(); },
    }));
  }

  const view = {
    el, scene, camera,
    resize() { if (st && st.sys && !focused && !riding) { if (flying) computeOv(); else frameOverview(true); } },
    update(dt, t, rect) { if (!st || !st.sys) return; if (!riding && !flying) controls.update(); frames.forEach(f => f(dt)); layout(dt, t, rect); },
  };
  const remove = stage.add(view);

  return {
    update(s) {
      st = s; if (!s.sys) return;
      if (s.sys.id !== sysId) { sysId = s.sys.id; fx.play('clear'); build(s.sys); lastSel = s.sel; if (prefs.motion) flyIn(); }
      if (s.sel !== lastSel) { lastSel = s.sel; if (s.t > .95 && !riding) focus(s.sel); }
      if (s.t < .95 && focused) { focused = false; moveCam(ov.target, ov.dist); }
      stage.invalidate();
    },
    fx: name => fx.play(name),
    ride,
    dispose() {
      remove(); fx.play('clear'); gsap.killTweensOf([camera.position, controls.target]);
      controls.dispose(); el.removeEventListener('pointerdown', onDown); el.removeEventListener('pointerup', onUp); el.removeEventListener('pointermove', onMove);
      el.style.cursor = ''; clear(); pkts.forEach(m => scene.remove(m)); rodGeo.dispose(); pktGeo.dispose(); overlay.remove();
    },
  };
}
