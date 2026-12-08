// Studio materials and procedural textures (canvas-generated once, no downloads).
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { PHONE } from './support.js';

export const ORANGE = 0xff5a1f;
export const COLORS = { white: 0xf7f6f3, stone: 0xe8e5df, graphite: 0x2a2c31, slate: 0x8a8f98, cream: 0xf3efe6 };

/* ---------- procedural textures ---------- */
const tex = {};
function canvasTexture(key, size, draw, { repeat = 1, color = false } = {}) {
  if (tex[key]) return tex[key];
  const c = document.createElement('canvas'); c.width = c.height = size;
  draw(c.getContext('2d'), size);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat, repeat); t.anisotropy = 8;
  if (color) t.colorSpace = THREE.SRGBColorSpace;
  return (tex[key] = t);
}
let seed = 3; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
// brushed metal: fine horizontal streaks (used as a roughness map)
export const brushed = () => canvasTexture('brushed', 256, (g, s) => {
  g.fillStyle = '#7a7a7a'; g.fillRect(0, 0, s, s);
  for (let i = 0; i < 1400; i++) { const v = 90 + rnd() * 90 | 0; g.fillStyle = `rgba(${v},${v},${v},.35)`; g.fillRect(rnd() * s, rnd() * s, 30 + rnd() * 160, 1); }
}, { repeat: 2 });
// fine grain (ceramic glaze, paper tooth) used as a bump map
export const grain = () => canvasTexture('grain', 256, (g, s) => {
  const d = g.createImageData(s, s);
  for (let i = 0; i < d.data.length; i += 4) { const v = 118 + rnd() * 20 | 0; d.data[i] = d.data[i + 1] = d.data[i + 2] = v; d.data[i + 3] = 255; }
  g.putImageData(d, 0, 0);
}, { repeat: 3 });
// speaker grille / perforation dots (bump)
export const grille = () => canvasTexture('grille', 128, (g, s) => {
  g.fillStyle = '#fff'; g.fillRect(0, 0, s, s); g.fillStyle = '#000';
  for (let y = 4; y < s; y += 10) for (let x = 4 + (y / 10 % 2) * 5; x < s; x += 10) { g.beginPath(); g.arc(x, y, 2.4, 0, 7); g.fill(); }
}, { repeat: 3 });
// soft round glow (packets, LEDs, selection pads, contact shadows)
export const glowTex = () => canvasTexture('glow', 128, (g, s) => {
  const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(.35, 'rgba(255,255,255,.45)'); r.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = r; g.fillRect(0, 0, s, s);
});
export const shadowTex = () => canvasTexture('shadow', 128, (g, s) => {
  const r = g.createRadialGradient(s / 2, s / 2, 0, s / 2, s / 2, s / 2);
  r.addColorStop(0, 'rgba(0,0,0,.42)'); r.addColorStop(.55, 'rgba(0,0,0,.16)'); r.addColorStop(1, 'rgba(0,0,0,0)');
  g.fillStyle = r; g.fillRect(0, 0, s, s);
});
// a glyph printed on a keycap / glass tile
export const glyph = (ch, ink = '#2a2c31', font = '600 150px Inter, system-ui, sans-serif') => canvasTexture('g:' + ch + ink, 256, (g, s) => {
  g.clearRect(0, 0, s, s); g.fillStyle = ink; g.font = font; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(ch, s / 2, s / 2 + 8);
}, { color: true });

/* ---------- material presets (cached by key so scenes share shaders) ---------- */
const mats = {};
const cached = (key, make) => mats[key] || (mats[key] = make());
const P = o => new THREE.MeshPhysicalMaterial(o);
export const M = {
  aluminium: () => cached('alu', () => P({ color: 0xdfe1e5, metalness: 1, roughness: .34, roughnessMap: brushed(), anisotropy: .7, envMapIntensity: 1.15 })),
  anodized: c => cached('ano' + c, () => P({ color: c, metalness: .9, roughness: .3, roughnessMap: brushed(), anisotropy: .5, clearcoat: .4, clearcoatRoughness: .2 })),
  // Glass is alpha-blended, not transmissive: the stage canvas is transparent over the page, and real
  // transmission only sees other 3D objects (it renders as milky white). Blending lets the page show through.
  glass: () => cached('glass', () => P({ color: 0xd6e2ee, roughness: .03, metalness: 0, transparent: true, opacity: PHONE ? .4 : .34, clearcoat: 1, clearcoatRoughness: .02, specularIntensity: 1, envMapIntensity: 2.4, depthWrite: false })),
  frosted: () => cached('frost', () => P({ color: 0xe3e9f0, roughness: .5, metalness: 0, transparent: true, opacity: .78, clearcoat: .8, clearcoatRoughness: .3, envMapIntensity: 1.3, depthWrite: false })),
  coated: () => cached('coat', () => P({ color: 0x9fb4ff, roughness: .05, metalness: 0, transparent: true, opacity: .55, iridescence: 1, iridescenceIOR: 1.6, clearcoat: 1, envMapIntensity: 1.8 })),
  ceramic: c => cached('cer' + c, () => P({ color: c, roughness: .3, metalness: 0, clearcoat: 1, clearcoatRoughness: .08, bumpMap: grain(), bumpScale: .0015 })),
  softTouch: c => cached('soft' + c, () => P({ color: c, roughness: .78, metalness: 0, sheen: .6, sheenRoughness: .6, sheenColor: 0xffffff })),
  rubber: (c = COLORS.graphite) => cached('rub' + c, () => P({ color: c, roughness: .92, metalness: 0 })),
  paper: () => cached('paper', () => P({ color: 0xfaf8f3, roughness: .93, bumpMap: grain(), bumpScale: .004, side: THREE.DoubleSide })),
  brass: () => cached('brass', () => P({ color: 0xd2ab62, metalness: 1, roughness: .26, roughnessMap: brushed(), clearcoat: .3 })),
  stone: () => cached('stone', () => P({ color: COLORS.stone, roughness: .62, metalness: 0, bumpMap: grain(), bumpScale: .003, clearcoat: .2 })),
  led: (c = ORANGE, k = 2.4) => cached('led' + c + k, () => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: k, roughness: .4 })),
  screen: () => cached('screen', () => P({ color: 0x111317, roughness: .08, metalness: .2, clearcoat: 1 })),
};

