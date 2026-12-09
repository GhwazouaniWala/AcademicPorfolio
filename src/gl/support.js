// Feature flags only, no Three.js: sections import this to decide whether to load the 3D stage lazily.
export const PHONE = matchMedia('(pointer:coarse)').matches || innerWidth < 760;
if (PHONE) document.documentElement.classList.add('phone');
export const GL_OK = (() => {
  if (new URLSearchParams(location.search).has('nogl')) return false;
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); } catch { return false; }
})();
// set at startup (not when the stage loads) so CSS that depends on it never shifts the layout after pins measure it
if (GL_OK) document.documentElement.classList.add('gl-on');
// ask the stage for a fresh frame (no-op until the stage has loaded)
export const invalidate = () => import('./stage.js').then(m => m.stage.invalidate());
