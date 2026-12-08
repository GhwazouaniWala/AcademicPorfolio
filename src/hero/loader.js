// The hero portrait: Wala's photo with a lens that reveals the tools he uses (src/hero/reveal.js; 3D logos in hero/logos3d.js).
import { initReveal } from './reveal.js';

export const hero = { dive() {} };

export function initHero() {
  const el = document.getElementById('reveal');
  if (el) initReveal(el);
}
