// A small 3D Gaussian splat renderer for one object (the hero head scan), no dependency beyond three.
// Each splat is a camera-facing quad shaped by its 3D covariance projected to the screen (the EWA splatting of
// 3DGS), drawn back to front with "over" blending. Data lives in textures; sorting only rewrites one index per splat.
//
// File format (written by the scan pipeline, little endian), N splats, structure of arrays:
//   'WSP1' | uint32 N | float32 min[3] | float32 max[3] | float32 logScaleMin | float32 logScaleMax
//   uint16 pos[3N] (quantised in min..max) | uint16 quat[4N] (w,x,y,z: v*32767.5+32767.5) | uint8 logScale[3N] | uint8 rgba[4N]
import * as THREE from 'three';

const ROW = 1024; // splats per texture row

export async function loadSplat(url) {
  const r = await fetch(url); if (!r.ok) throw new Error(`${url}: ${r.status}`);
  const buf = await r.arrayBuffer(), dv = new DataView(buf);
  if (dv.getUint32(0, true) !== 0x31505357) throw new Error(`${url}: not a WSP1 splat file`);
  const n = dv.getUint32(4, true), f = i => dv.getFloat32(8 + i * 4, true);
  const lo = [f(0), f(1), f(2)], hi = [f(3), f(4), f(5)], s0 = f(6), s1 = f(7);
  let o = 40;
  const qp = new Uint16Array(buf, o, 3 * n); o += 6 * n;
  const qr = new Uint16Array(buf, o, 4 * n); o += 8 * n;
  const ls = new Uint8Array(buf, o, 3 * n); o += 3 * n;
  const rgba = new Uint8Array(buf, o, 4 * n);

  const rows = Math.ceil(n / ROW);
  const pos = new Float32Array(ROW * rows * 4), cov = new Float32Array(ROW * rows * 8), col = new Uint8Array(ROW * rows * 4);
  col.set(rgba);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < 3; k++) pos[i * 4 + k] = lo[k] + (hi[k] - lo[k]) * qp[i * 3 + k] / 65535;
    pos[i * 4 + 3] = 1;
    const sx = Math.exp(s0 + (s1 - s0) * ls[i * 3] / 255), sy = Math.exp(s0 + (s1 - s0) * ls[i * 3 + 1] / 255), sz = Math.exp(s0 + (s1 - s0) * ls[i * 3 + 2] / 255);
    let w = qr[i * 4] / 32767.5 - 1, x = qr[i * 4 + 1] / 32767.5 - 1, y = qr[i * 4 + 2] / 32767.5 - 1, z = qr[i * 4 + 3] / 32767.5 - 1;
    const l = Math.hypot(w, x, y, z) || 1; w /= l; x /= l; y /= l; z /= l;
    // M = R * S; covariance = M * M^T
    const m00 = (1 - 2 * (y * y + z * z)) * sx, m01 = (2 * (x * y - w * z)) * sy, m02 = (2 * (x * z + w * y)) * sz;
    const m10 = (2 * (x * y + w * z)) * sx, m11 = (1 - 2 * (x * x + z * z)) * sy, m12 = (2 * (y * z - w * x)) * sz;
    const m20 = (2 * (x * z - w * y)) * sx, m21 = (2 * (y * z + w * x)) * sy, m22 = (1 - 2 * (x * x + y * y)) * sz;
    const c = i * 8;
    cov[c] = m00 * m00 + m01 * m01 + m02 * m02; cov[c + 1] = m00 * m10 + m01 * m11 + m02 * m12; cov[c + 2] = m00 * m20 + m01 * m21 + m02 * m22;
    cov[c + 3] = m10 * m10 + m11 * m11 + m12 * m12; cov[c + 4] = m10 * m20 + m11 * m21 + m12 * m22; cov[c + 5] = m20 * m20 + m21 * m21 + m22 * m22;
  }
  return { n, pos, cov, col, rows, box: new THREE.Box3(new THREE.Vector3(...lo), new THREE.Vector3(...hi)) };
}

const tex = (data, w, h, format, type) => { const t = new THREE.DataTexture(data, w, h, format, type); t.minFilter = t.magFilter = THREE.NearestFilter; t.generateMipmaps = false; t.needsUpdate = true; return t; };

