// Optional sound. Off until the visitor turns it on (browsers only allow audio after a click), never stored.
// Everything is synthesised with Web Audio, no files: a paper tick, a pin pressing in, a soft chime per project.
let ac = null, out = null, noise = null, on = false, lastTick = 0;
const subs = new Set();

function ctx() {
  if (ac) return ac;
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return null;
  ac = new AC(); out = ac.createGain(); out.gain.value = .55; out.connect(ac.destination);
  noise = ac.createBuffer(1, ac.sampleRate * .2, ac.sampleRate);
  const d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  return ac;
}
const ready = () => on && ac && ac.state === 'running' && !document.hidden;

function env(g, t, peak, a, r) { g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(peak, t + a); g.gain.exponentialRampToValueAtTime(.0001, t + a + r); }

export const sound = {
  get on() { return on; },
  set(v) {
    on = v;
    if (v && ctx()) ac.resume();
    subs.forEach(f => f(v));
  },
  onChange(f) { subs.add(f); },

  /** paper tick: a short filtered noise burst. level 0..1 */
  tick(level = 1) {
    if (!ready()) return;
    const t = ac.currentTime; if (t - lastTick < .05) return; lastTick = t;
    const src = ac.createBufferSource(), bp = ac.createBiquadFilter(), g = ac.createGain();
    src.buffer = noise; bp.type = 'bandpass'; bp.frequency.value = 2600 + Math.random() * 600; bp.Q.value = 1.4;
    env(g, t, .32 * level, .002, .055);
    src.connect(bp).connect(g).connect(out); src.start(t); src.stop(t + .08);
  },

  /** a push pin seating: a small click on top of a low thump */
  pin() {
    if (!ready()) return;
    const t = ac.currentTime;
    const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.setValueAtTime(170, t); o.frequency.exponentialRampToValueAtTime(90, t + .06);
    env(g, t, .22, .003, .07); o.connect(g).connect(out); o.start(t); o.stop(t + .1);
    this.tick(.55);
  },

  /** a soft two-partial chime, pitched per chapter (pentatonic, so any order sounds fine) */
  chime(i = 0) {
    if (!ready()) return;
    const t = ac.currentTime, steps = [0, 2, 4, 7, 9, 12, 14, 16], f = 523.25 * 2 ** (steps[i % steps.length] / 12);
    [[f, .07], [f * 2.01, .025]].forEach(([fr, a]) => {
      const o = ac.createOscillator(), g = ac.createGain(); o.type = 'sine'; o.frequency.value = fr;
      env(g, t, a, .012, 1.1); o.connect(g).connect(out); o.start(t); o.stop(t + 1.2);
    });
  },
};