/* ---------- rounded geometry helpers (cached) ---------- */
const geos = {};
const keep = g => { g.userData.cached = true; return g; }; // shared: never disposed
export const RB = (w, h, d, r = .04, seg = 4) => { const k = `rb${w},${h},${d},${r}`; return geos[k] || (geos[k] = keep(new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - .001, h / 2 - .001, d / 2 - .001)))); };
// a puck with filleted edges (lathe profile)
export const puck = (r, h, f = .03) => {
  const k = `pk${r},${h},${f}`; if (geos[k]) return geos[k];
  const pts = [new THREE.Vector2(0, -h / 2)];
  for (let i = 0; i <= 6; i++) { const a = -Math.PI / 2 + i / 6 * Math.PI / 2; pts.push(new THREE.Vector2(r - f + Math.cos(a) * f, -h / 2 + f + Math.sin(a) * f)); }
  for (let i = 0; i <= 6; i++) { const a = i / 6 * Math.PI / 2; pts.push(new THREE.Vector2(r - f + Math.cos(a) * f, h / 2 - f + Math.sin(a) * f)); }
  pts.push(new THREE.Vector2(0, h / 2));
  return (geos[k] = keep(new THREE.LatheGeometry(pts, 48)));
};

/* ---------- small scene helpers ---------- */
/** key, rim and sky light. shadow = half-size of the key light's shadow box (0: no shadows; phones never get them) */
export function studioLights(scene, k = 1, shadow = 0) {
  const key = new THREE.DirectionalLight(0xffffff, 1.6 * k); key.position.set(3, 5, 4); scene.add(key);
  if (shadow && !PHONE) {
    key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0006; key.shadow.normalBias = .02;
    Object.assign(key.shadow.camera, { left: -shadow, right: shadow, top: shadow, bottom: -shadow, near: .5, far: 24 });
    key.shadow.camera.updateProjectionMatrix();
  }
  const rim = new THREE.DirectionalLight(0xffe8dc, .7 * k); rim.position.set(-4, 3, -3); scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xd8d2c8, .5 * k));
  return key;
}
/** every mesh in `root` casts a soft shadow (no-op on phones) */
export function castShadows(root) { if (!PHONE) root.traverse(o => { if (o.isMesh && !o.material.transparent) o.castShadow = true; }); return root; }
/** an invisible surface that only shows the shadows falling on it */
// fade: shadows fade out toward this distance from the plane's centre (so they never end on a hard edge of the view)
export function shadowCatcher(w, h, opacity = .16, fade = 0) {
  const mat = new THREE.ShadowMaterial({ opacity, color: 0x2a2418 });
  if (fade) mat.onBeforeCompile = sh => {
    sh.uniforms.uFade = { value: fade };
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vLocal;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvLocal = position.xy;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uFade; varying vec2 vLocal;')
      .replace('#include <tonemapping_fragment>', 'gl_FragColor.a *= 1. - smoothstep(uFade * .35, uFade, length(vLocal));\n#include <tonemapping_fragment>');
  };
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), mat);
  m.receiveShadow = true; m.visible = !PHONE; return m;
}
export function contactShadow(w, d, o = .9) {
  const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), new THREE.MeshBasicMaterial({ map: shadowTex(), transparent: true, depthWrite: false, opacity: o, toneMapped: false }));
  m.rotation.x = -Math.PI / 2; m.renderOrder = -1; return m;
}
export function glowSprite(c = ORANGE, s = .3) {
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex(), color: c, transparent: true, depthWrite: false, opacity: .85 })); // normal blending: additive vanishes on a light page
  sp.scale.setScalar(s); return sp;
}
