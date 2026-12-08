// Sticky notes and push pins in 3D: paper with a curled corner, printed text, held by a glossy pin.
import * as THREE from 'three';

export const NOTE = { canary: '#FFE27A', apricot: '#FFC59E', mint: '#C4F0DA', sky: '#C9DCFF', pink: '#FFC9DA' };

let curl = null;
function curlGeo() { // a square that bows slightly and lifts at the bottom-right corner
  if (curl) return curl;
  const g = new THREE.PlaneGeometry(1, 1, 18, 18), p = g.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), y = p.getY(i), d = Math.max(0, (x - y) - .62);
    p.setZ(i, d * d * .55 + .015 * (1 - (2 * y) ** 2));
  }
  g.computeVertexNormals(); g.userData.cached = true;
  return (curl = g);
}

function wrap(g, text, maxW) {
  const words = String(text).split(' '), lines = []; let line = '';
  for (const w of words) { const t = line ? line + ' ' + w : w; if (g.measureText(t).width > maxW && line) { lines.push(line); line = w; } else line = t; }
  if (line) lines.push(line); return lines;
}
function noteTexture(title, body, bg) {
  const s = 512, c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d');
  g.fillStyle = bg; g.fillRect(0, 0, s, s);
  const sh = g.createLinearGradient(0, 0, 0, s); sh.addColorStop(0, 'rgba(0,0,0,.07)'); sh.addColorStop(.12, 'rgba(0,0,0,0)'); sh.addColorStop(1, 'rgba(0,0,0,.05)'); g.fillStyle = sh; g.fillRect(0, 0, s, s);
  g.fillStyle = '#24201a'; g.textBaseline = 'top';
  g.font = '700 58px "Inter Tight", Inter, system-ui, sans-serif';
  let y = 84; for (const l of wrap(g, title, 432).slice(0, 2)) { g.fillText(l, 38, y); y += 64; }
  g.font = '500 39px Inter, system-ui, sans-serif'; g.fillStyle = '#2f2a21'; y += 12;
  const lines = wrap(g, body, 436); for (const l of lines.slice(0, 5)) { g.fillText(l, 38, y); y += 50; }
  if (lines.length > 5) g.fillText('…', 38, y - 6);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
}

export function buildPin(color = 0xff5a1f) {
  const g = new THREE.Group();
  const plastic = new THREE.MeshPhysicalMaterial({ color, roughness: .18, clearcoat: 1, clearcoatRoughness: .05 });
  const head = new THREE.Mesh(new THREE.SphereGeometry(.05, 32, 20), plastic); head.scale.set(1, 1, .75); head.position.z = .07;
  const collar = new THREE.Mesh(new THREE.CylinderGeometry(.03, .036, .04, 24), plastic); collar.rotation.x = Math.PI / 2; collar.position.z = .03;
  const needle = new THREE.Mesh(new THREE.CylinderGeometry(.006, .002, .07, 8), new THREE.MeshPhysicalMaterial({ color: 0xd9dce1, metalness: 1, roughness: .2 }));
  needle.rotation.x = Math.PI / 2; needle.position.z = -.02;
  g.add(head, collar, needle);
  return g;
}

/** a sticky note facing +z, pinned at the top. size in scene units. */
export function buildNote(title, body, color = NOTE.canary, size = .7, pinColor = 0xff5a1f) {
  const g = new THREE.Group(), tex = noteTexture(title, body, color);
  const mat = new THREE.MeshPhysicalMaterial({ map: tex, roughness: .85, sheen: .25, sheenColor: 0xffffff, side: THREE.DoubleSide });
  const paper = new THREE.Mesh(curlGeo(), mat); paper.scale.set(size, size, size);
  const shadow = new THREE.Mesh(new THREE.PlaneGeometry(size * 1.02, size * 1.02), new THREE.MeshBasicMaterial({ color: 0x281e00, transparent: true, opacity: .14, depthWrite: false }));
  shadow.position.set(size * .05, -size * .06, -.03);
  const pin = buildPin(pinColor); pin.position.set(0, size * .4, .01);
  g.add(shadow, paper, pin);
  g.userData.dispose = () => { tex.dispose(); mat.dispose(); shadow.geometry.dispose(); shadow.material.dispose(); pin.traverse(o => { if (o.geometry) o.geometry.dispose(); if (o.material) o.material.dispose(); }); };
  return g;
}
