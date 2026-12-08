// The depth world: a 3D space behind the whole page, drawn on its own transparent canvas between the page and the sky.
//   · scrolling flies the camera forward through it (zoom in); at every section boundary the camera pulls a quick
//     dolly-zoom out and back in, with a slight roll, so moving between sections feels like a camera move
//   · what an AI engineer works with floats on both sides of the text (gl/domain.js), with pinned sticky notes between
//   · depth: far objects fade out, drifting dust (Sparkles), a light handheld sway (CameraShake), damped camera moves
//     (maath), and chromatic aberration that grows with the scroll speed
//   · lights off, the objects are lit by one warm lamp, with a little cool light from the far side to keep their edges
// Phones get a lighter version (fewer objects, no post-processing). It pauses while the full-screen project scene
// covers the screen, and when the tab is hidden.
import { t as tr } from '../i18n.js';
import * as THREE from 'three';
import { EffectComposer, RenderPass, EffectPass, ChromaticAberrationEffect, ToneMappingEffect, ToneMappingMode } from 'postprocessing';
import { Sparkles, CameraShake } from '@pmndrs/vanilla';
import { easing } from 'maath';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { ORANGE } from './materials.js';
import { buildDomain, DOMAIN } from './domain.js';
import { buildNote, NOTE } from './notes.js';
import { PHONE } from './support.js';
import { prefs } from '../prefs.js';
import { theme } from '../theme.js';

const PALETTE = [0x3b6fd6, ORANGE, 0x23a88e, 0xe2a21b, 0xd23f34, 0x2f9fc4]; // no purple: see walls.js
const NOTES = [NOTE.canary, NOTE.apricot, NOTE.mint, NOTE.sky, NOTE.pink];
const WORDS = [['RAG', 'Answers that name their source.'], ['QLoRA', 'Valid outputs: 20/80 to 80/80.'], ['Agents', 'Typed contracts, a human in the loop.'], ['Drift', 'Caught before the labels arrive.'], ['Speech', 'English, French, Tunisian Derja.'], ['January 2027', 'Six months. One team.']];

// Far objects fade out, whatever is behind the canvas. This scene's fog is marked FogExp2 (the project scene uses plain Fog,
// so it is not touched): instead of mixing in a colour, it takes away opacity. (On computers the picture still has to be
// converted for the screen after this, which would brighten anything half faded, so there the colour fades faster.)
THREE.ShaderChunk.fog_fragment = THREE.ShaderChunk.fog_fragment.replace('#ifdef USE_FOG', `#if defined( USE_FOG ) && defined( FOG_EXP2 )
  float fadeFar = 1. - smoothstep( ${PHONE ? '8.5' : '10.5'}, 17., vFogDepth );
  #ifdef OPAQUE
    gl_FragColor *= vec4( vec3( ${PHONE ? 'fadeFar' : 'pow( fadeFar, 2.2 )'} ), fadeFar );
  #else
    gl_FragColor.a *= ${PHONE ? 'fadeFar' : 'fadeFar * fadeFar'};
  #endif
#elif defined( USE_FOG )`);

