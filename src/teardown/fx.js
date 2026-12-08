import { t as tr, LANG } from '../i18n.js';
// Per-project effects for "Run the flow" (3D only). Each one shows a documented behaviour from the fact bank.
// Materials: LED light (orange), glass, ceramic, paper. Everything created here is removed by play('clear').
export function createFx(ctx) {
  const { THREE, gsap, scene, col, item, top, addTag, removeTags, frame } = ctx;
  let objs = [], tls = [], unframes = [];
  const keep = o => { scene.add(o); objs.push(o); return o; };
  const tl = o => { const t = gsap.timeline(o); tls.push(t); return t; };
  const onFrame = f => unframes.push(frame(f));
  const P = id => item(id).obj.position;
  const V = (x, y, z) => new THREE.Vector3(x, y, z);
  const up = V(0, 1, 0);

  // materials (own instances, so fades never touch shared ones)
  const led = () => new THREE.MeshStandardMaterial({ color: col.acc, emissive: col.acc, emissiveIntensity: 2.4, transparent: true });
  const glass = () => new THREE.MeshPhysicalMaterial({ color: 0xffffff, roughness: .05, transparent: true, opacity: .45, clearcoat: 1, envMapIntensity: 1.6, depthWrite: false });
  const ceramic = c => new THREE.MeshPhysicalMaterial({ color: c, roughness: .3, clearcoat: 1, transparent: true });
  const paperMat = () => new THREE.MeshPhysicalMaterial({ color: 0xfaf8f3, roughness: .9, transparent: true });
  const glow = (s = .32) => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64);
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), color: col.acc, transparent: true, depthWrite: false, opacity: .8 })); sp.scale.setScalar(s); return sp; };
  const orb = (r = .03) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 16, 12), led()); m.add(glow(r * 8)); return m; };
  const sheet = () => new THREE.Mesh(new THREE.BoxGeometry(.32, .012, .42), paperMat());
  const tube = (pts, r, mat) => { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, r, 10), m = new THREE.Mesh(g, mat); g.setDrawRange(0, 0); m.userData.total = g.index.count; return m; };
  const grow = (m, t, at, d = .8) => t.to({ k: 0 }, { k: 1, duration: d, ease: 'power2.out', onUpdate() { m.geometry.setDrawRange(0, Math.floor(this.targets()[0].k * m.userData.total / 3) * 3); } }, at);
  const beam = () => new THREE.Mesh(new THREE.CapsuleGeometry(.014, 1, 4, 10), led());
  const span = (m, a, b) => { const d = b.clone().sub(a), L = d.length(); m.visible = L > .02; m.position.copy(a).addScaledVector(d, .5); m.quaternion.setFromUnitVectors(up, d.normalize()); m.scale.set(1, Math.max(.01, L), 1); };
  const bump = (id, t, at, dy = -.06) => t.to(item(id), { fxY: dy, duration: .15, ease: 'power2.in', yoyo: true, repeat: 1 }, at);
  const tag = (text, at, cls) => addTag(text, at, cls);

  function clear() {
    tls.forEach(t => t.kill()); unframes.forEach(u => u());
    objs.forEach(o => { scene.remove(o); o.traverse(c => { if (c.geometry) c.geometry.dispose(); if (c.material) { if (c.material.map) c.material.map.dispose(); c.material.dispose(); } }); });
    removeTags(); objs = []; tls = []; unframes = [];
    ['claim', 'decide', 'report', 'fields', 'form'].forEach(id => { const it = item(id); if (it) it.fxY = 0; });
  }

  const FX = {
    /* ClaimShield: the claim splits into four paper sheets, one per parallel agent */
    dossier() {
      const t = tl(), from = P('claim');
      ['vision', 'ocr', 'rag', 'geo'].forEach((id, i) => {
        const s = keep(sheet()); s.position.set(from.x, from.y + .15, 0); const o = { k: 0 };
        t.to(o, { k: 1, duration: .8, ease: 'power1.inOut', onUpdate: () => { const to = P(id); s.position.set(from.x + (to.x - from.x) * o.k, from.y + .15 + (to.y - from.y) * o.k + Math.sin(o.k * Math.PI) * .45, 0); s.rotation.y = o.k * 1.2; s.rotation.z = Math.sin(o.k * Math.PI) * .3; } }, i * .08)
          .to(s.material, { opacity: 0, duration: .25 }, '>-.05');
      });
    },
    /* ClaimShield: the decision stamps an explainable risk score, with a fail-safe branch to a human */
    stamp() {
      const t = tl();
      bump('decide', t, 0, -.12);
      const ring = keep(new THREE.Mesh(new THREE.TorusGeometry(.34, .018, 12, 64), led())); ring.rotation.x = -Math.PI / 2; ring.scale.setScalar(.01);
      onFrame(() => ring.position.set(P('decide').x, P('decide').y + .01, 0));
      t.to(ring.scale, { x: 1, y: 1, z: 1, duration: .4, ease: 'back.out(2)' }, .15);
      t.call(() => tag('explainable risk score', v => v.set(P('decide').x, P('decide').y + .7, 0), 'hot'), null, .3);
      t.call(() => tag('fail-safe → human', v => v.set(P('decide').x + 1, P('decide').y + .3, 0)), null, .7);
    },
    /* AutoPilot: every agent's 7-step loop lights up segment by segment */
    loop() {
      const steps = LANG === 'fr' ? ['observer', 'analyser', 'décider', 'simuler', 'agir', 'vérifier', 'mémoriser'] : ['observe', 'analyze', 'decide', 'dry-run', 'act', 'verify', 'remember'], on = led(), off = ceramic(0xd9dce2);
      const rings = ['setup', 'reviewer', 'checker', 'trainer', 'deployer', 'monitor'].map(id => {
        const g = new THREE.Group();
        const segs = steps.map((_, k) => { const m = new THREE.Mesh(new THREE.TorusGeometry(.46, .016, 8, 16, (2 * Math.PI / 7) * .82), off); m.rotation.set(Math.PI / 2, 0, k * 2 * Math.PI / 7); g.add(m); return m; });
        keep(g); onFrame(() => g.position.set(P(id).x, P(id).y + .02, 0)); return segs;
      });
      objs.push({ traverse: f => { f({ material: on }); f({ material: off }); } }); // dispose shared ring materials
      const label = tag(steps[0], v => v.set(P('monitor').x, P('monitor').y + .8, 0), 'hot'), t = tl();
      for (let k = 0; k < 14; k++) t.call(() => { const s = k % 7; label.textContent = steps[s]; rings.forEach(segs => segs.forEach((m, j) => { m.material = j === s ? on : off; })); }, null, k * .24);
      t.call(() => { label.remove(); rings.forEach(segs => segs.forEach(m => { m.material = off; })); }, null, 14 * .24 + .2);
    },
    /* AutoPilot: the board wakes exactly the recipients: Checker, Reviewer, Deployer */
    beams() {
      const t = tl();
      ['checker', 'reviewer', 'deployer'].forEach((id, i) => {
        const b = keep(beam()), o = { k: 0 };
        onFrame(() => { const a = P('board'), z = P(id), A = V(a.x, a.y + .62, 0), Z = V(z.x, z.y + .42, 0); span(b, A, A.clone().lerp(Z, o.k)); });
        t.to(o, { k: 1, duration: .5, ease: 'power2.out' }, i * .08);
      });
      t.call(() => tag(tr('wakes exactly the recipients'), v => v.set(P('board').x, P('board').y + .9, 0), 'hot'), null, .4);
    },
    /* AutoPilot Deployer: traffic flows shadow → 10% → 50% → human → 100% */
    canary() {
      const phases = [['shadow', 0], ['10%', .1], ['50%', .5], [LANG === 'fr' ? 'humain' : 'human', .5], ['100%', 1]];
      let share = 0, acc = 0; const live = [];
      const label = tag(phases[0][0], v => v.set(P('deployer').x, P('deployer').y + .6, 0), 'hot');
      onFrame(dt => {
        acc += dt;
        if (acc > .09 && live.length < 40) { acc = 0; const isNew = Math.random() < share, m = keep(isNew ? orb(.024) : new THREE.Mesh(new THREE.SphereGeometry(.024, 12, 8), ceramic(0x8a8f98))); m.userData = { k: 0, branch: isNew ? 1 : -1 }; live.push(m); }
        for (let i = live.length - 1; i >= 0; i--) {
          const m = live[i], d = P('deployer'); m.userData.k += dt * .9; const k = m.userData.k;
          if (k >= 1) { scene.remove(m); m.traverse(c => { c.geometry && c.geometry.dispose(); c.material && c.material.dispose(); }); live.splice(i, 1); objs.splice(objs.indexOf(m), 1); continue; }
          m.position.set(d.x + (k < .5 ? -.46 + k * .92 : (k - .5) * .84), d.y + .09, k < .5 ? 0 : (k - .5) * .48 * m.userData.branch);
        }
      });
      const t = tl();
      phases.forEach(([name, s], i) => t.call(() => { label.textContent = name; share = s; }, null, i));
      t.call(() => { label.textContent = tr('automatic rollback ready'); }, null, phases.length);
    },
    /* Solace: three independent glass channels leave the input */
    channels() {
      const t = tl(), a = P('in');
      ['face', 'words', 'voice'].forEach((id, i) => { const b = P(id), m = keep(tube([V(a.x, top(item('in')), 0), V((a.x + b.x) / 2, (top(item('in')) + b.y) / 2, .18 * (i - 1)), V(b.x, b.y + .02, 0)], .022, glass())); grow(m, t, i * .1, .7); });
    },
    /* Solace: the channels disagree, so they split instead of merging, and the check raises a flag */
    flag() {
      const t = tl(), c = P('check');
      ['face', 'words', 'voice'].forEach((id, i) => {
        const b = P(id), off = i === 2 ? .38 : 0;
        const m = keep(tube([V(b.x, top(item(id)), 0), V((b.x + c.x) / 2 + off, (top(item(id)) + c.y) / 2 + off * .4, .22 * (i - 1)), V(c.x + off * .5, c.y + .02, 0)], .022, i === 2 ? led() : glass()));
        grow(m, t, i * .1, .7);
      });
      const pole = new THREE.Group(), pm = new THREE.Mesh(new THREE.CapsuleGeometry(.014, .5, 4, 10), ceramic(0xd9dce2)), fl = new THREE.Mesh(new THREE.BoxGeometry(.24, .15, .016), ceramic(col.acc));
      pm.position.y = .25; fl.position.set(.12, .44, 0); pole.add(pm, fl); pole.scale.setScalar(.01); keep(pole);
      onFrame(() => pole.position.set(P('check').x + .34, P('check').y, 0));
      t.to(pole.scale, { x: 1, y: 1, z: 1, duration: .45, ease: 'back.out(2)' }, .7);
      t.call(() => tag('flagged, not averaged', v => v.set(P('check').x + .5, P('check').y + .75, 0), 'hot'), null, .9);
    },
    /* Critiq: a laser sweeps the page being audited */
    scan() {
      const bar = keep(new THREE.Mesh(new THREE.CapsuleGeometry(.01, .9, 4, 10), led())); bar.rotation.z = Math.PI / 2; bar.add(glow(.4));
      const o = { y: .6 };
      onFrame(() => { const p = P('url'); bar.position.set(p.x, p.y + o.y, .05); });
      tl().to(o, { y: .1, duration: .7, ease: 'sine.inOut', yoyo: true, repeat: 3 });
    },
    /* Critiq: six lenses fly from the rendered page to the six agents */
    lenses() {
      const t = tl();
      ['a-visual', 'a-copy', 'a-nav', 'a-mobile', 'a-speed', 'a-journey'].forEach((id, i) => {
        const l = keep(new THREE.Mesh(new THREE.TorusGeometry(.07, .016, 10, 28), led())), o = { k: 0 };
        onFrame(() => { const a = P('render'), b = P(id); l.position.set(a.x + (b.x - a.x) * o.k, a.y + .66 + (b.y + .5 - a.y - .66) * o.k, 0); l.rotation.y += .05; });
        t.to(o, { k: 1, duration: .7, ease: 'power2.inOut' }, i * .06);
      });
    },
    /* Critiq: the benchmark on the report */
    chip() {
      const t = tl(); bump('report', t, 0, .1);
      t.call(() => tag('stripe.com · 5 pages · 163.5 s · 88/100', v => v.set(P('report').x, P('report').y + .5, 0), 'hot'), null, .2);
    },
    /* Wathiqa: illustrative handwriting strokes drawn right to left on the form */
    ink() {
      const t = tl(), g = new THREE.Group();
      [.16, .02, -.12].forEach((z, row) => {
        const pts = []; for (let k = 0; k <= 40; k++) pts.push(V(.24 - k * .012 - row * .02, .12, z + Math.sin(k * .9 + row) * .025 + (k % 9 === 0 ? .03 : 0)));
        const m = tube(pts, .007, ceramic(0x1d2b5a)); g.add(m); grow(m, t, row * .45, .5);
      });
      keep(g); g.userData.ink = true;
      onFrame(() => { if (!g.userData.flying) { const p = P('form'); g.position.set(p.x, p.y, 0); } });
    },
    /* Wathiqa: the strokes lift off the form and land in the keycap fields */
    lift() {
      const g = objs.find(o => o.userData && o.userData.ink); if (!g) return;
      g.userData.flying = true; const a = P('form').clone(), o = { k: 0 };
      onFrame(() => { const b = P('fields'); g.position.set(a.x + (b.x - a.x) * o.k, a.y + (b.y + .18 - a.y) * o.k + Math.sin(o.k * Math.PI) * .3, 0); g.scale.setScalar(1 - o.k * .6); });
      const t = tl(); t.to(o, { k: 1, duration: 1, ease: 'power2.inOut' }); bump('fields', t, '>-.1', -.05);
    },
  };

  return { play(name) { if (name === 'clear') return clear(); if (FX[name]) FX[name](); } };
}
