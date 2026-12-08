// Certificate icons, visionOS style: a round layered object per certificate, each its own small view on the shared stage.
// Layers, back to front: a polished plate (issuer colour), an aluminium bezel, the issuer logo extruded from its SVG
// (Simple Icons, public/logos/), and a thin glass lens. Hover tilts the icon toward the pointer, lifts the logo off the
// plate (parallax) and lights it with a small lamp; a click turns the icon over to its engraved back.
import { t as tr } from '../../i18n.js';
import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { stage } from '../stage.js';
import { M, puck, COLORS, studioLights, shadowTex, castShadows, shadowCatcher } from '../materials.js';
import { spring, backOut } from '../../motion/spring.js';

// how each issuer's icon is made. Dark plates keep their reflections low: a full-strength studio
// environment turns black gloss into pale grey.
const mats = {};
const own = (k, o) => mats[k] || (mats[k] = new THREE.MeshPhysicalMaterial(o));
const LOOK = {
  nvidia: { plate: () => own('nv', { color: 0x0e0f11, roughness: .3, clearcoat: 1, clearcoatRoughness: .1, envMapIntensity: .4 }), logo: () => M.anodized(0x76b900), ink: '#e9ecef' },
  aws: { plate: () => own('aws', { color: 0x1c2533, roughness: .42, clearcoat: .8, clearcoatRoughness: .18, envMapIntensity: .45 }), logo: () => M.aluminium(), ink: '#e9ecef' },
  ds365: { plate: () => M.ceramic(COLORS.white), logo: () => M.ceramic(0x000c1f), ink: '#1b2a44' },
};
const FILE = { nvidia: '/logos/nvidia.svg', aws: '/logos/amazonwebservices.svg', ds365: '/logos/365datascience.svg' };
const FRONT = .1; // the plate's front face (plate is .2 deep)

