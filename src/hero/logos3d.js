// The hero's under layer in 3D: the logos of the tools Wala works with, extruded from their SVGs (Simple Icons,
// public/logos/tools/) into glossy objects with depth, packed into his silhouette on a dark ground. Only tools named in
// src/data/systems.js get a logo; the ones used in more than one project are anodized orange, the rest polished chrome.
// It has its own small renderer and only draws inside the lens (scissored), when the lens moves. The logos under the lens
// lift toward the viewer and face it, like a magnifier, and the whole field tilts a little toward the lens.
import * as THREE from 'three';
import { SVGLoader } from 'three/addons/loaders/SVGLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { PHONE } from '../gl/support.js';

// logo file -> the tool's name exactly as the fact bank writes it
const FILES = {
  langgraph: 'LangGraph', scikitlearn: 'scikit-learn', fastapi: 'FastAPI', mlflow: 'MLflow', prometheus: 'Prometheus',
  docker: 'Docker', pytorch: 'PyTorch', ollama: 'Ollama', n8n: 'n8n', qdrant: 'Qdrant', grafana: 'Grafana', pytest: 'pytest',
  jinja: 'Jinja2', githubactions: 'GitHub Actions', sqlite: 'SQLite', pydantic: 'Pydantic', onnx: 'ONNX', react: 'React',
  typescript: 'TypeScript', spacy: 'spaCy', opencv: 'OpenCV', flask: 'Flask', mysql: 'MySQL',
};
const WW = 6, WH = WW * 1200 / 896, CAM_Z = 24, CELL = .9, SIZE = .6;

function extrude(txt) {
  const shapes = new SVGLoader().parse(txt).paths.flatMap(p => SVGLoader.createShapes(p));
  const g = new THREE.ExtrudeGeometry(shapes, { depth: 3.4, bevelEnabled: true, bevelThickness: .7, bevelSize: .2, bevelSegments: 4, curveSegments: 10 });
  g.computeBoundingBox(); const b = g.boundingBox, w = b.max.x - b.min.x, h = b.max.y - b.min.y, d = b.max.z - b.min.z;
  g.translate(-(b.min.x + w / 2), -(b.min.y + h / 2), -(b.min.z + d / 2));
  g.userData.k = SIZE / Math.max(w, h);
  return g;
}

// where his silhouette is: a coarse alpha map of the cut-out photo
function silhouette(photo) {
  const c = document.createElement('canvas'); c.width = 60; c.height = 80;
  const g = c.getContext('2d', { willReadFrequently: true }); g.drawImage(photo, 0, 0, 60, 80);
  const a = g.getImageData(0, 0, 60, 80).data;
  return (x, y) => { // world point -> alpha 0..1
    const px = Math.round((x / WW + .5) * 59), py = Math.round((.5 - y / WH) * 79);
    return px < 0 || py < 0 || px > 59 || py > 79 ? 0 : a[(py * 60 + px) * 4 + 3] / 255;
  };
}

