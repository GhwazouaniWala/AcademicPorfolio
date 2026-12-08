// Signature sculptures for the plinth gallery: one per project, built from what the fact bank says about it.
// buildSculpture(id, color) → Group (≈1 unit tall) with userData.tick(dt, t).
import * as THREE from 'three';
import { M, RB, puck, COLORS, ORANGE, glyph } from './materials.js';

const PI = Math.PI;

export function buildSculpture(id, color) {
  const g = new THREE.Group(), ticks = [];
  const add = (geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], p = g) => { const m = new THREE.Mesh(geo, mat); m.position.set(...pos); m.rotation.set(...rot); p.add(m); return m; };
  const sph = (r, mat, pos, p) => add(new THREE.SphereGeometry(r, 40, 28), mat, pos, [0, 0, 0], p);
  const tor = (r, t, mat, pos, rot, p) => add(new THREE.TorusGeometry(r, t, 20, 96), mat, pos, rot, p);
  const orbit = (n, r, y, mk, speed, tilt = 0) => { const o = new THREE.Group(); o.position.y = y; o.rotation.x = tilt; g.add(o); for (let i = 0; i < n; i++) { const a = i / n * 2 * PI, m = mk(i); m.position.set(Math.cos(a) * r, 0, Math.sin(a) * r); o.add(m); } ticks.push((dt, t) => { o.rotation.y = t * speed; }); return o; };

  switch (id) {
    case 'claimshield': { // frosted shield with an anodized rim; four agents orbit it
      const s = new THREE.Shape();
      s.moveTo(0, .62); s.bezierCurveTo(.2, .56, .38, .56, .42, .5); s.lineTo(.42, .12); s.bezierCurveTo(.42, -.18, .2, -.34, 0, -.44); s.bezierCurveTo(-.2, -.34, -.42, -.18, -.42, .12); s.lineTo(-.42, .5); s.bezierCurveTo(-.38, .56, -.2, .56, 0, .62);
      const geo = new THREE.ExtrudeGeometry(s, { depth: .1, bevelEnabled: true, bevelSize: .04, bevelThickness: .04, bevelSegments: 8, curveSegments: 32 }); geo.translate(0, 0, -.05);
      const rim = new THREE.ExtrudeGeometry(s, { depth: .04, bevelEnabled: true, bevelSize: .07, bevelThickness: .02, bevelSegments: 6, curveSegments: 32 }); rim.translate(0, 0, -.12);
      const shield = new THREE.Group(); shield.position.y = .5; g.add(shield);
      add(rim, M.anodized(color), [0, 0, 0], [0, 0, 0], shield); add(geo, M.frosted(), [0, 0, 0], [0, 0, 0], shield);
      sph(.07, M.led(ORANGE, 2.2), [0, .14, .1], shield);
      orbit(4, .66, .5, i => new THREE.Mesh(new THREE.SphereGeometry(.07, 32, 20), M.ceramic([COLORS.white, color, COLORS.white, 0x8ec5ff][i])), .5, .25);
      ticks.push((dt, t) => { shield.rotation.y = Math.sin(t * .5) * .35; });
      break; }
    case 'autopilot': { // aluminium hub, six ceramic agents riding a glass ring
      add(puck(.34, .16, .05), M.aluminium(), [0, .36, 0]);
      add(puck(.24, .06, .02), M.anodized(color), [0, .47, 0]);
      const core = sph(.08, M.led(ORANGE, 2.6), [0, .52, 0]);
      tor(.62, .02, M.glass(), [0, .4, 0], [PI / 2, 0, 0]);
      orbit(6, .62, .4, i => new THREE.Mesh(new THREE.SphereGeometry(.085, 32, 20), M.ceramic(i === 5 ? color : COLORS.white)), .35);
      ticks.push((dt, t) => { core.scale.setScalar(.9 + .12 * Math.sin(t * 2.4)); });
      break; }
    case 'solace': { // soft ceramic orb, three glass rings for face, voice and words
      sph(.32, M.ceramic(color), [0, .5, 0]);
      const rings = [[.5, .3, 0], [.56, -.5, .6], [.62, 1.1, -.4]].map(([r, a, b]) => tor(r, .016, M.glass(), [0, .5, 0], [a, b, 0]));
      ticks.push((dt, t) => rings.forEach((r, i) => { r.rotation.y = t * (.3 + i * .15); r.rotation.z = t * .1 * (i - 1); }));
      break; }
    case 'critiq': { // a page under a glass loupe; six agents as dots
      const page = add(RB(.8, .03, 1, .03), M.paper(), [0, .15, 0], [-.35, .2, 0]);
      [[-.22, -.25], [0, -.25], [.22, -.25], [-.22, .05], [0, .05], [.22, .05]].forEach(([x, z]) => add(new THREE.SphereGeometry(.035, 24, 16), M.ceramic(color), [x, .03, z], [0, 0, 0], page));
      const loupe = new THREE.Group(); g.add(loupe);
      tor(.24, .035, M.aluminium(), [0, 0, 0], [0, 0, 0], loupe);
      add(new THREE.CylinderGeometry(.22, .22, .02, 48), M.glass(), [0, 0, 0], [PI / 2, 0, 0], loupe);
      add(new THREE.CapsuleGeometry(.04, .3, 8, 16), M.rubber(), [.27, -.27, 0], [0, 0, PI / 4], loupe);
      ticks.push((dt, t) => { loupe.position.set(Math.sin(t * .7) * .18, .62 + Math.sin(t * 1.1) * .05, .25); loupe.rotation.y = Math.sin(t * .5) * .3; });
      break; }
    case 'fx': { // anodized bars rising like a chart, glass cap
      const H = [.28, .42, .36, .58, .74];
      H.forEach((h, i) => add(RB(.14, h, .14, .04), i === 4 ? M.anodized(color) : M.aluminium(), [(i - 2) * .17, h / 2, 0]));
      const cap = add(RB(.92, .04, .3, .02), M.glass(), [0, .82, 0]);
      ticks.push((dt, t) => { cap.position.y = .82 + Math.sin(t * 1.3) * .03; });
      break; }
    case 'wathiqa': { // a curled sheet of paper and a glass tile carrying an Arabic letter
      const geo = new THREE.PlaneGeometry(.66, .86, 24, 24), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i); p.setZ(i, .18 * Math.pow((y + .43) / .86, 2) - .05 * Math.cos(x * 3)); }
      geo.computeVertexNormals();
      add(geo, M.paper(), [-.06, .46, -.05], [-.25, .3, 0]);
      const tile = add(RB(.36, .36, .06, .06), M.glass(), [.22, .46, .2], [0, -.3, 0]);
      const letter = new THREE.Mesh(new THREE.PlaneGeometry(.28, .28), new THREE.MeshBasicMaterial({ map: glyph('و', '#' + color.toString(16).padStart(6, '0'), '700 180px "Noto Naskh Arabic", "Amiri", serif'), transparent: true, depthWrite: false }));
      letter.position.z = .035; tile.add(letter);
      ticks.push((dt, t) => { tile.position.y = .46 + Math.sin(t * 1.2) * .04; tile.rotation.y = -.3 + Math.sin(t * .6) * .15; });
      break; }
    case 'meet': { // recorder puck with a light ring and a paper strip
      add(puck(.42, .14, .05), M.aluminium(), [0, .2, 0]);
      add(puck(.3, .03, .012), M.rubber(0x34363c), [0, .285, 0]);
      const ring = tor(.36, .012, M.led(ORANGE, 2).clone(), [0, .29, 0], [PI / 2, 0, 0]);
      const geo = new THREE.PlaneGeometry(.22, .7, 4, 24), p = geo.attributes.position;
      for (let i = 0; i < p.count; i++) { const y = p.getY(i); p.setZ(i, .12 * Math.sin((y + .35) * 4)); }
      geo.computeVertexNormals(); add(geo, M.paper(), [.42, .5, .1], [0, -.6, .2]);
      ticks.push((dt, t) => { ring.material.emissiveIntensity = 1.4 + Math.sin(t * 3) * .9; });
      break; }
    default: { // NeuraShop: ceramic box with a floating lid
      add(RB(.56, .42, .56, .08), M.ceramic(color), [0, .21, 0]);
      const lid = add(RB(.6, .08, .6, .04), M.ceramic(COLORS.white), [0, .5, 0]);
      ticks.push((dt, t) => { lid.position.y = .5 + .06 + Math.sin(t * 1.4) * .05; lid.rotation.y = Math.sin(t * .7) * .2; });
    }
  }
  g.userData.tick = (dt, t) => ticks.forEach(f => f(dt, t));
  return g;
}
