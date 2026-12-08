// The LinkedIn QR as soft-touch keycaps on a white ceramic tray (one instanced draw call).
// Seen top-down with an orthographic camera so it always scans; tilts toward the pointer; set(mods, true) flips the keys to a new code.
import * as THREE from 'three';
import { stage } from '../stage.js';
import { M, RB, COLORS, studioLights } from '../materials.js';

const QUIET = 4;

export function createQRKeys(el, modules) {
  const scene = new THREE.Scene(), camera = new THREE.OrthographicCamera(-1, 1, 1, -1, .1, 100);
  studioLights(scene, 1.15);
  const rig = new THREE.Group(); scene.add(rig);
  let mesh = null, tray = null, cells = [], n = 0, flip = null, tilt = { x: 0, y: 0 }, cur = { x: 0, y: 0 };
  const dummy = new THREE.Object3D();

  function build(mods) {
    if (mesh) { rig.remove(mesh); mesh.dispose(); }
    if (tray) rig.remove(tray);
    n = mods.size; const span = n + QUIET * 2;
    tray = new THREE.Mesh(RB(span, .6, span, 1.2, 6), M.ceramic(COLORS.white)); tray.position.y = -.3; rig.add(tray);
    cells = []; for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (mods.data[y * n + x]) cells.push([x - (n - 1) / 2, y - (n - 1) / 2]);
    mesh = new THREE.InstancedMesh(RB(.88, .55, .88, .2, 3), M.rubber(0x08090b), cells.length); // matte near-black: no glare, scans reliably
    rig.add(mesh); place(0, 0); fit();
  }
  // phase 0: keys flat. phase 1: keys turn edge-on (old code leaves). phase 2: keys turn back face-up (new code).
  // p is the phase progress; each key starts later the farther it is from the centre.
  function place(p, phase = 0) {
    const R = n / 2;
    cells.forEach(([x, z], i) => {
      const d = Math.hypot(x, z) / R, k = phase ? Math.max(0, Math.min(1, (p - d * .4) / .6)) : 1;
      const ang = phase === 1 ? k * Math.PI / 2 : phase === 2 ? -(1 - k) * Math.PI / 2 : 0;
      const lift = phase ? Math.sin((phase === 1 ? k : 1 - k) * Math.PI / 2) * .6 : 0;
      dummy.position.set(x, .27 + lift, z); dummy.rotation.set(ang, 0, 0); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix);
    });
    mesh.instanceMatrix.needsUpdate = true;
  }
  function fit() { const h = (n + QUIET * 2) / 2 + .6, a = (view.w || 1) / (view.h || 1); camera.left = -h * a; camera.right = h * a; camera.top = h; camera.bottom = -h; camera.updateProjectionMatrix(); }

  const view = {
    el, scene, camera,
    resize: fit,
    update(dt) {
      cur.x += (tilt.x - cur.x) * (dt ? .1 : 1); cur.y += (tilt.y - cur.y) * (dt ? .1 : 1);
      camera.up.set(0, 0, -1); camera.position.set(cur.x * 9, 40, cur.y * 9); camera.lookAt(0, 0, 0);
      if (flip) {
        flip.p += (dt || .05) / .45;
        if (flip.p >= 1) { if (flip.phase === 1) { build(flip.next); flip = { phase: 2, p: 0 }; } else { flip = null; place(0, 0); return; } }
        place(flip.p, flip.phase);
      }
    },
  };
  build(modules);
  const remove = stage.add(view);
  return {
    set(mods, animate) { if (animate) flip = { phase: 1, p: 0, next: mods }; else build(mods); stage.invalidate(); },
    tilt(x, y) { tilt.x = x; tilt.y = y; stage.invalidate(); },
    dispose() { remove(); },
  };
}