const VERT = /* glsl */`
precision highp float; precision highp int;
uniform mat4 modelViewMatrix, projectionMatrix;
uniform sampler2D uPos, uCov; uniform mediump sampler2D uCol; uniform vec2 uViewport; uniform float uOpacity, uReveal, uFade; uniform vec2 uSpan;
in vec3 position; in float aIndex;
out vec4 vCol; out vec2 vP;
void main() {
  int i = int(aIndex); ivec2 t = ivec2(i % ${ROW}, i / ${ROW});
  vec3 p = texelFetch(uPos, t, 0).xyz;
  // reveal: a scan line sweeps up the object; splats grow in behind it, with a warm tint on the front
  float h = (p.y - uSpan.x) / (uSpan.y - uSpan.x), k = clamp((uReveal * 1.3 - h) / .3, 0., 1.);
  if (k <= 0.) { gl_Position = vec4(0., 0., 2., 1.); return; }
  vec4 cam = modelViewMatrix * vec4(p, 1.);
  vec4 clip = projectionMatrix * cam;
  float b = 1.2 * clip.w;
  if (cam.z > -.01 || abs(clip.x) > b || abs(clip.y) > b) { gl_Position = vec4(0., 0., 2., 1.); return; }
  vec4 c0 = texelFetch(uCov, ivec2(t.x * 2, t.y), 0), c1 = texelFetch(uCov, ivec2(t.x * 2 + 1, t.y), 0);
  mat3 V = mat3(c0.x, c0.y, c0.z, c0.y, c0.w, c1.x, c0.z, c1.x, c1.y);
  vec2 f = vec2(projectionMatrix[0][0], projectionMatrix[1][1]) * uViewport * .5;   // focal length in px
  float z = cam.z, z2 = z * z;
  mat3 J = mat3(f.x / -z, 0., 0., 0., f.y / -z, 0., f.x * cam.x / z2, f.y * cam.y / z2, 0.);
  mat3 T = J * mat3(modelViewMatrix);
  mat3 C = T * V * transpose(T);
  float a = C[0][0] + .3, d = C[1][1] + .3, bb = C[0][1];                          // +0.3 px²: screen low-pass (anti-aliasing)
  float mid = .5 * (a + d), rad = length(vec2(.5 * (a - d), bb)), l1 = mid + rad, l2 = max(mid - rad, .1);
  vec2 e1 = abs(bb) > 1e-7 ? normalize(vec2(bb, l1 - a)) : (a >= d ? vec2(1., 0.) : vec2(0., 1.));
  vec2 ax1 = min(sqrt(l1), 1024.) * e1 * k, ax2 = min(sqrt(l2), 1024.) * vec2(-e1.y, e1.x) * k;
  vP = position.xy * 3.;                                                              // the quad spans ±3 sigma
  vec4 col = texelFetch(uCol, t, 0);
  // the bottom of the bust (where the capture was cut off) dissolves instead of ending in a ragged edge
  vCol = vec4(mix(col.rgb, vec3(1., .42, .16), k * (1. - k) * 2.4), col.a * uOpacity * k * smoothstep(0., uFade, h));
  vec2 off = (vP.x * ax1 + vP.y * ax2) * 2. / uViewport;
  gl_Position = vec4(clip.xy / clip.w + off, clip.z / clip.w, 1.);
}`;

const FRAG = /* glsl */`
precision highp float;
in vec4 vCol; in vec2 vP; out vec4 outColor;
void main() {
  float r = dot(vP, vP); if (r > 9.) discard;
  float a = vCol.a * exp(-.5 * r); if (a < 1. / 255.) discard;
  outColor = vec4(vCol.rgb, a);
}`;