/** builds the layer on `canvas`; resolves to { resize(w, h), draw(x, y, r) -> name of the logo under the lens } */
export async function createLogoLayer(canvas, photo, uses) {
  const list = Object.entries(FILES).filter(([, n]) => uses.has(n)).map(([f, n]) => ({ f, name: n, hot: uses.get(n) > 1 }));
  const geos = await Promise.all(list.map(t => fetch(`/logos/tools/${t.f}.svg`).then(r => { if (!r.ok) throw new Error(t.f); return r.text(); }).then(extrude)));

  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'low-power' });
  renderer.setClearColor(0x121316, 1); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer); scene.environment = pmrem.fromScene(new RoomEnvironment(), .03).texture; pmrem.dispose();
  scene.environmentIntensity = .55; // a dark set: keep the studio reflections low, let the lights do the shaping
  const camera = new THREE.PerspectiveCamera(2 * Math.atan(WH / 2 / CAM_Z) * 180 / Math.PI, WW / WH, 10, 40); camera.position.z = CAM_Z;
  const key = new THREE.DirectionalLight(0xffffff, 2.2); key.position.set(-4, 6, 8); scene.add(key);
  const rim = new THREE.DirectionalLight(0xff8a55, 1.4); rim.position.set(5, -2, -3); scene.add(rim);
  const lamp = new THREE.PointLight(0xfff0e4, 26, 7, 1.7); scene.add(lamp); // follows the lens

  // the ground: a matte dark wall behind the logos that catches the lens lamp as a soft pool of light
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(WW * 1.6, WH * 1.6), new THREE.MeshStandardMaterial({ color: 0x1a1b1f, roughness: .92 }));
  wall.position.z = -1.1; scene.add(wall);

  const chrome = new THREE.MeshPhysicalMaterial({ color: 0xe6e8ec, metalness: 1, roughness: .17, clearcoat: .6, clearcoatRoughness: .08 });
  const orange = new THREE.MeshPhysicalMaterial({ color: 0xff5a1f, metalness: .45, roughness: .24, clearcoat: 1, clearcoatRoughness: .05 });

  // a staggered grid of logos, only where his silhouette is; neighbours never repeat a logo
  const inside = silhouette(photo), field = new THREE.Group(); scene.add(field);
  const cells = [], grid = {}; let seed = 11; const rnd = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const rows = Math.ceil(WH / (CELL * .87)) + 1, cols = Math.ceil(WW / CELL) + 1;
  for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
    const x = -WW / 2 + (c + (r % 2) * .5) * CELL, y = WH / 2 - CELL * .45 - r * CELL * .87;
    if (Math.max(inside(x, y), inside(x - CELL * .4, y), inside(x + CELL * .4, y), inside(x, y - CELL * .4), inside(x, y + CELL * .4)) < .5) continue;
    const near = new Set([grid[`${r},${c - 1}`], grid[`${r - 1},${c}`], grid[`${r - 1},${c + (r % 2 ? 1 : -1)}`]]);
    let i, n = 0; do i = Math.floor(rnd() * list.length); while (near.has(i) && ++n < 20);
    grid[`${r},${c}`] = i;
    const t = list[i], g = geos[i], k = g.userData.k * (t.hot ? 1.18 : .95 + rnd() * .1);
    const m = new THREE.Mesh(g, t.hot ? orange : chrome); m.scale.set(k, -k, k);
    const o = new THREE.Group(); o.add(m); o.position.set(x, y, -.35 + rnd() * .4); field.add(o);
    cells.push({ o, name: t.name, z: o.position.z, rx: (rnd() - .5) * .7, ry: (rnd() - .5) * .9, rz: (rnd() - .5) * .3 });
  }

  let w = 1, h = 1;
  return {
    count: cells.length,
    resize(cw, ch) { w = cw; h = ch; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, PHONE ? 1.5 : 2)); renderer.setSize(cw, ch, false); },
    draw(px, py, pr) {
      if (pr < 1) return '';
      const lx = (px / w - .5) * WW, ly = (.5 - py / h) * WH, lr = pr / w * WW;
      field.rotation.y = lx / WW * .22; field.rotation.x = -ly / WH * .16;
      lamp.position.set(lx, ly, 2.4);
      let best = '', bd = 1e9;
      for (const c of cells) {
        const d = Math.hypot(c.o.position.x - lx, c.o.position.y - ly), f = 1 - Math.min(1, d / (lr * 1.25)), e = f * f * (3 - 2 * f);
        c.o.position.z = c.z + e * .9;
        // under the lens they lean away from its centre, like objects on a dome, so their extruded sides catch the lamp
        const q = 1 - e * .5, ax = (c.o.position.y - ly) / lr, ay = (c.o.position.x - lx) / lr;
        c.o.rotation.set(c.rx * q - ax * .55 * e, c.ry * q + ay * .55 * e, c.rz * q);
        if (d < bd) { bd = d; best = c.name; }
      }
      renderer.setScissorTest(true); renderer.setScissor(px - pr, h - py - pr, pr * 2, pr * 2);
      renderer.render(scene, camera);
      return best;
    },
  };
}
