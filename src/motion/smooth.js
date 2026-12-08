// Smooth momentum scrolling for the whole site with Lenis (darkroom.engineering), driven by GSAP's ticker so
// ScrollTrigger pins, the 3D views and the CSS scroll timelines all read the same, smoothed scroll position.
// Off when motion is off (native scrolling then). Touch keeps the device's own native scrolling.
import Lenis from 'lenis';
import 'lenis/dist/lenis.css';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { prefs } from '../prefs.js';

gsap.registerPlugin(ScrollTrigger);
export let lenis = null;

function start() {
  lenis = new Lenis({ lerp: .085, wheelMultiplier: 1, smoothWheel: true, syncTouch: false, anchors: false });
  lenis.on('scroll', ScrollTrigger.update);
}
function stop() { if (lenis) { lenis.destroy(); lenis = null; } }

export function initSmoothScroll() {
  gsap.ticker.add(t => { if (lenis) lenis.raf(t * 1000); });
  gsap.ticker.lagSmoothing(0);
  if (prefs.motion) start();
  prefs.on(v => { if (v && !lenis) start(); else if (!v) stop(); });
}

/** jump straight to a scroll position (camera cuts, returning from a teardown) */
export function jump(top) {
  if (lenis) { lenis.resize(); lenis.scrollTo(top, { immediate: true, force: true }); } // resize: it must know the page's height as it is now
  else window.scrollTo({ top, behavior: 'instant' });
}
/** glide to a scroll position (moving between projects in the deck) */
export function glide(top, duration = 1.6, easing = t => 1 - Math.pow(1 - t, 4)) {
  if (lenis) lenis.scrollTo(top, { duration, easing, force: true });
  else window.scrollTo({ top, behavior: prefs.motion ? 'smooth' : 'instant' });
}
