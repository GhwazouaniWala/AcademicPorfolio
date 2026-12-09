// One WebGL renderer for the whole site. A fixed transparent canvas sits above the page (pointer-events: none);
// each 3D section registers a "view" (a DOM box + scene + camera) and is drawn only inside that box.
// One GPU context, however many 3D sections there are.
import * as THREE from 'three';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { prefs } from '../prefs.js';

import { PHONE, GL_OK } from './support.js';
export { PHONE, GL_OK };

let renderer = null, env = null, raf = 0, last = 0, dirty = true;
const views = new Set();
// a full-view quad that multiplies what is already drawn by its opacity (colour and alpha alike: the canvas is
// premultiplied), so a 3D view can fade out exactly like the DOM around it
const fadeMat = new THREE.MeshBasicMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending,
  blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.SrcAlphaFactor });
const fadeScene = new THREE.Scene(), fadeCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
fadeScene.add(new THREE.Mesh(new THREE.PlaneGeometry(2, 2), fadeMat));

function init() {
  const canvas = document.createElement('canvas');
  canvas.className = 'gl-stage'; canvas.setAttribute('aria-hidden', 'true');
  document.body.append(canvas);
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, PHONE ? 1.5 : 2));
  renderer.toneMapping = THREE.NeutralToneMapping; // keeps whites white and product colours true
  renderer.toneMappingExposure = 1.05;
  renderer.setClearColor(0x000000, 0);
  // real soft shadows for the views that ask for them (desktop only: see studioLights in materials.js)
  if (!PHONE) { renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; } // soft-filtered PCF in three r18x
  const pmrem = new THREE.PMREMGenerator(renderer);
  env = pmrem.fromScene(new RoomEnvironment(), .03).texture; pmrem.dispose();
  // the canvas takes the window's exact size in px: CSS 100vh is not innerHeight on phones (address bar),
  // and any difference would stretch the drawing and shift every 3D box away from its DOM slot
  const size = () => { renderer.setSize(innerWidth, innerHeight, true); dirty = true; };
  size(); addEventListener('resize', size);
  addEventListener('scroll', () => { dirty = true; start(); }, { passive: true }); // start: with motion off nothing else asks for a frame
  document.addEventListener('visibilitychange', () => { if (!document.hidden) start(); });
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); views.forEach(v => v.onLost && v.onLost()); });
  prefs.on(() => { dirty = true; start(); });
  document.documentElement.classList.add('gl-on');
  addEventListener('resize', start);
}

function frame(now) {
  raf = 0;
  if (document.hidden) return;
  const dt = Math.min(.05, (now - (last || now)) / 1000); last = now;
  const moving = prefs.motion;
  if (moving || dirty) {
    dirty = false;   // cleared first, so a view that asks for another draw while rendering (the splat's re-sort) gets it
    renderer.setScissorTest(false); renderer.clear(); renderer.setScissorTest(true);
    const H = innerHeight;
    for (const v of views) {
      const r = v.el.getBoundingClientRect();
      if (r.width < 2 || r.height < 2 || r.bottom < 0 || r.top > H || v.el.offsetParent === null) { v.visible = false; continue; }
      v.visible = true;
      if (v.ready === false) continue;
      if (v.w !== r.width || v.h !== r.height) { v.w = r.width; v.h = r.height; if (v.camera.isPerspectiveCamera) { v.camera.aspect = r.width / r.height; v.camera.updateProjectionMatrix(); } v.resize && v.resize(r.width, r.height); }
      v.update && v.update(moving ? dt : 0, now / 1000, r);
      renderer.setViewport(r.left, H - r.bottom, r.width, r.height);
      renderer.setScissor(r.left, H - r.bottom, r.width, r.height);
      renderer.render(v.scene, v.camera);
      // the view fades with its section during the zoom transitions (motion/index.js sets section._fade)
      if (v.sec === undefined) v.sec = v.el.closest('.sheet');
      const f = v.sec && v.sec._fade != null ? v.sec._fade : 1;
      if (f < .995) { fadeMat.opacity = Math.max(0, f); renderer.autoClear = false; renderer.render(fadeScene, fadeCam); renderer.autoClear = true; }
    }
  }
  // nothing on screen: stop until the page scrolls (else it measures every view every frame for nothing)
  if (moving && views.size && [...views].some(v => v.visible)) start();
}
function start() { if (!raf && renderer) raf = requestAnimationFrame(frame); }

export const stage = {
  get ok() { return GL_OK; },
  get renderer() { if (!renderer) init(); return renderer; },
  add(view) {
    if (!renderer) init();
    view.scene.environment = env; views.add(view); dirty = true; start();
    // its shaders are prepared in the background and it is first drawn when they are done: preparing them in the
    // middle of a frame froze the scroll for over a second where the models come into view
    view.ready = false; const ok = () => { view.ready = true; dirty = true; start(); };
    renderer.compileAsync(view.scene, view.camera).then(ok, ok);
    return () => { views.delete(view); dirty = true; start(); };
  },
  invalidate() { dirty = true; start(); },
};
