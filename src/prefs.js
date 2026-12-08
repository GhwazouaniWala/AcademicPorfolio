// Motion preference: the visitor's choice wins, otherwise the OS reduced-motion setting.
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
let stored = null;
try { stored = localStorage.getItem('motion'); } catch { /* storage blocked */ }
const subs = new Set();

export const prefs = {
  motion: stored ? stored === 'on' : !reduce,
  set(v) {
    this.motion = v;
    try { localStorage.setItem('motion', v ? 'on' : 'off'); } catch { /* storage blocked */ }
    subs.forEach(f => f(v));
  },
  on(f) { subs.add(f); },
};
