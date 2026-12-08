// Camera cuts: in-page navigation moves like a camera instead of scrolling the page. Going down, the current view
// pushes in and blurs as if the camera flew through it, and the destination arrives from depth; going up, the camera
// pulls back. Built on the View Transitions API (styles in src/styles/motion.css); with motion off, or in a browser
// without it, links behave as before.
import { prefs } from '../prefs.js';
import { sound } from '../sound.js';
import { jump } from './smooth.js';

const can = () => prefs.motion && typeof document.startViewTransition === 'function';
let seq = 0; // a newer cut replaces an older one; only the newest clears the direction flag

/** run `update` (which moves the page) as a camera move. dir: 'down' (push in), 'up' (pull back), 'sheet' (a page slides up
 *  over this one) or 'unsheet' (it slides back down). */
export function cut(update, dir = 'down') {
  if (!can()) { update(); return Promise.resolve(); }
  const root = document.documentElement, my = ++seq;
  root.dataset.cut = dir; sound.tick(.4);
  let ran = false;
  const t = document.startViewTransition(() => { ran = true; return update(); });
  // a skipped transition (a newer cut, or skipTransition below) rejects these: that is expected, not an error
  t.ready.catch(() => {}); t.updateCallbackDone.catch(() => {});
  // if the page can't render a frame to capture (a background tab), skip the camera move rather than stall the jump
  setTimeout(() => { if (!ran) t.skipTransition(); }, 500);
  return t.finished.catch(() => {}).finally(() => { if (my === seq) delete root.dataset.cut; });
}

export function initCameraCuts() {
  document.addEventListener('click', e => {
    if (e.defaultPrevented || e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    const a = e.target.closest('a[href^="#"]'); if (!a || !can()) return;
    const id = decodeURIComponent(a.getAttribute('href').slice(1)), target = id && document.getElementById(id);
    if (!target) return;
    e.preventDefault();
    const dir = target.getBoundingClientRect().top >= 0 ? 'down' : 'up';
    // setting the hash jumps there at once (and closes an open teardown); the transition makes the jump a camera move.
    // A pinned section (hero, deck, binder) lands at the start of its pin, not wherever its pinned frame happens to sit.
    cut(() => {
      target.style.transform = ''; // measure where the section really sits, not where its scroll transform has pushed it (it is set again on the next scroll)
      const sp = target.parentElement && target.parentElement.classList.contains('pin-spacer') ? target.parentElement : null;
      const top = sp ? sp.getBoundingClientRect().top + scrollY - document.querySelector('header').offsetHeight
        : target.getBoundingClientRect().top + scrollY - (parseFloat(getComputedStyle(document.documentElement).scrollPaddingTop) || 0);
      const hh = document.querySelector('header').offsetHeight;
      jump(id === 'work' ? target.getBoundingClientRect().top + scrollY - hh : id === 'about' ? target.parentElement.getBoundingClientRect().top + scrollY - hh : Math.max(0, top)); // these two hold themselves under the header
      // record the place in the address bar; the hashchange also closes an open teardown
      if (location.hash !== '#' + id) { history.pushState(null, '', '#' + id); dispatchEvent(new HashChangeEvent('hashchange')); }
    }, dir);
  });
}