// The splat colours are already display (sRGB) colours from the training photos, so they skip tone mapping and
// colour-space conversion. uniforms.uReveal (0..1) builds the object up from the bottom. maxSplats keeps only the most visible ones (phones). The new order reaches the GPU on the
// next draw (three uploads geometry before onBeforeRender), so onSort is called to ask for that draw.
export function createSplatMesh(data, { maxSplats = Infinity, onSort = null } = {}) {
  const { pos, cov, col, rows } = data;
  let n = data.n, keep = null;
  if (n > maxSplats) {
    // rank by opacity × footprint so the faint, tiny splats are dropped first
    const score = new Float32Array(n);
    for (let i = 0; i < n; i++) score[i] = col[i * 4 + 3] * Math.cbrt(cov[i * 8] * cov[i * 8 + 3] * cov[i * 8 + 5]) ** .5;
    keep = Uint32Array.from(Array.from({ length: n }, (_, i) => i).sort((a, b) => score[b] - score[a]).slice(0, maxSplats));
    n = maxSplats;
  }
  const ids = keep || Uint32Array.from({ length: n }, (_, i) => i);

  const geo = new THREE.InstancedBufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0]), 3));
  geo.setIndex([0, 1, 2, 0, 2, 3]);
  const order = new Float32Array(n); for (let k = 0; k < n; k++) order[k] = ids[k];
  const idx = new THREE.InstancedBufferAttribute(order, 1); idx.setUsage(THREE.DynamicDrawUsage);
  geo.setAttribute('aIndex', idx); geo.instanceCount = n;

  const mat = new THREE.RawShaderMaterial({
    glslVersion: THREE.GLSL3, vertexShader: VERT, fragmentShader: FRAG,
    uniforms: {
      uPos: { value: tex(pos, ROW, rows, THREE.RGBAFormat, THREE.FloatType) },
      uCov: { value: tex(cov, ROW * 2, rows, THREE.RGBAFormat, THREE.FloatType) },
      uCol: { value: tex(col, ROW, rows, THREE.RGBAFormat, THREE.UnsignedByteType) },
      uViewport: { value: new THREE.Vector2(1, 1) }, uOpacity: { value: 1 }, uReveal: { value: 1 }, uFade: { value: .16 },
      uSpan: { value: new THREE.Vector2(data.box.min.y, data.box.max.y) },
    },
    transparent: true, depthTest: true, depthWrite: false, blending: THREE.NormalBlending, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat); mesh.frustumCulled = false;

  // back-to-front order along the view axis, re-sorted only when that axis (in the splats' own space) has turned
  const depth = new Float32Array(n), keys = new Uint32Array(n), counts = new Uint32Array(65536), sorted = new Uint32Array(n);
  const mv = new THREE.Matrix4(), last = new THREE.Vector4(9, 9, 9, 9);
  const sort = () => {
    const e = mv.elements, zx = e[2], zy = e[6], zz = e[10], zw = e[14];
    if (Math.abs(zx - last.x) + Math.abs(zy - last.y) + Math.abs(zz - last.z) < 2e-3 && Math.abs(zw - last.w) < 2e-3 * Math.abs(zw)) return;
    last.set(zx, zy, zz, zw);
    let lo = Infinity, hi = -Infinity;
    for (let k = 0; k < n; k++) { const i = ids[k] * 4, d = zx * pos[i] + zy * pos[i + 1] + zz * pos[i + 2]; depth[k] = d; if (d < lo) lo = d; if (d > hi) hi = d; }
    const s = 65535 / Math.max(1e-9, hi - lo); counts.fill(0);
    for (let k = 0; k < n; k++) { const q = ((depth[k] - lo) * s) | 0; keys[k] = q; counts[q]++; }      // view z: more negative = farther
    for (let q = 1; q < 65536; q++) counts[q] += counts[q - 1];
    for (let k = n - 1; k >= 0; k--) sorted[--counts[keys[k]]] = k;
    for (let k = 0; k < n; k++) order[k] = ids[sorted[k]];
    idx.needsUpdate = true; onSort && onSort();
  };
  const vp = new THREE.Vector4();
  mesh.onBeforeRender = (renderer, scene, camera) => {
    mv.multiplyMatrices(camera.matrixWorldInverse, mesh.matrixWorld); sort();
    renderer.getCurrentViewport(vp); mat.uniforms.uViewport.value.set(vp.z, vp.w);       // this view's box, in device px
  };
  mesh.dispose = () => { geo.dispose(); mat.dispose(); Object.values(mat.uniforms).forEach(u => u.value && u.value.dispose && u.value.dispose()); };
  return mesh;
}
