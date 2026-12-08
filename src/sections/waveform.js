// The voice of the silma-tts-derja card. voiceLevels(t, n) drives its 3D equalizer: a gentle idle stand-in, or the real
// greeting's spectrum once /audio/greeting.wav exists (then the play button appears). No audio is ever faked.
// Without WebGL a flat ribbon of bars is drawn on the card's canvas instead.
import { t as tr } from '../i18n.js';
import { prefs } from '../prefs.js';
import { GL_OK, invalidate } from '../gl/support.js';

const $ = id => document.getElementById(id);
const FILE = '/audio/greeting.wav';
let analyser = null, data = null, audio = null;

export function voiceLevels(t, n) {
  if (analyser) analyser.getByteFrequencyData(data);
  return Array.from({ length: n }, (_, i) => { const u = i / (n - 1); return analyser ? data[Math.floor(u * data.length * .6)] / 255 : .2 + .17 * Math.sin(t * 1.8 + i * .32) * Math.sin(t * 1.1 + i * .09) + .06; });
}

export function initWaveform() {
  const cv = $('wavecv');
  if (!GL_OK && cv) canvas2D(cv, voiceLevels);

  // the real greeting, only if the file exists (the dev server answers missing files with index.html)
  fetch(FILE, { method: 'HEAD' }).then(r => {
    if (!r.ok || !(r.headers.get('content-type') || '').includes('audio')) return;
    const b = $('b-greet'); if (!b) return;
    b.hidden = false; $('wave-note').textContent = tr('Generated with silma-tts-derja.');
    b.addEventListener('click', () => {
      if (!audio) {
        audio = new Audio(FILE);
        const ac = new AudioContext(), src = ac.createMediaElementSource(audio);
        analyser = ac.createAnalyser(); analyser.fftSize = 256; data = new Uint8Array(analyser.frequencyBinCount);
        src.connect(analyser); analyser.connect(ac.destination);
        audio.addEventListener('ended', () => { b.textContent = tr('▶ Play a Derja greeting'); });
      }
      if (audio.paused) { audio.play(); b.textContent = 'Pause'; invalidate(); } else { audio.pause(); b.textContent = tr('▶ Play a Derja greeting'); }
    });
  }).catch(() => {});
}

// fallback: bars drawn in perspective on a 2D canvas
function canvas2D(cv, levels) {
  const g = cv.getContext('2d'); let raf = 0, visible = false;
  const size = () => { const r = cv.getBoundingClientRect(), d = Math.min(devicePixelRatio, 2); cv.width = r.width * d; cv.height = r.height * d; g.setTransform(d, 0, 0, d, 0, 0); };
  const frame = now => {
    const w = cv.clientWidth, h = cv.clientHeight, L = levels(now / 1000, 32); g.clearRect(0, 0, w, h);
    L.forEach((v, i) => { const u = i / 31, depth = .55 + .45 * Math.sin(u * Math.PI), x = w * (.08 + u * .84), bh = v * h * .7 * depth, bw = w / 32 * .55 * depth;
      g.fillStyle = u > .45 && u < .55 ? '#FF5A1F' : '#FFB08A'; g.beginPath(); g.roundRect(x, h * .82 - bh, bw, bh, bw / 2); g.fill(); });
    if (visible && prefs.motion) raf = requestAnimationFrame(frame);
  };
  size(); frame(0);
  new ResizeObserver(() => { size(); frame(performance.now()); }).observe(cv);
  new IntersectionObserver(([e]) => { visible = e.isIntersecting; cancelAnimationFrame(raf); if (visible) raf = requestAnimationFrame(frame); }).observe(cv);
}
