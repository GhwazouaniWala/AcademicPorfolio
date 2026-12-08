// Photo relief: a high-resolution cut-out photo pushed into 3D by its depth map (estimated from the photo), so it
// turns and catches the light like an object while every pixel is the real photograph.
// Files (made by the capture pipeline): <base>.webp (RGBA), <base>-depth.png (0 far .. 255 near), <base>.json
// ({ aspect, face: { u, v, w, h }, hairTop } in uv).
import * as THREE from 'three';

const VERT = /* glsl */`
uniform sampler2D uDepth; uniform float uRelief, uReveal;
varying vec2 vUv; varying vec3 vPos;
void main() {
  vUv = uv;
  // the relief grows out of the flat photo while it is revealed
  float z = texture2D(uDepth, uv).r * uRelief * smoothstep(0., 1., uReveal);
  vec3 p = vec3(position.xy, z);
  vPos = p;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.);
}`;

const FRAG = /* glsl */`
uniform sampler2D uMap, uDepth; uniform vec2 uTexel, uFade; uniform float uRelief, uReveal, uLampK, uOpacity, uFaceU;
uniform vec3 uLamp; uniform vec2 uSize;
varying vec2 vUv; varying vec3 vPos;
void main() {
  vec4 c = texture2D(uMap, vUv);
  // a scan line sweeps up the photo; below the shoulders it dissolves along a line that curves up to the sides,
  // which turns the photo's straight cut into a bust
  float k = clamp((uReveal * 1.25 - vUv.y) / .25, 0., 1.);
  float du = vUv.x - uFaceU;
  float a = c.a * uOpacity * k * smoothstep(uFade.x, uFade.y, vUv.y - .9 * du * du);
  if (a < .004) discard;
  vec3 col = mix(c.rgb, vec3(1., .42, .16), k * (1. - k) * 2.2);
  // surface direction from the depth map, so the work lamp rakes across the face
  float dx = texture2D(uDepth, vUv + vec2(uTexel.x, 0.)).r - texture2D(uDepth, vUv - vec2(uTexel.x, 0.)).r;
  float dy = texture2D(uDepth, vUv + vec2(0., uTexel.y)).r - texture2D(uDepth, vUv - vec2(0., uTexel.y)).r;
  vec3 n = normalize(vec3(-dx * uRelief / (2. * uTexel.x * uSize.x), -dy * uRelief / (2. * uTexel.y * uSize.y), 1.));
  vec3 L = uLamp - vPos; float dist = length(L); L /= dist;
  float diff = max(dot(n, L), 0.), fall = 1. / (1. + dist * dist * .35);
  col *= 1. + uLampK * fall * (.32 * diff - .06);
  col += uLampK * fall * .07 * pow(max(dot(n, normalize(L + vec3(0., 0., 1.))), 0.), 24.);
  gl_FragColor = vec4(col, a);
}`;

const loadTex = url => new THREE.TextureLoader().loadAsync(url);

export async function loadRelief(base) {
  const [map, depth, meta] = await Promise.all([loadTex(base + '.webp'), loadTex(base + '-depth.png'), fetch(base + '.json').then(r => { if (!r.ok) throw new Error(base + '.json ' + r.status); return r.json(); })]);
  // the photo's own colours are display colours: sampled and written as is (no tone mapping, no conversion)
  map.colorSpace = THREE.NoColorSpace; map.anisotropy = 8;
  depth.colorSpace = THREE.NoColorSpace; depth.minFilter = THREE.LinearFilter; depth.generateMipmaps = false;
  return { map, depth, meta };
}

// height: world height of the whole photo; relief: depth displacement as a fraction of that height
// fade: the uv height band (lo..hi, measured up the face's centre line) over which the lower body dissolves
export function createRelief({ map, depth, meta }, { height = 2.4, relief = .16, segments = 360, fade = [0, .14] } = {}) {
  const width = height * meta.aspect;
  const geo = new THREE.PlaneGeometry(width, height, Math.round(segments * meta.aspect), segments);
  const mat = new THREE.ShaderMaterial({
    vertexShader: VERT, fragmentShader: FRAG,
    uniforms: {
      uMap: { value: map }, uDepth: { value: depth }, uTexel: { value: new THREE.Vector2(1 / depth.image.width, 1 / depth.image.height) },
      uSize: { value: new THREE.Vector2(width, height) }, uRelief: { value: relief * height }, uReveal: { value: 1 }, uFade: { value: new THREE.Vector2(fade[0], fade[1]) }, uFaceU: { value: meta.face.u },
      uLamp: { value: new THREE.Vector3(0, 0, 2) }, uLampK: { value: 0 }, uOpacity: { value: 1 },
    },
    transparent: true, depthWrite: true, side: THREE.DoubleSide,
  });
  const mesh = new THREE.Mesh(geo, mat);
  // centre the mesh on the middle of the face, so the head sits where the scene expects it
  geo.translate(-(meta.face.u - .5) * width, -(meta.face.v - .5) * height, 0);
  mesh.userData.faceHeight = meta.face.h * height;
  const inv = new THREE.Matrix4();
  // the lamp position is given in world space; the shader wants it in the mesh's own space
  mesh.setLamp = (world, k) => { inv.copy(mesh.matrixWorld).invert(); mat.uniforms.uLamp.value.copy(world).applyMatrix4(inv); mat.uniforms.uLampK.value = k; };
  return mesh;
}