/* ---------- shared, built once ---------- */
const logos = {};
function logoGeo(key) { // the issuer logo as an extruded, centred shape about 1.15 wide
  return logos[key] || (logos[key] = fetch(FILE[key]).then(r => { if (!r.ok) throw new Error(FILE[key]); return r.text(); }).then(txt => {
    const data = new SVGLoader().parse(txt), shapes = data.paths.flatMap(p => SVGLoader.createShapes(p));
    const g = new THREE.ExtrudeGeometry(shapes, { depth: 1.4, bevelEnabled: true, bevelThickness: .3, bevelSize: .14, bevelSegments: 3, curveSegments: 14 });
    g.computeBoundingBox(); const b = g.boundingBox, w = b.max.x - b.min.x, h = b.max.y - b.min.y;
    g.translate(-(b.min.x + w / 2), -(b.min.y + h / 2), -b.min.z);
    g.userData.k = 1.15 / Math.max(w, h * 1.15); g.userData.cached = true;
    return g;
  }));
}
let lensMat = null, rimGeo = null, lensGeo = null, backGeo = null;
function shared() {
  if (!lensMat) {
    lensMat = new THREE.MeshPhysicalMaterial({ color: 0xffffff, transparent: true, opacity: .07, roughness: .02, metalness: 0, clearcoat: 1, clearcoatRoughness: .02, envMapIntensity: 1.5, depthWrite: false });
    rimGeo = new THREE.TorusGeometry(1, .045, 20, 96);
    const R = 2.4; lensGeo = new THREE.SphereGeometry(R, 64, 12, 0, Math.PI * 2, 0, Math.asin(.98 / R)); lensGeo.translate(0, -Math.sqrt(R * R - .98 * .98), 0); lensGeo.rotateX(Math.PI / 2);
    backGeo = new THREE.CircleGeometry(.9, 64);
  }
}
function engraving(issuerShort, date, ink) { // the back of the icon: issuer and year, as if engraved
  const c = document.createElement('canvas'); c.width = c.height = 512; const g = c.getContext('2d');
  g.textAlign = 'center'; g.fillStyle = ink;
  g.font = '500 34px "IBM Plex Mono", ui-monospace, monospace'; g.globalAlpha = .7; g.fillText(tr('CERTIFICATE'), 256, 178);
  g.globalAlpha = 1; g.font = '700 64px "Inter Tight", Inter, system-ui, sans-serif';
  const words = issuerShort.split(' '); const lines = words.length > 2 ? [words.slice(0, 2).join(' '), words.slice(2).join(' ')] : [issuerShort];
  lines.forEach((l, i) => g.fillText(l, 256, 262 + i * 70));
  if (date) { g.font = '500 44px "IBM Plex Mono", ui-monospace, monospace'; g.globalAlpha = .85; g.fillText(date, 256, 262 + lines.length * 70 + 40); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

/** one icon in `el`. spec = { key: 'nvidia'|'aws'|'ds365', issuerShort, date, index } */
export function createCertIcon(el, spec) {
  shared();
  const look = LOOK[spec.key];
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(24, 1, .1, 30);
  camera.position.set(0, 0, 6.2); camera.lookAt(0, 0, 0);
  studioLights(scene, 1.05, 2.2);
  const lamp = new THREE.PointLight(0xfff1e6, 0, 5, 1.6); lamp.position.set(0, 0, 2.2); scene.add(lamp);
  // the glass window behind the icon catches its soft shadow
  const wall = shadowCatcher(7, 7, .2); wall.position.z = -.75; scene.add(wall);

  const icon = new THREE.Group(); scene.add(icon);
  const plate = new THREE.Mesh(puck(1, .2, .07), look.plate()); plate.rotation.x = Math.PI / 2; icon.add(plate);
  const rim = new THREE.Mesh(rimGeo, M.aluminium()); icon.add(rim);
  const lens = new THREE.Mesh(lensGeo, lensMat); lens.position.z = FRONT + .02; lens.renderOrder = 2; icon.add(lens);
  const backTex = engraving(spec.issuerShort, spec.date, look.ink);
  const backMat = new THREE.MeshBasicMaterial({ map: backTex, transparent: true, toneMapped: false, depthWrite: false });
  const back = new THREE.Mesh(backGeo, backMat); back.rotation.y = Math.PI; back.position.z = -FRONT - .003; icon.add(back);
  const logo = new THREE.Group(); logo.position.z = FRONT; icon.add(logo);
  // SVG y points down: flip it (three.js corrects the face winding for a negative scale). Extruded ~0.065 deep.
  castShadows(icon);
  logoGeo(spec.key).then(g => { const m = new THREE.Mesh(g, look.logo()), k = g.userData.k; m.scale.set(k, -k, .032); castShadows(m); logo.add(m); stage.invalidate(); })
    .catch(e => console.warn('Certificate logo missing:', e.message));
  // soft shadow on the glass window behind the icon
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 2.6), new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, opacity: .32, depthWrite: false, toneMapped: false }));
  shadow.position.set(0, -.28, -.9); scene.add(shadow);
  // a veil the colour of the window, for icons filtered out (the 3D canvas is above the page, so CSS opacity can't dim it)
  // (a disc just over the icon, not the whole box: the window behind is tinted, so a square veil would show)
  const veil = new THREE.Mesh(new THREE.CircleGeometry(.98, 64), new THREE.MeshBasicMaterial({ color: 0xf5f4f1, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
  veil.position.z = 1.2; veil.renderOrder = 3; scene.add(veil);

  // springs: tilt, flip, hover lift, entrance, dim
  const rx = spring(0, { k: 90, c: 11 }), ry = spring(0, { k: 90, c: 11 }), flip = spring(0, { k: 70, c: 10 }),
    lift = spring(0, { k: 160, c: 16 }), scale = spring(1, { k: 160, c: 14 }), dim = spring(0, { k: 80, c: 16 });
  const st = { hover: false, px: 0, py: 0, flipped: false, enter: 0, dimmed: false, ph: spec.index * 1.3 };
  let enterT = -1;

  const view = {
    el, scene, camera,
    update(dt, t, rect) {
      const live = dt > 0;
      // the camera rises and swings a little as the icon crosses the window, so you see the plate's edge and depth
      const p = rect ? Math.max(-.7, Math.min(.7, (rect.top + rect.height / 2) / innerHeight - .5)) : 0, el2 = -p * .55, az = p * .3;
      camera.position.set(Math.sin(az) * Math.cos(el2), Math.sin(el2), Math.cos(az) * Math.cos(el2)).multiplyScalar(6.2); camera.lookAt(0, 0, 0);
      // entrance: each icon pops in, turning from edge-on
      if (enterT >= 0) { enterT += dt; st.enter = live ? Math.min(1, Math.max(0, enterT - spec.index * .09) / .7) : 1; }
      const e = st.enter >= 1 ? 1 : backOut(st.enter, 1.6);
      const idleY = live && !st.hover ? Math.sin(t * .6 + st.ph) * .14 : 0, idleX = live && !st.hover ? Math.cos(t * .5 + st.ph) * .07 : 0;
      const tx = st.hover ? st.py * .45 : idleX, ty = st.hover ? st.px * .6 : idleY;
      const fl = st.flipped ? Math.PI : 0, li = st.hover ? 1 : 0, sc = st.hover ? 1.08 : 1, dm = st.dimmed ? 1 : 0;
      if (live) { rx.step(tx, dt); ry.step(ty, dt); flip.step(fl, dt); lift.step(li, dt); scale.step(sc, dt); dim.step(dm, dt); }
      else { rx.set(tx); ry.set(ty); flip.set(fl); lift.set(li); scale.set(sc); dim.set(dm); }
      icon.rotation.set(rx.x, ry.x + flip.x + (1 - e) * -1.7, 0);
      icon.scale.setScalar(Math.max(.001, scale.x * e * (1 - dim.x * .18)));
      logo.position.z = FRONT + .015 + lift.x * .16;            // the logo layer rises toward the lens
      lamp.position.set(st.px * 2.6, -st.py * 2.6, 2.2); lamp.intensity = 7 * Math.max(0, lift.x);
      shadow.scale.setScalar(1 + lift.x * .12); shadow.material.opacity = .32 * e * (1 - dim.x * .6);
      veil.material.opacity = dim.x * .66; veil.visible = dim.x > .005;
    },
  };
  const remove = stage.add(view);
  return {
    hover(on, px = 0, py = 0) { st.hover = on; st.px = px; st.py = py; stage.invalidate(); },
    flip(v) { st.flipped = v; stage.invalidate(); },
    dim(v) { st.dimmed = v; stage.invalidate(); },
    enter() { if (enterT < 0) { enterT = 0; stage.invalidate(); } },
    dispose() { remove(); backTex.dispose(); backMat.dispose(); shadow.geometry.dispose(); shadow.material.dispose(); veil.geometry.dispose(); veil.material.dispose(); },
  };
}
