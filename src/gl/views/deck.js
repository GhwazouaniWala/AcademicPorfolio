// Selected work, full screen: a cinematic scene with its own renderer.
//   · the project cards lie on an endless studio table that fades into the backdrop
//   · bird's-eye to open; then the camera stays in front and the cards do the moving: each one gets up, shows its proof,
//     turns itself over, walks through its diagram, and lies down while the next one gets up; bird's-eye to close
//   · moving cards bend like paper (cardprint.js flex)
// One clock drives everything. set(x) says where the scroll is; `cur` follows it on a damped spring with a speed limit,
// and the cards, the camera and (through onState) the text beside them are all worked out from `cur`, so they can't
// drift apart. The timeline is in src/sections/deckphase.js.
import * as THREE from 'three';
import { EffectComposer, RenderPass, EffectPass, VignetteEffect, ToneMappingEffect, ToneMappingMode } from 'postprocessing';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { M, ORANGE, studioLights, contactShadow } from '../materials.js';
import { buildPin } from '../notes.js';
import { buildProof } from '../cardproof.js';
import { spring } from '../../motion/spring.js';
import { sound } from '../../sound.js';
import { prefs } from '../../prefs.js';
import { theme, roomColor } from '../../theme.js';
import { PHONE } from '../support.js';
import { PH, FLIPS, INTRO, OUTRO, clamp, smooth, proofOf, changeStart, changeEnd, stepOf } from '../../sections/deckphase.js';
import { W, H, T, PW, PHt, TW, TH, FH, FB, FM, IMG, canvasTex, drawFront, drawBack, layoutBack, cardBody, flex } from '../cardprint.js';

const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
const mix = (a, b, t) => a + (b - a) * t;
const PI = Math.PI, MAX_SPEED = .6; // projects per second, however fast the scroll goes
const LEAD = .045; // the text starts changing a touch before the middle of a hand-over: its roll takes most of a second
let seed = 9; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;