export function createWorld() {
  let s = 13; const rnd = () => (s = s * 16807 % 2147483647) / 2147483647, pick = a => a[Math.floor(rnd() * a.length)];
  const canvas = document.createElement('canvas'); canvas.className = 'world-canvas'; canvas.setAttribute('aria-hidden', 'true');
  document.body.prepend(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: PHONE, stencil: false, depth: PHONE, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 0);
  renderer.debug.checkShaderErrors = import.meta.env.DEV; // the check makes the page wait for the graphics card
  // drawn at plain screen resolution with smoothed edges, and nothing heavier: ambient occlusion and refraction made it
  // the site's biggest GPU cost (24-38 ms a frame on an integrated GPU; see the 2026-12-03 measurements)
  renderer.setPixelRatio(1);
  if (PHONE) { renderer.toneMapping = THREE.NeutralToneMapping; }
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2(0x000000, .05); // see fog_fragment above
  const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(new RoomEnvironment(), .03).texture; pmrem.dispose();
  const key = new THREE.DirectionalLight(0xffffff, 1.6), left = new THREE.DirectionalLight(0xffe8dc, .7), right = new THREE.DirectionalLight(0xffffff, 0), hemi = new THREE.HemisphereLight(0xffffff, 0xd8d2c8, .5);
  key.position.set(3, 5, 4); left.position.set(-5, 2, 1.5); right.position.set(5, -1, 2); scene.add(key, left, right, hemi);
  function light() {
    const d = theme.dark;
    scene.environmentIntensity = d ? .7 : .55; key.intensity = d ? 1.3 : 1.15; hemi.intensity = d ? .35 : .2;
    left.color.set(d ? 0x9fd8d0 : 0xffe8dc); left.intensity = d ? .9 : .35; left.position.set(d ? -5 : -4, d ? 2 : 3, d ? 1.5 : -3);
    right.color.set(0xffb262); right.intensity = d ? 2.6 : 0; right.position.set(4, 4, 2.5);
  }
  light();
  const camera = new THREE.PerspectiveCamera(42, innerWidth / innerHeight, .1, 60);

  /* ---------- objects along the path ---------- */
  const L = 150, items = [];
  // every kind appears once before any repeats, so each screen shows different things
  const shuffle = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  const bag = list => { let b = []; return () => (b.length ? b : b = shuffle([...list])).pop(); };
  const nextKind = bag(DOMAIN), nextNote = bag(WORDS), nextColor = bag(PALETTE);
  const count = PHONE ? 26 : 50;
  function add(obj, x, y, z, side, { tick = null, spin = false, size = 1, calm = 1 } = {}) {
    // each one faces the reader, turned a little toward the middle, and sways; only the cubes turn all the way round
    const g = new THREE.Group(); obj.position.set(0, 0, 0); obj.rotation.set(0, 0, 0); g.add(obj); scene.add(g);
    g.position.set(x, y, z); g.scale.setScalar(size);
    g.rotation.set(.12 + (rnd() - .5) * .3, -side * (.25 + rnd() * .25), (rnd() - .5) * .3 * calm);
    items.push({ obj: g, tick, spin: spin ? (rnd() < .5 ? -.35 : .35) : 0, rx: g.rotation.x, ry: g.rotation.y, home: g.position.clone(), ph: rnd() * 6 });
  }
  // the opening screen: placed by hand in the empty corners round the name and the portrait. x, y = where on the screen
  // (−1 … 1), as seen from the opening shot (the camera stands back and wide: see the beat in update())
  const thing = (kind, color, x, y, size) => { const d = 11.2, hh = d * Math.tan(30 * Math.PI / 180), { obj, tick, spin } = buildDomain(kind, color); add(obj, x * hh * camera.aspect, y * hh + .3, 2.2 - d, Math.sign(x), { tick, spin, size, calm: .5 }); };
  if (!PHONE) (innerWidth < 1100 // tablets: the text runs under the portrait, so they sit on either side of it
    ? [['net', 0xe2a21b, -.7, .16, 1.1], ['robot', ORANGE, .72, .06, 1.1]]
    : [['net', 0xe2a21b, camera.aspect < 1.65 ? -.17 : -.23, .6, 1.8], ['chip', 0x3b6fd6, -.8, -.74, 1.75], ['robot', ORANGE, camera.aspect < 1.65 ? .84 : .76, -.54, 1.6], ['attention', 0x3b6fd6, .66, -.9, 1.5]]).forEach(o => thing(...o));
  // the rest of the way: down both sides, clear of the middle of the page
  const near = PHONE ? .34 : 1; // a phone's screen is a narrow strip of this space
  for (let i = 0; i < count; i++) {
    // more of them on the right: headings and text start on the left, so there they keep to the lower half
    const side = i % 5 < 3 ? 1 : -1, z = (PHONE ? -6 : -19) - (i / count) * L - rnd() * 2.2, x = side * (5.3 + rnd() * 2.6) * near, y = side > 0 || PHONE ? -2.4 + rnd() * 4.8 : -2.9 + rnd() * 2.1;
    if (i % 6 === 4) { const [t, b] = nextNote(); add(buildNote(tr(t), tr(b), pick(NOTES), 1), x, y, z, side, { size: 1.1 + rnd() * .3 }); }
    else { const { obj, tick, spin } = buildDomain(nextKind(), nextColor()); add(obj, x, y, z, side, { tick, spin, size: (1.15 + rnd() * .4) * (PHONE ? .6 : 1) }); }
  }
  const dust = new Sparkles({ count: PHONE ? 40 : 90, scale: [16, 9, 40], size: 3, speed: .25, opacity: .55, noise: .6, color: new THREE.Color(0xd09a6a) });
  dust.setPixelRatio(renderer.getPixelRatio()); dust.visible = theme.dark; scene.add(dust); // dust in the lamplight: only shows against the dark

  /* ---------- effects ---------- */
  // (no depth of field: the fog already melts far objects into the page, and it was this canvas's biggest cost)
  let composer = null, ca = null;
  if (!PHONE) {
    composer = new EffectComposer(renderer, { frameBufferType: THREE.HalfFloatType, multisampling: 4 });
    composer.addPass(new RenderPass(scene, camera));
    ca = new ChromaticAberrationEffect({ offset: new THREE.Vector2(), radialModulation: true, modulationOffset: .3 });
    composer.addPass(new EffectPass(camera, ca,
      new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL })));
  }
  const shake = new CameraShake(camera); Object.assign(shake, { maxYaw: .012, maxPitch: .01, maxRoll: .01, yawFrequency: .08, pitchFrequency: .08, rollFrequency: .06, intensity: 1 });

  /* ---------- section beats: where each section starts along the scroll ---------- */
  let beats = [], maxScroll = 1;
  function measure() {
    maxScroll = Math.max(1, document.documentElement.scrollHeight - innerHeight);
    // layout positions (offsetTop ignores the sections' own camera transforms); pinned sections start at their spacer
    const docTop = el => { let y = 0; for (; el; el = el.offsetParent) y += el.offsetTop; return y; };
    beats = [...document.querySelectorAll('main section:not(#s01, #about)')].filter(s => s.offsetHeight > 0 && (s.parentElement.tagName === 'MAIN' || s.parentElement.classList.contains('pin-spacer')))
      .map(s => docTop(s.parentElement.classList.contains('pin-spacer') ? s.parentElement : s) / maxScroll)
      .filter(b => b > .01);
    beats.unshift(0); // the page opens on the pulled-back shot that the first objects were placed for
  }
  function resize() {
    camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    renderer.setSize(innerWidth, innerHeight, false); if (composer) composer.setSize(innerWidth, innerHeight);
    measure(); dirty = true; loop();
  }

  /* ---------- the frame ---------- */
  const aim = { x: 0, y: 0 }, goal = new THREE.Vector3(), look = new THREE.Vector3(), lookGoal = new THREE.Vector3(), lastZ = { v: 0 };
  let active = 0; // last time the visitor scrolled or moved the pointer: when idle, the drift is drawn at half rate
  addEventListener('pointermove', e => { aim.x = e.clientX / innerWidth - .5; aim.y = e.clientY / innerHeight - .5; active = performance.now(); }, { passive: true });
  let raf = 0, last = 0, dirty = true, t = 0, fov = 42, roll = 0, odd = false;
  // the full-screen project scene covers this canvas: only measured while that scene is on screen at all
  const ch = document.querySelector('.chapters'); let chNear = false;
  if (ch) new IntersectionObserver(([e]) => { chNear = e.isIntersecting; dirty = true; loop(); }).observe(ch);
  const covered = () => { if (!chNear || !ch.offsetParent) return false; const r = ch.getBoundingClientRect(); return (r.top <= 70 && r.bottom >= innerHeight - 2) || (r.top > 70 && r.top < innerHeight * .85); }; // (or is sliding over About: one 3D scene at a time)
  function update(dt) {
    const p = Math.min(1, Math.max(0, scrollY / maxScroll));
    // the nearest section boundary: the camera zooms out as it approaches, then back in, rolling a little
    let beat = 0, sign = 1;
    beats.forEach((b, i) => { const d = Math.abs(p - b) / .035; if (d < 1) { const k = 1 - d; if (k * k > beat) { beat = k * k; sign = i % 2 ? 1 : -1; } } });
    goal.set(aim.x * .9 + Math.sin(p * 18) * .5, -aim.y * .5 + Math.cos(p * 13) * .35, -p * L + beat * 2.2);
    lookGoal.set(goal.x * .35, goal.y * .4, goal.z - 12);
    if (dt) { easing.damp3(camera.position, goal, .22, dt); easing.damp3(look, lookGoal, .3, dt); fov += (42 + beat * 18 - fov) * Math.min(1, dt * 6); roll += (sign * beat * .07 - roll) * Math.min(1, dt * 5); }
    else { camera.position.copy(goal); look.copy(lookGoal); fov = 42 + beat * 18; roll = sign * beat * .07; }
    camera.fov = fov; camera.updateProjectionMatrix();
    camera.lookAt(look); camera.rotateZ(roll);
    if (dt) { shake.updateInitialRotation(); shake.update(dt, t); }
    // only what is near the camera is drawn
    const cz = camera.position.z;
    items.forEach(it => {
      const o = it.obj, on = o.position.z < cz + 4 && o.position.z > cz - 18; o.visible = on; if (!on) return;
      if (dt) {
        o.rotation.y = it.spin ? o.rotation.y + it.spin * dt : it.ry + Math.sin(t * .42 + it.ph) * .3;
        o.rotation.x = it.rx + Math.sin(t * .33 + it.ph * 2) * .1; o.position.y = it.home.y + Math.sin(t * .6 + it.ph) * .18;
      }
      if (it.tick) it.tick(dt, t);
    });
    dust.position.set(camera.position.x, 0, cz - 18); dust.update(t);
    // fast scrolling streaks
    const speed = dt ? Math.abs(cz - lastZ.v) / dt : 0; lastZ.v = cz;
    if (ca) { const k = Math.min(.005, speed * .00035); ca.offset.set(k, k * .6); }
  }
  function render() {
    if (composer) composer.render(); else renderer.render(scene, camera);
  }
  function tick(ms) {
    raf = 0;
    if (document.hidden) { last = 0; return; }
    const live = prefs.motion;
    if (live && !dirty && ms - active > 1500 && (odd = !odd)) { loop(); return; } // idle: every other frame
    const dt = last ? Math.min(.05, (ms - last) / 1000) : 0; last = ms;
    if (!covered() && (live || dirty)) { t += dt; update(live ? dt : 0); render(); dirty = false; }
    if (live) loop();
  }
  function loop() { if (!raf) raf = requestAnimationFrame(tick); }

  let w0 = innerWidth; addEventListener('resize', () => { if (PHONE && innerWidth === w0) return; w0 = innerWidth; resize(); }); // not when a phone's address bar slides
  addEventListener('scroll', () => { dirty = true; active = performance.now(); loop(); }, { passive: true });
  document.addEventListener('visibilitychange', loop);
  prefs.on(() => { dirty = true; last = 0; loop(); });
  theme.on(() => { light(); dust.visible = theme.dark; dirty = true; loop(); });
  import('gsap/ScrollTrigger').then(({ ScrollTrigger }) => ScrollTrigger.addEventListener('refresh', () => { measure(); dirty = true; loop(); }));
  document.documentElement.classList.add('world-on');
  resize();
  // every material is prepared now, in the background: doing it as each object first floats into view made the scroll catch
  items.forEach(it => { it.obj.visible = true; });
  if (composer) renderer.setRenderTarget(composer.inputBuffer);
  const ready = renderer.compileAsync(scene, camera); renderer.setRenderTarget(null);
  ready.catch(() => {}); dirty = true; loop();
  return { measure };
}
