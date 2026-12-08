// Stage objects: each architecture stage is a small studio object with real materials, standing on
// a frosted-glass tray (the layer). buildStage(kind, accent) → Group with userData { h, tick(dt,t), pad }.
import * as THREE from 'three';
import { M, RB, puck, COLORS, ORANGE, glyph, contactShadow, glowTex } from './materials.js';

const PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);

export function buildStage(kind, accent = ORANGE) {
  const g = new THREE.Group(), body = new THREE.Group(), ticks = [];
  const add = (geo, mat, pos = [0, 0, 0], rot = [0, 0, 0], parent = body) => { const m = new THREE.Mesh(geo, mat); m.position.set(...pos); m.rotation.set(...rot); parent.add(m); return m; };
  const rb = (w, h, d, r, mat, pos, rot, p) => add(RB(w, h, d, r), mat, pos, rot, p);
  const sph = (r, mat, pos, p) => add(new THREE.SphereGeometry(r, 32, 20), mat, pos, [0, 0, 0], p);
  const cap = (r, len, mat, pos, rot, p) => add(new THREE.CapsuleGeometry(r, len, 8, 20), mat, pos, rot, p);
  const tor = (r, t, mat, pos, rot, arc = 2 * PI, p) => add(new THREE.TorusGeometry(r, t, 16, 64, arc), mat, pos, rot, p);
  const rod = (a, b, r, mat) => { const A = V(...a), B = V(...b), d = B.clone().sub(A), m = cap(r, d.length(), mat, A.clone().add(B).multiplyScalar(.5).toArray()); m.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize()); return m; };
  const tick = f => ticks.push(f);
  let h = .3;

  switch (kind) {
    case 'feed': { // glass tubes on a bracket, light pulses travelling inside
      rb(.92, .06, .62, .03, M.aluminium(), [0, .03, 0]);
      [-.19, 0, .19].forEach((z, i) => {
        cap(.07, .62, M.glass(), [0, .14, z], [0, 0, PI / 2]);
        const p = cap(.03, .1, M.led(accent), [0, .14, z], [0, 0, PI / 2]);
        tick((dt, t) => { p.position.x = ((t * .45 + i * .33) % 1) * .62 - .31; });
      });
      h = .22; break; }
    case 'doc': // paper stack with a ceramic clip
      [0, 1, 2].forEach(i => rb(.6, .02, .78, .012, M.paper(), [i * .03 - .03, .02 + i * .026, -i * .025], [0, (i - 1) * .04, 0]));
      [.22, .1, -.02, -.14].forEach((z, i) => rb(i ? .42 : .3, .004, .022, .002, M.softTouch(0xc9ccd2), [-.02 + (i ? 0 : -.06), .085, z - .04]));
      rb(.16, .05, .08, .02, M.ceramic(accent), [0, .1, .34]);
      h = .12; break;
    case 'camera': { // aluminium body, rubber ring, coated lens
      rb(.5, .3, .32, .07, M.aluminium(), [0, .16, -.08]);
      add(new THREE.CylinderGeometry(.15, .15, .14, 40), M.rubber(), [0, .17, .12], [PI / 2, 0, 0]);
      add(puck(.13, .05, .02), M.coated(), [0, .17, .2], [PI / 2, 0, 0]);
      sph(.018, M.led(0xff3b30), [.18, .27, .08]);
      h = .32; break; }
    case 'wave': { // ceramic capsules on an aluminium base, gently breathing
      rb(.92, .05, .3, .025, M.aluminium(), [0, .025, 0]);
      const H = [.08, .2, .32, .24, .4, .26, .36, .18, .1];
      H.forEach((v, i) => { const c = cap(.034, v, M.ceramic(i % 2 ? accent : COLORS.white), [(i - 4) * .095, .05 + v / 2 + .034, 0]); tick((dt, t) => { c.scale.y = .8 + .25 * Math.sin(t * 2.2 + i * .7); c.position.y = .05 + (v * c.scale.y) / 2 + .034; }); });
      h = .48; break; }
    case 'speech': { // frosted bubble with glowing dots
      const s = new THREE.Shape(), w = .66, hh = .4, r = .12;
      s.moveTo(-w / 2 + r, 0); s.lineTo(-.1, 0); s.lineTo(-.2, -.13); s.lineTo(-.02, 0); s.lineTo(w / 2 - r, 0); s.quadraticCurveTo(w / 2, 0, w / 2, r); s.lineTo(w / 2, hh - r);
      s.quadraticCurveTo(w / 2, hh, w / 2 - r, hh); s.lineTo(-w / 2 + r, hh); s.quadraticCurveTo(-w / 2, hh, -w / 2, hh - r); s.lineTo(-w / 2, r); s.quadraticCurveTo(-w / 2, 0, -w / 2 + r, 0);
      const geo = new THREE.ExtrudeGeometry(s, { depth: .08, bevelEnabled: true, bevelSize: .025, bevelThickness: .025, bevelSegments: 5, curveSegments: 16 }); geo.translate(0, 0, -.04);
      add(geo, M.frosted(), [0, .2, 0]);
      [-.13, 0, .13].forEach((x, i) => { const d = sph(.032, M.led(accent), [x, .4, 0]); tick((dt, t) => d.scale.setScalar(.75 + .3 * Math.max(0, Math.sin(t * 3 - i * .8)))); });
      h = .64; break; }
    case 'gate': { // polished posts, glass bar, status light
      [-.3, .3].forEach(x => { cap(.04, .34, M.aluminium(), [x, .21, 0]); add(puck(.08, .04, .015), M.aluminium(), [x, .02, 0]); });
      cap(.035, .56, M.glass(), [0, .42, 0], [0, 0, PI / 2]);
      const l = sph(.035, M.led(0x34c759), [0, .5, 0]); tick((dt, t) => l.scale.setScalar(.85 + .15 * Math.sin(t * 2)));
      h = .52; break; }
    case 'store': { // stacked anodized discs with a light ring
      [.05, .16, .27].forEach((y, i) => add(puck(.3, .09, .03), i === 1 ? M.aluminium() : M.anodized(accent), [0, y, 0]));
      const ring = tor(.302, .008, M.led(accent).clone(), [0, .215, 0], [PI / 2, 0, 0]); // own material: it breathes
      tick((dt, t) => { ring.material.emissiveIntensity = 1.6 + Math.sin(t * 2) * .8; });
      h = .32; break; }
    case 'browser': // aluminium bezel, glass screen with glowing UI blocks
      rb(.92, .6, .05, .05, M.aluminium(), [0, .36, 0]);
      rb(.84, .5, .01, .02, M.screen(), [0, .37, .026]);
      [[-.2, .52, .36, .05, 0xffffff], [-.08, .42, .6, .04, 0x8a8f98], [-.08, .34, .6, .04, 0x8a8f98], [.16, .23, .3, .1, accent]].forEach(([x, y, w, hh, c]) => rb(w, hh, .008, .015, M.led(c, c === accent ? 1.8 : .5), [x, y, .034]));
      rb(.24, .06, .16, .03, M.aluminium(), [0, .03, 0]);
      h = .66; break;
    case 'agent': { // ceramic pebble, glass halo, light eye
      const peb = sph(.2, M.ceramic(accent), [0, .17, 0]); peb.scale.set(1, .66, 1);
      const halo = tor(.3, .014, M.glass(), [0, .2, 0], [PI / 2.3, 0, 0]);
      sph(.03, M.led(0xffffff, 1.6), [0, .2, .19]);
      tick((dt, t) => { halo.rotation.z = t * .6; });
      h = .34; break; }
    case 'board': // frosted board on an aluminium stand, ceramic message cards
      [-.38, .38].forEach(x => cap(.022, .46, M.aluminium(), [x, .26, -.08]));
      rb(.9, .54, .04, .05, M.frosted(), [0, .34, -.06]);
      [[-.24, .46, accent], [.06, .48, COLORS.white], [.3, .4, 0x8ec5ff], [-.12, .24, COLORS.white], [.18, .22, accent]].forEach(([x, y, c]) => rb(.2, .13, .02, .02, M.ceramic(c), [x, y, -.03]));
      rb(.95, .04, .3, .02, M.aluminium(), [0, .02, 0]);
      h = .62; break;
    case 'gear': { // anodized bevelled gear on a hub, turning slowly
      const s = new THREE.Shape(), n = 10;
      for (let i = 0; i <= n * 4; i++) { const a = i / (n * 4) * 2 * PI, r = (i % 4 < 2) ? .3 : .24; const x = Math.cos(a) * r, y = Math.sin(a) * r; i ? s.lineTo(x, y) : s.moveTo(x, y); }
      const hole = new THREE.Path(); hole.absarc(0, 0, .08, 0, 2 * PI, true); s.holes.push(hole);
      const geo = new THREE.ExtrudeGeometry(s, { depth: .07, bevelEnabled: true, bevelSize: .012, bevelThickness: .012, bevelSegments: 3 }); geo.translate(0, 0, -.035);
      const gear = add(geo, M.anodized(accent), [0, .08, 0], [-PI / 2, 0, 0]);
      add(puck(.075, .14, .02), M.aluminium(), [0, .08, 0]);
      tick((dt, t) => { gear.rotation.z = t * .4; });
      h = .16; break; }
    case 'dial': { // ceramic gauge with an orange needle
      rb(.7, .08, .3, .04, M.ceramic(COLORS.white), [0, .04, 0]);
      tor(.27, .028, M.ceramic(COLORS.graphite), [0, .1, 0], [0, 0, 0], PI);
      tor(.27, .03, M.led(accent, 1.6), [0, .1, .004], [0, 0, PI * .02], PI * .28);
      const nd = new THREE.Group(); nd.position.set(0, .1, .03); body.add(nd);
      cap(.012, .22, M.led(ORANGE, 2), [0, .12, 0], [0, 0, 0], nd); sph(.035, M.aluminium(), [0, 0, 0], nd);
      tick((dt, t) => { nd.rotation.z = .6 * Math.sin(t * .9); });
      h = .4; break; }
    case 'split': // aluminium pipe splitting into glass branches
      rod([-.46, .09, 0], [0, .09, 0], .055, M.aluminium());
      rod([0, .09, 0], [.42, .09, -.24], .05, M.glass()); rod([0, .09, 0], [.42, .09, .24], .05, M.glass());
      sph(.075, M.aluminium(), [0, .09, 0]);
      [-.24, .24].forEach(z => add(puck(.07, .05, .02), M.ceramic(COLORS.white), [.45, .09, z], [0, 0, PI / 2]));
      h = .18; break;
    case 'server': { // aluminium rack, perforated front, light strips
      rb(.5, .44, .42, .05, M.aluminium(), [0, .22, 0]);
      rb(.44, .38, .01, .02, M.rubber(0x3a3c42), [0, .22, .211]);
      [.34, .26, .18, .1].forEach((y, i) => { const l = rb(.3, .012, .01, .005, M.led(i % 2 ? 0x34c759 : accent, 1.8), [-.04, y, .218]); tick((dt, t) => { l.visible = Math.sin(t * (2 + i) + i) > -.6; }); });
      h = .44; break; }
    case 'grid': // matrix of rounded ceramic cubes
      for (let i = 0; i < 6; i++) for (let j = 0; j < 4; j++) {
        const v = .06 + ((i * 7 + j * 3) % 5) * .035, c = rb(.1, v, .1, .025, M.ceramic((i + j) % 3 ? COLORS.white : accent), [(i - 2.5) * .14, v / 2, (j - 1.5) * .14]);
        tick((dt, t) => { c.scale.y = 1 + .15 * Math.sin(t * 1.5 + i * .5 + j); c.position.y = v * c.scale.y / 2; });
      }
      h = .24; break;
    case 'states': { // three glass spheres with glowing cores, linked
      const P3 = [[-.28, .16, .12], [.28, .16, .12], [0, .16, -.2]];
      P3.forEach((p, i) => { sph(.11, M.glass(), p); sph(.045, M.led(i ? COLORS.slate : accent, i ? .8 : 2), p); });
      P3.forEach((a, i) => rod(a, P3[(i + 1) % 3], .014, M.aluminium()));
      h = .27; break; }
    case 'chart': { // glass ribbon curve on an aluminium base
      rb(.92, .04, .4, .02, M.aluminium(), [0, .02, 0]);
      const pts = [[-.42, .07], [-.28, .13], [-.18, .1], [-.04, .21], [.08, .17], [.2, .29], [.3, .25], [.42, .37]].map(([x, y]) => V(x, y, 0));
      add(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 64, .022, 12), M.glass());
      pts.forEach((p, i) => { if (i % 2) sph(.022, M.ceramic(accent), p.toArray()); });
      h = .4; break; }
    case 'key': // brass padlock
      rb(.3, .26, .13, .06, M.brass(), [0, .14, 0]);
      tor(.1, .026, M.aluminium(), [0, .27, 0], [0, 0, 0], PI);
      add(new THREE.CylinderGeometry(.025, .025, .02, 20), M.rubber(), [0, .14, .068], [PI / 2, 0, 0]);
      h = .39; break;
    case 'folder': // soft-touch folder and a glass magnifier
      rb(.7, .04, .5, .03, M.softTouch(accent), [0, .02, 0]);
      rb(.7, .03, .44, .03, M.softTouch(accent), [0, .13, -.07], [-.42, 0, 0]);
      tor(.09, .016, M.aluminium(), [.22, .3, .12], [0, 0, 0]);
      add(new THREE.CylinderGeometry(.085, .085, .01, 32), M.glass(), [.22, .3, .12], [PI / 2, 0, 0]);
      rod([.28, .23, .12], [.38, .11, .12], .018, M.rubber());
      h = .4; break;
    case 'map': // folded matte map, ceramic pin, frosted cloud
      [-.22, 0, .22].forEach((x, i) => rb(.22, .014, .5, .006, M.softTouch(i % 2 ? 0xdfe8d8 : 0xeef0e6), [x, .05, 0], [0, 0, i % 2 ? -.25 : .25]));
      add(new THREE.ConeGeometry(.04, .13, 24), M.ceramic(accent), [.05, .15, .05], [PI, 0, 0]); sph(.055, M.ceramic(accent), [.05, .24, .05]);
      [[-.24, .38, .05], [-.15, .42, .06], [-.06, .38, .05]].forEach(([x, y, r]) => sph(r, M.frosted(), [x, y, -.1]));
      h = .46; break;
    case 'stamp': // rubber stamp with a ceramic knob
      rb(.48, .07, .32, .03, M.rubber(0xd2382b), [0, .035, 0]);
      rb(.42, .06, .26, .03, M.softTouch(0x6b4a33), [0, .1, 0]);
      cap(.045, .12, M.softTouch(0x6b4a33), [0, .21, 0]); sph(.09, M.ceramic(COLORS.white), [0, .34, 0]);
      h = .43; break;
    case 'scanner': { // aluminium bed, glass lid, laser bar sweeping
      rb(.74, .06, .54, .04, M.aluminium(), [0, .03, 0]);
      rb(.7, .015, .5, .02, M.glass(), [0, .14, -.1], [-.35, 0, 0]);
      const bar = rb(.7, .015, .03, .007, M.led(ORANGE, 2.4), [0, .065, 0]);
      tick((dt, t) => { bar.position.z = Math.sin(t * 1.4) * .22; });
      h = .2; break; }
    case 'tiles': // soft-touch keycaps with printed letters
      ['A', 'I', 'O', '1', '0'].forEach((ch, i) => {
        const x = (i - 2) * .16, k = rb(.14, .09, .14, .03, M.softTouch(i === 2 ? accent : COLORS.white), [x, .06, 0], [0, (i - 2) * .06, 0]);
        const top = new THREE.Mesh(new THREE.PlaneGeometry(.1, .1), new THREE.MeshBasicMaterial({ map: glyph(ch, i === 2 ? '#ffffff' : '#2a2c31'), transparent: true, depthWrite: false }));
        top.rotation.x = -PI / 2; top.position.y = .046; k.add(top);
        tick((dt, t) => { k.position.y = .06 + Math.max(0, Math.sin(t * 2 - i * .9)) * .02; });
      });
      h = .12; break;
    default:
      rb(1, .08, .66, .04, M.ceramic(COLORS.white), [0, .04, 0]); h = .08;
  }

  // the layer: a frosted-glass tray, a selection light pad under it, and a soft contact shadow
  const tray = new THREE.Mesh(RB(1.14, .05, .78, .025), M.frosted()); tray.position.y = -.025;
  const pad = new THREE.Mesh(new THREE.PlaneGeometry(1.6, 1.2), new THREE.MeshBasicMaterial({ map: glowTex(), color: ORANGE, transparent: true, opacity: 0, depthWrite: false, toneMapped: false }));
  pad.rotation.x = -PI / 2; pad.position.y = -.054;
  const sh = contactShadow(1.5, 1.1, .7); sh.position.y = -.056;
  body.position.y = .002;
  g.add(sh, pad, tray, body);
  g.userData = { h, pad, body, tick: (dt, t) => ticks.forEach(f => f(dt, t)) };
  return g;
}

/** dispose geometries that are not cached (extrudes, tubes, spheres, capsules) */
export function disposeTree(o) { o.traverse(c => { if (c.geometry && !c.geometry.userData.cached) c.geometry.dispose(); }); }