export function createDeck(el, systems, { onOpen, onState } = {}) {
  const N = systems.length;

  /* ---------- renderer, scene ---------- */
  const canvas = document.createElement('canvas'); canvas.className = 'deck-canvas'; canvas.setAttribute('aria-hidden', 'true'); el.prepend(canvas);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: PHONE, stencil: false, depth: PHONE, powerPreference: 'high-performance' });
  // phones draw straight to the screen, sharp and with smoothed edges (cheap on their chips, where passes are not)
  let ratio = Math.min(devicePixelRatio, PHONE ? 1.75 : 1.25); renderer.setPixelRatio(ratio);
  if (PHONE) renderer.toneMapping = THREE.NeutralToneMapping;
  const scene = new THREE.Scene(); scene.background = new THREE.Color(roomColor()); scene.fog = new THREE.Fog(roomColor(), 16, 38);
  const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(new RoomEnvironment(), .03).texture; pmrem.dispose();
  const camera = new THREE.PerspectiveCamera(32, 1, .1, 90);
  studioLights(scene, 1.05);
  const room = new THREE.DirectionalLight(0xffffff, .32); room.position.set(-4, 4.5, 4); scene.add(room); // each project's own colour in the room
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), new THREE.MeshStandardMaterial({ color: roomColor(), roughness: .95, metalness: 0 }));
  floor.rotation.x = -PI / 2; scene.add(floor);

  const composer = PHONE ? null : new EffectComposer(renderer, { multisampling: PHONE ? 0 : 2, frameBufferType: THREE.HalfFloatType });
  if (composer) composer.addPass(new RenderPass(scene, camera));
  // (no ambient occlusion, depth of field or bloom: the contact shadows and the fog do their job at a fraction of the
  // cost; no chromatic aberration either: it put coloured fringes on the cards' print whenever they moved)
  if (composer) composer.addPass(new EffectPass(camera, new VignetteEffect({ offset: .32, darkness: .28 }), new ToneMappingEffect({ mode: ToneMappingMode.NEUTRAL })));

  const draw = dt => composer ? composer.render(dt) : renderer.render(scene, camera);

  /* ---------- the cards ---------- */
  const body = cardBody(), sheet = new THREE.PlaneGeometry(PW, PHt, 10, 28);
  const cards = systems.map((sys, i) => {
    const g = new THREE.Group(); scene.add(g);
    const U = { bow: { value: 0 }, tw: { value: 0 } };
    const edge = M.softTouch(sys.color).clone(); edge.color.multiplyScalar(.6); edge.sheen = .2; g.add(new THREE.Mesh(body, flex(edge, U)));
    const front = canvasTex(), back = canvasTex(); back.nodes = layoutBack(sys); back.by = Object.fromEntries(back.nodes.map(o => [o.n.id, o]));
    const fm = flex(new THREE.MeshBasicMaterial({ map: front.tex }), U), bm = flex(new THREE.MeshBasicMaterial({ map: back.tex }), U, -1);
    const fp = new THREE.Mesh(sheet, fm); fp.position.z = T / 2 + .002; g.add(fp);
    const anchor = new THREE.Group(); anchor.rotation.y = PI; anchor.position.z = -T / 2 - .002; g.add(anchor);
    anchor.add(new THREE.Mesh(sheet, bm));
    const pin = buildPin(ORANGE); pin.visible = false; pin.scale.setScalar(1.6); anchor.add(pin);
    const proof = buildProof(sys, U); g.add(proof.group);
    const shadow = contactShadow(W * 1.45, H * 1.3, .5); shadow.position.y = .002; scene.add(shadow);
    return { i, sys, g, U, anchor, front, back, fm, bm, pin, proof, shadow, img: null, film: null, k: -1, col: new THREE.Color(sys.color), yaw: (rnd() - .5) * .14, lift: 0,
      px: spring(0, { k: 150, c: 17 }), py: spring(0, { k: 150, c: 17 }), seated: false,
      bow: spring(0, { k: 70, c: 8 }), tw: spring(0, { k: 70, c: 8 }), was: V(), wasYaw: 0, p0: V(), q0: new THREE.Quaternion(), l0: 0 };
  });
  const reprint = () => { cards.forEach(cd => { drawFront(cd.front, cd.sys, cd.i, N, cd.proof, cd.img); drawBack(cd.back, cd.sys, cd.k); cd.proof.redraw(); }); dirty = true; loop(); };
  if (document.fonts) Promise.all([`700 80px ${FH}`, `500 20px ${FM}`, `600 30px ${FB}`].map(f => document.fonts.load(f))).then(reprint).catch(() => {});
  // the real captures: the still is printed on the card; a recording then plays over it while that card is up
  cards.forEach(cd => {
    const s = cd.sys.shot; if (!s || !cd.sys.card || !cd.sys.card.proof || cd.sys.card.proof.kind === 'grid') return;
    const img = new Image(); img.onload = () => { cd.img = img; reprint(); }; img.src = s.src;
    if (s.video) cd.film = { src: s.video, v: null, mesh: null };
  });
  function film(cd, on) {
    const f = cd.film; if (!f) return;
    if (on && !f.v) {
      const v = f.v = document.createElement('video'); Object.assign(v, { muted: true, loop: true, playsInline: true, preload: 'auto', src: f.src });
      const r = document.createElement('canvas'); r.width = IMG.w; r.height = IMG.h; const g = r.getContext('2d'); g.fillStyle = '#000'; g.fillRect(0, 0, r.width, r.height); g.fillStyle = '#fff'; g.beginPath(); g.roundRect(1, 1, r.width - 2, r.height - 2, 14); g.fill();
      const tex = new THREE.VideoTexture(v); tex.colorSpace = THREE.SRGBColorSpace;
      f.mesh = new THREE.Mesh(new THREE.PlaneGeometry(IMG.w / TW * PW, IMG.h / TH * PHt, 8, 6).translate(((IMG.x + IMG.w / 2) / TW - .5) * PW, (.5 - (IMG.y + IMG.h / 2) / TH) * PHt, T / 2 + .006),
        flex(new THREE.MeshBasicMaterial({ map: tex, alphaMap: new THREE.CanvasTexture(r), transparent: true }), cd.U));
      f.mesh.visible = false; cd.g.add(f.mesh); v.addEventListener('playing', () => { f.mesh.visible = true; }, { once: true });
    }
    if (f.v && on === f.v.paused) { if (on) f.v.play().catch(() => {}); else f.v.pause(); }
  }

  /* ---------- where things are, for this screen's shape ---------- */
  const Y = V(0, 1, 0), AX = V(1, 0, 0), AZ = V(0, 0, 1);
  const qa = new THREE.Quaternion(), qb = new THREE.Quaternion(), eu = new THREE.Euler();
  const P = V(0, 1.7, 1.6), slots = [], bird = { pos: V(), tgt: V() }, off = V();
  let dF = 7, dN = 2, dS = 3, wide = true, tan = .57;
  function frame(w, h) {
    camera.aspect = w / h; camera.updateProjectionMatrix();
    wide = camera.aspect >= 1.15; tan = 2 * Math.tan(camera.fov * PI / 360);
    dF = Math.max(H / (wide ? .79 : .45) / tan, W / (wide ? .727 : .86) / (tan * camera.aspect));  // the card standing, filling most of the frame
    dN = Math.max(1.0 / tan, (wide ? 1.35 : W / .94) / (tan * camera.aspect)); // (phones: the whole width of the card)                   // one stage of the diagram, its name large
    dS = W / (.5 * tan * camera.aspect);                                       // wide screens: the card's width in half the frame, clear of the text
    slots.length = 0;
    // wide: a row behind the standing card, kept to the right so it stays clear of the text
    const mid = wide ? 1 : 0;
    for (let i = 0; i < N; i++) slots.push(wide ? V(mid + (i - (N - 1) / 2) * 2.3, T / 2, -1.2) : V(i === N - 1 && N % 2 ? 0 : ((i % 2) - .5) * 2.5, T / 2, -2.4 + Math.floor(i / 2) * 3.2));
    // bird's-eye: high over the table, every card in view, under the section's title
    const rowW = wide ? N * 2.3 + 1.4 : 5.6, rowD = wide ? 4.3 : 8.4, d = Math.max(rowD * 1.3 / tan, rowW * 1.12 / (tan * camera.aspect));
    bird.tgt.set(wide ? mid - .06 * d * tan * camera.aspect : 0, 0, (wide ? -1.2 : -.8) - d * tan * (wide ? .12 : .1));
    bird.pos.copy(V(0, .92, .4).normalize().multiplyScalar(d)).add(bird.tgt);
    // wide screens: the standing card sits right of centre, leaving the left of the frame to the text
    off.set(wide ? -Math.min(1.3, dF * tan * camera.aspect * .19) : 0, wide ? -.1 : -.32, 0);
    dirty = true;
  }

  /* ---------- what is happening at x ---------- */
  // { a, b, t }: the hand-over from card a to card b, t of the way (a = −1 or b = N: the table, seen from above)
  // { i, c }:    card i is up, c of the way through its project        { table }: nothing is up
  function resolve(x) {
    for (let j = 0; j <= N; j++) { const s = changeStart(j), e = changeEnd(j, N); if (x > s && x < e) return { a: j - 1, b: j, t: (x - s) / (e - s) }; }
    if (x < 0 || x >= N) return { table: true };
    const i = Math.floor(x); return { i, c: x - i };
  }

  /* ---------- poses ---------- */
  const flat = (cd, q) => q.setFromAxisAngle(Y, cd.yaw).multiply(qb.setFromAxisAngle(AX, -PI / 2));
  // off the table: yaw (which side it shows), pitch (0 up … −90° lying face up), `e` of the way from the table to its place
  function place(cd, e, yaw, pitch, ax, ay, az) {
    const s = slots[cd.i], arc = Math.sin(PI * e), up = Math.cos(pitch);
    cd.g.position.set(mix(s.x, P.x, e) + ax * arc, s.y + up * (P.y - s.y) + ay * arc, mix(s.z, P.z, e) + az * arc); // hinged to the table, so it never dips through it
    cd.g.quaternion.setFromAxisAngle(Y, yaw).multiply(qa.setFromAxisAngle(AX, pitch)).multiply(qb.setFromAxisAngle(AZ, -.02 * e));
    cd.lift = e;
  }
  function pose(cd, S) {
    const j = cd.i, g = cd.g;
    if (j === S.i) place(cd, 1, PI * smooth(clamp((S.c - PH.flip) / (PH.back - PH.flip))), 0, 0, 0, .35); // up; it turns itself over
    else if (j === S.a) { // lying down: it carries on turning, back to its front, and settles face up in its place, behind
      const u = S.b === N ? S.t : clamp(S.t / .86), e = smooth(u);
      place(cd, 1 - e, mix(FLIPS ? PI : 2 * PI, 2 * PI + cd.yaw, e), -PI / 2 * smooth(clamp((u - .1) / .9)), -.3, .1, -.5);
    } else if (j === S.b) { // getting up, from behind, while the one before lies down
      const u = S.a < 0 ? S.t : clamp((S.t - .14) / .86), e = smooth(u);
      place(cd, e, mix(cd.yaw, 0, e) - Math.sin(PI * e) * .45, -PI / 2 * (1 - smooth(clamp(u / .92))), .3, .2, .45);
    } else {
      g.position.copy(slots[j]); flat(cd, g.quaternion); cd.lift = 0;
      const a = 1 - smooth(clamp((arrived - j * .16) / (1 - (N - 1) * .16))); // dealt onto the table as the scene slides in
      if (a > 0 && S.table) { g.position.y += a * 3.2; g.position.z -= a * 2; g.position.x += a * (1.5 + j * .5); g.quaternion.premultiply(qa.setFromAxisAngle(Y, -a * 1.6)); }
    }
  }
  // a jump (buttons, dots): every card goes straight from wherever it is to where it should be
  function poseTrip(cd, tr) {
    const j = cd.i, up = j === tr.b, u = up ? clamp((tr.t - .14) / .86) : clamp(tr.t / .86), e = smooth(u), s = up ? P : slots[j];
    cd.lift = mix(cd.l0, up ? 1 : 0, e);
    const arc = Math.sin(PI * e) * Math.min(1, Math.abs(cd.l0 - (up ? 1 : 0)) + cd.p0.distanceTo(s) * .1);
    cd.g.position.lerpVectors(cd.p0, s, e); cd.g.position.y += arc * .35; cd.g.position.z += arc * (up ? .45 : -.4);
    if (up) qa.identity(); else flat(cd, qa);
    cd.g.quaternion.slerpQuaternions(cd.q0, qa, e);
    eu.setFromQuaternion(cd.g.quaternion, 'YXZ'); cd.g.position.y = Math.max(cd.g.position.y, Math.abs(Math.cos(eu.x)) * H / 2 + T / 2); // never through the table
  }
  const nrm = V();
  function finish(cd, S, dt) {
    const g = cd.g, j = cd.i, lift = cd.lift, back = j === S.i ? clamp((S.c - PH.flip) / (PH.back - PH.flip)) : 0;
    // paper flex: from how fast it is really moving and turning, on a loose spring, so it wobbles once and settles
    const yaw = eu.setFromQuaternion(g.quaternion, 'YXZ').y;
    if (dt) {
      let dy = yaw - cd.wasYaw; if (dy > PI) dy -= 2 * PI; if (dy < -PI) dy += 2 * PI;
      nrm.set(0, 0, 1).applyQuaternion(g.quaternion);
      const v = nrm.x * (g.position.x - cd.was.x) + nrm.y * (g.position.y - cd.was.y) + nrm.z * (g.position.z - cd.was.z);
      cd.U.bow.value = cd.bow.step(THREE.MathUtils.clamp(-v / dt * .026, -.06, .06), dt);
      cd.U.tw.value = cd.tw.step(THREE.MathUtils.clamp(dy / dt * .05, -.13, .13), dt);
    } else { cd.bow.set(0); cd.tw.set(0); cd.U.bow.value = cd.U.tw.value = 0; }
    cd.was.copy(g.position); cd.wasYaw = yaw;
    // off the table it floats a little and leans toward the pointer (less once its diagram is being read)
    if (lift > 0) {
      g.position.y += Math.sin(now * .9) * .03 * lift;
      const w = lift * (1 - .75 * back);
      eu.set(aim.y.x * .14 * w, aim.x.x * .24 * w, 0, 'XYZ'); g.quaternion.premultiply(qa.setFromEuler(eu));
    }
    cd.shadow.position.set(g.position.x, .002, g.position.z); cd.shadow.material.opacity = .5 * (1 - lift * .8);
    // cards that aren't up step back into the room's half-light, unless we are looking down at all of them
    const dim = mix(mix(theme.dark ? .5 : .84, 1, over), 1, smooth(lift)); cd.fm.color.setScalar(dim); cd.bm.color.setScalar(dim);

    // the proof on the front, and the recording, while it can be seen
    cd.proof.update(S.trip ? (j < S.b ? 1 : 0) : proofOf(cur - j), now, prefs.motion);
    if (cd.film) film(cd, prefs.motion && visible && lift > .5 && back < .6);

    // the diagram on the back (the current step's stages lit) and the push pin, which hops to the step's first stage;
    // the last step stays lit while the card lies back down
    const k = j === S.i ? (S.c >= PH.deal ? cd.sys.steps.length - 1 : stepOf(cd.sys, S.c)) : j === S.a && !S.trip ? cd.sys.steps.length - 1 : S.trip ? cd.k : -1;
    if (k !== cd.k) { cd.k = k; drawBack(cd.back, cd.sys, k); }
    if (j === S.i && k >= 0) {
      const o = cd.back.by[cd.sys.steps[k].nodes[0]], tx = (o.x / TW - .5) * PW, ty = (.5 - (o.y - o.h / 2) / TH) * PHt;
      if (!cd.pin.visible) { cd.px.set(tx); cd.py.set(ty); cd.pin.position.z = .2; }
      cd.pin.visible = true;
      const x = dt ? cd.px.step(tx, dt) : (cd.px.set(tx), tx), y = dt ? cd.py.step(ty, dt) : (cd.py.set(ty), ty);
      const far = Math.min(1, Math.hypot(tx - x, ty - y) * 4);
      cd.pin.position.x = x; cd.pin.position.y = y;
      cd.pin.position.z += ((.01 + .16 * far) - cd.pin.position.z) * (dt ? Math.min(1, dt * 14) : 1);
      if (far < .03 && cd.pin.position.z < .03 && !cd.seated) { cd.seated = true; if (dt) sound.pin(); }
      if (far > .3) cd.seated = false;
    } else { cd.pin.visible = false; cd.seated = false; }
  }

  /* ---------- the camera's shot for this moment ---------- */
  const gPos = V(), gTgt = V(), tA = V(), pA = V(), tB = V(), pB = V(), rel = V();
  function frontShot(push, outT, outP) { outT.copy(P).add(off); outP.copy(outT).add(rel.set(0, .3, dF * (1 - .06 * push))); }
  // one step on the diagram: frame its group of stages. Wide screens keep the whole card width in view, right of centre
  // and clear of the text, so moving between steps is a calm pan up or down; phones keep the whole card width too, centred.
  // Measured on the card standing still (not its float or lean), so the camera never wobbles with it.
  function stepShot(cd, k, outT, outP) {
    const s = cd.sys.steps[Math.max(0, Math.min(cd.sys.steps.length - 1, k))];
    let x0 = TW, x1 = 0, y0 = TH, y1 = 0;
    s.nodes.forEach(id => { const o = cd.back.by[id]; if (!o) return; x0 = Math.min(x0, o.x - o.w / 2); x1 = Math.max(x1, o.x + o.w / 2); y0 = Math.min(y0, o.y - o.h / 2); y1 = Math.max(y1, o.y + o.h / 2); });
    const gw = (x1 - x0) / TW * PW, gh = (y1 - y0) / TH * PHt, gy = (.5 - (y0 + y1) / 2 / TH) * PHt;
    const d = Math.min(dF, Math.max(wide ? dS : dN, gh / ((wide ? .6 : .4) * tan), gw / ((wide ? .5 : .86) * tan * camera.aspect)));
    outT.set(P.x + (wide ? -d * tan * camera.aspect * .22 : 0), P.y + gy + (wide ? 0 : d * tan * .07), P.z + T / 2); // phones: lower, clear of the text above
    outP.copy(outT); outP.y += .12 * d / dN; outP.z += d;
  }
  function holdShot(i, c, outT, outP) {
    const cd = cards[i], n = cd.sys.steps.length;
    if (c < PH.flip) return frontShot(clamp((c - PH.in) / (PH.flip - PH.in)), outT, outP);
    if (c < PH.back) { // the card turns over; the camera closes in on the first step, drifting a little to one side and back for depth
      const t = smooth((c - PH.flip) / (PH.back - PH.flip)), th = -.34 * Math.sin(PI * t);
      frontShot(1, tA, pA); stepShot(cd, 0, tB, pB); outT.lerpVectors(tA, tB, t); outP.lerpVectors(pA, pB, t);
      rel.subVectors(outP, outT).applyAxisAngle(Y, th).multiplyScalar(1 + .06 * Math.sin(PI * t)); outP.copy(outT).add(rel); return;
    }
    // the steps: hold on each, then pan to the next one
    const s = clamp((c - PH.back) / (PH.deal - PH.back)) * n, k = Math.min(n - 1, Math.floor(s)), f = s - k, M2 = .28;
    const from = f < M2 && k > 0 ? k - 1 : k, to = f > 1 - M2 && k < n - 1 ? k + 1 : k, w = from < k ? smooth((f + M2) / (2 * M2)) : to > k ? smooth((f - 1 + M2) / (2 * M2)) : 0;
    stepShot(cd, from, outT, outP); if (from !== to) { stepShot(cd, to, tB, pB); outT.lerp(tB, w); outP.lerp(pB, w); }
  }
  function shot(S) {
    over = 0;
    if (S.table) { gTgt.copy(bird.tgt); gPos.copy(bird.pos).addScaledVector(rel.subVectors(bird.pos, bird.tgt), .22 * (1 - smooth(arrived))); over = 1; return; }
    if (S.i != null) { holdShot(S.i, S.c, gTgt, gPos); return; }
    const up = S.a < 0 && !S.trip, down = S.b < 0 || S.b >= N, e = smooth(S.t);
    if (S.trip) { tA.copy(S.t0); pA.copy(S.p0); over = S.o0 * (1 - e); }
    else if (up) { tA.copy(bird.tgt); pA.copy(bird.pos); over = 1 - e; }
    else if (FLIPS) stepShot(cards[S.a], 99, tA, pA); else frontShot(1, tA, pA);
    if (down) { gTgt.copy(bird.tgt); gPos.copy(bird.pos); over = Math.max(over, e); } else frontShot(0, gTgt, gPos);
    gTgt.lerpVectors(tA, rel.copy(gTgt), e); gPos.lerpVectors(pA, rel.copy(gPos), e);
    // between two cards the camera only breathes: back a little and up a little, to see the one lie down and the other get up
    if (!up && !down) { const k = Math.sin(PI * e); rel.subVectors(gPos, gTgt).multiplyScalar(.14 * k); gPos.add(rel); gPos.y += .35 * k; }
  }

  /* ---------- pointer: lean toward it; click the standing card to explore it ---------- */
  const aim = { x: spring(0, { k: 60, c: 11 }), y: spring(0, { k: 60, c: 11 }) }, aimT = { x: 0, y: 0 };
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
  const hit = e => { const cd = cards[upCard]; if (!cd) return false; const r = el.getBoundingClientRect(); ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, camera); return ray.intersectObject(cd.g.children[0]).length > 0; };
  const onMove = e => { const r = el.getBoundingClientRect(); aimT.x = (e.clientX - r.left) / r.width - .5; aimT.y = (e.clientY - r.top) / r.height - .5; el.style.cursor = hit(e) ? 'pointer' : ''; };
  const onLeave = () => { aimT.x = aimT.y = 0; el.style.cursor = ''; };
  const onClick = e => { if (onOpen && hit(e)) onOpen(); };
  el.addEventListener('pointermove', onMove); el.addEventListener('pointerleave', onLeave); el.addEventListener('click', onClick);

  /* ---------- the clock ---------- */
  let arrived = 1, slow = 0, seen = 0;
  let tgt = 0, cur = 0, vel = 0, snap = true, direct = false, trip = null, upCard = -1, over = 0, now = 0, dirty = true;
  const cardOf = x => x < 0 ? -1 : x >= N ? N : Math.floor(x);
  // a jump to another card (a button, a dot, a long drag): no playing through everything in between; every card goes
  // straight to where it belongs
  function startTrip() {
    trip = { trip: true, a: -1, b: cardOf(tgt), t: 0, p0: gPos.clone(), t0: gTgt.clone(), o0: over, hud: cardOf(cur), hudC: cur - Math.floor(cur) };
    cards.forEach(cd => { cd.p0.copy(cd.g.position); cd.q0.copy(cd.g.quaternion); cd.l0 = cd.lift; });
  }
  function advance(dt) {
    if (snap || !dt) { cur = tgt; vel = 0; trip = null; snap = direct = false; return; }
    if (!trip && cardOf(tgt) !== cardOf(cur) && (direct || Math.abs(tgt - cur) > 1.25)) startTrip();
    direct = false;
    if (trip) {
      trip.t = Math.min(1, trip.t + dt / 1.5);
      if (trip.t >= 1) { cur = trip.b < 0 ? -INTRO : trip.b >= N ? N + OUTRO : trip.b + PH.in; vel = 0; trip = null; }
      return;
    }
    // a critically damped spring with a speed limit: it eases off the mark and into place, and never overshoots
    const st = .3, w = 2 / st, k = w * dt, ex = 1 / (1 + k + .48 * k * k + .235 * k * k * k);
    const ch = THREE.MathUtils.clamp(cur - tgt, -MAX_SPEED * st, MAX_SPEED * st), to = cur - ch, tmp = (vel + w * ch) * dt;
    vel = (vel - w * tmp) * ex; const out = to + (ch + tmp) * ex;
    if (tgt - cur > 0 === out > tgt) { cur = tgt; vel = 0; } else cur = out;
  }
  const colA = new THREE.Color(), colB = new THREE.Color(); let painted = false;
  function update(dt, t) {
    now = t;
    advance(dt);
    const S = trip || resolve(cur);
    if (dt) { aim.x.step(aimT.x, dt); aim.y.step(aimT.y, dt); } else { aim.x.set(aimT.x); aim.y.set(aimT.y); }
    shot(S);
    cards.forEach(cd => { if (S.trip) poseTrip(cd, S); else pose(cd, S); finish(cd, S, dt); });
    upCard = S.i != null ? S.i : -1;
    camera.position.copy(gPos); camera.lookAt(gTgt);
    camera.position.addScaledVector(rel.set(1, 0, 0).applyQuaternion(camera.quaternion), aim.x.x * .22).addScaledVector(rel.set(0, 1, 0).applyQuaternion(camera.quaternion), -aim.y.x * .12); // parallax
    // the room takes on the colour of the project that is up, crossing over during the hand-over
    const i = cardOf(trip ? tgt : cur), A = cards[Math.max(0, Math.min(N - 1, S.i ?? (S.a ?? i)))], B = cards[Math.max(0, Math.min(N - 1, S.i ?? (S.b ?? i)))];
    colA.copy(A.col); if (S.t) colA.lerp(B.col, smooth(S.t)); if (dt) room.color.lerp(colA, Math.min(1, dt * 5)); else room.color.copy(colA);
    // lights off: so do the table and the haze
    const at = over > .5 ? null : i >= 0 && i < N ? systems[S.t > .5 && S.b != null ? Math.min(N - 1, Math.max(0, S.b)) : Math.max(0, Math.min(N - 1, i))].id : null;
    colB.set(roomColor(at)); const q = dt && painted ? Math.min(1, dt * 3.5) : 1; painted = true;
    [scene.background, scene.fog.color].forEach(c => c.lerp(colB, q));
    if (!theme.dark) colB.multiplyScalar(.6); // the lamps lift the table: start it darker, so it comes out the colour of the wall
    floor.material.color.lerp(colB, q);
    if (onState) { // the text follows the picture
      if (trip) trip.t < .5 ? onState(trip.hud, trip.hudC) : onState(trip.b, trip.b >= 0 && trip.b < N ? PH.in : 0);
      else { const x = cur + LEAD, i = cardOf(x); onState(i, i === cardOf(cur) ? cur - Math.floor(cur) : 0); }
    }
  }

  let raf = 0, last = 0, visible = false;
  function loop() { if (!raf && visible) raf = requestAnimationFrame(tick); }
  function tick(ms) {
    raf = 0;
    if (!visible || document.hidden) { last = 0; return; }
    const dt = last ? Math.min(.05, (ms - last) / 1000) : 0; last = ms;
    // a device that can't keep up gets a slightly lower resolution, a step at a time, instead of a stutter
    if (dt && prefs.motion) {
      slow += dt; if (++seen === 50) {
        if (slow / seen > .024 && ratio > (PHONE ? 1.5 : 1)) { ratio = Math.max(PHONE ? 1.5 : 1, ratio - .25); renderer.setPixelRatio(ratio); if (composer) composer.setSize(el.clientWidth, el.clientHeight); }
        slow = seen = 0;
      }
    } else slow = seen = 0;
    const live = prefs.motion;
    if (live || dirty) { update(live ? dt : 0, ms / 1000); draw(live ? dt : 0); dirty = false; }
    if (live) loop();
  }
  const io = new IntersectionObserver(([e]) => { if (e.isIntersecting && !visible) snap = true; visible = e.isIntersecting; if (!visible) cards.forEach(cd => film(cd, false)); last = 0; loop(); }, { rootMargin: '120px 0px' });
  io.observe(el);
  const ro = new ResizeObserver(() => { const w = el.clientWidth, h = el.clientHeight; if (!w || !h) return; renderer.setSize(w, h, false); if (composer) composer.setSize(w, h); frame(w, h); snap = true; loop(); });
  ro.observe(el);
  document.addEventListener('visibilitychange', loop);
  prefs.on(() => { dirty = true; last = 0; loop(); });
  // lights off: the table and the haze take the colour of the project that is up (update() does the fading); the printed
  // cards stay paper
  theme.on(() => { painted = false; dirty = true; loop(); });
  frame(Math.max(1, el.clientWidth), Math.max(1, el.clientHeight)); reprint();
  // warm up: draw everything once, unseen, so no piece has to be prepared the first time it appears mid-scroll
  update(0, 0); const hidden = []; scene.traverse(o => { if (!o.visible) { hidden.push(o); o.visible = true; } o.userData.fc = o.frustumCulled; o.frustumCulled = false; });
  draw(0); scene.traverse(o => { o.frustumCulled = o.userData.fc; }); hidden.forEach(o => { o.visible = false; }); snap = true;

  return {
    set(x) { tgt = x; dirty = true; loop(); },
    arrive(a) { arrived = a; dirty = true; loop(); },
    /** the next set() may land on another card: go straight to it */
    direct() { direct = true; },
    dispose() {
      cancelAnimationFrame(raf); io.disconnect(); ro.disconnect();
      el.removeEventListener('pointermove', onMove); el.removeEventListener('pointerleave', onLeave); el.removeEventListener('click', onClick);
      scene.traverse(o => { if (o.geometry && !o.geometry.userData.cached) o.geometry.dispose(); });
      cards.forEach(cd => { film(cd, false); cd.front.tex.dispose(); cd.back.tex.dispose(); cd.fm.dispose(); cd.bm.dispose(); });
      if (composer) composer.dispose(); renderer.dispose(); canvas.remove();
    },
  };
}
