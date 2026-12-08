// The light switch: a ball-chain pull cord hanging from the header, like an old ceiling bulb. Drag the knob down (it
// stretches against a soft resistance) and let go past the click point, or just click / tap / press Enter: the cord
// pulls, clicks, springs back up and swings. The new theme spreads out from the knob as a circle (View Transitions).
// It is a real switch for assistive tech (role=switch, aria-checked), only it doesn't look like a button.
import gsap from 'gsap';
import { theme } from '../theme.js';
import { prefs } from '../prefs.js';
import { sound } from '../sound.js';

const root = document.documentElement;
const CLICK = 26, MAX = 74; // px of pull that clicks the switch; the most the cord stretches

export function initCord() {
  const el = document.getElementById('cord'); if (!el) return;
  const knob = el.querySelector('.cord-knob');
  const s = { pull: 0, rot: 0 };
  const paint = () => { el.style.setProperty('--pull', s.pull.toFixed(1) + 'px'); el.style.rotate = s.rot.toFixed(2) + 'deg'; };
  const sync = () => el.setAttribute('aria-checked', String(theme.dark));
  sync(); theme.on(sync);

  // the theme change, spreading from the knob
  function flip() {
    const b = knob.getBoundingClientRect(), x = b.left + b.width / 2, y = b.top + b.height / 2;
    const go = () => theme.set(!theme.dark);
    sound.pin();
    el.classList.add('used');
    if (!document.startViewTransition || !prefs.motion) return go();
    root.dataset.cut = 'theme';
    const vt = document.startViewTransition(go);
    vt.ready.then(() => {
      const r = Math.hypot(Math.max(x, innerWidth - x), Math.max(y, innerHeight - y));
      root.animate({ clipPath: [`circle(0px at ${x}px ${y}px)`, `circle(${r}px at ${x}px ${y}px)`] },
        { duration: 750, easing: 'cubic-bezier(.65,0,.25,1)', pseudoElement: '::view-transition-new(root)' });
    }).catch(() => {});
    vt.finished.finally(() => { if (root.dataset.cut === 'theme') delete root.dataset.cut; });
  }
  // let go: the cord springs back up past its rest and swings
  function release(kick = 0) {
    gsap.killTweensOf(s);
    if (!prefs.motion) { s.pull = 0; s.rot = 0; paint(); return; }
    gsap.to(s, { pull: 0, duration: .9, ease: 'elastic.out(1,.32)', onUpdate: paint });
    gsap.fromTo(s, { rot: s.rot + kick }, { rot: 0, duration: 1.6, ease: 'elastic.out(1,.18)', onUpdate: paint });
  }
  // click, tap or keyboard: one full pull
  function tug() {
    gsap.killTweensOf(s);
    if (!prefs.motion) return flip();
    gsap.to(s, { pull: CLICK + 12, duration: .16, ease: 'power2.in', onUpdate: paint, onComplete: () => { flip(); release((Math.random() - .5) * 10); } });
  }

  // dragging
  let drag = null;
  el.addEventListener('pointerdown', e => {
    if (e.button) return;
    e.preventDefault(); el.setPointerCapture(e.pointerId); gsap.killTweensOf(s);
    drag = { x: e.clientX, y: e.clientY, moved: false, clicked: false };
    sound.tick(.4);
  });
  el.addEventListener('pointermove', e => {
    if (!drag) return;
    const dy = Math.max(0, e.clientY - drag.y), dx = e.clientX - drag.x;
    if (Math.abs(dy) + Math.abs(dx) > 4) drag.moved = true;
    s.pull = MAX * (1 - Math.exp(-dy / MAX)); // stretches less the further it goes
    s.rot = Math.max(-18, Math.min(18, -dx * .35));
    if (!drag.clicked && s.pull > CLICK) { drag.clicked = true; sound.tick(.8); } // you feel it click on the way down
    paint();
  });
  const up = () => {
    if (!drag) return;
    const d = drag; drag = null;
    if (!d.moved) return tug();
    if (d.clicked) flip();
    release(-s.rot * .4);
  };
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', () => { drag = null; release(); });
  // keyboard (pointer clicks are handled above: detail > 0)
  el.addEventListener('click', e => { if (e.detail === 0) tug(); });
  // brushing past it sets it swinging
  el.addEventListener('pointerenter', e => { if (drag || !prefs.motion || e.pointerType !== 'mouse') return; gsap.fromTo(s, { rot: s.rot + (e.movementX > 0 ? -7 : 7) }, { rot: 0, duration: 1.4, ease: 'elastic.out(1,.2)', onUpdate: paint }); });
}
