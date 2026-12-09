// The wall behind the page. By day it is one warm stone colour (never plain white). In dark mode: Pulling the cord doesn't turn the page black: the daylight goes and the studio is
// lit by one warm lamp, its walls painted in the colours of Tunisia. Each section has its own paint (styles/walls.css).
// Deliberately no purple and no coloured glows: that look says "made by AI" (Wala, 8 Dec 2026).
// Two layers take turns: the hidden one is painted with the next colour, then fades in over the other (so a change costs
// one repaint, not one per frame).
import { PHONE } from './gl/support.js';
const PAINT = { s01: 'pine', work: 'pine', more: 'sea', teardown: 'sea', about: 'pine', models: 'blue', skills: 'olive', roles: 'brick', revs: 'pine', certs: 'blue', cv: 'sea', signoff: 'ember' };
// the project scene: the wall (which shows through the header) matches the room of the project on screen
const ROOMS = { solace: 'teal', claimshield: 'blue', autopilot: 'brick' };
let here = 's01', room = null, show = () => {};
export function setRoom(id) { room = ROOMS[id] || null; if (here === 'work') show(); }

export function initWalls() {
  const wall = document.createElement('div'); wall.className = 'wall'; wall.setAttribute('aria-hidden', 'true');
  wall.innerHTML = '<i data-paint="pine" class="on"></i><i></i>';
  document.body.prepend(wall);
  const [a, b] = wall.children;
  let front = a;
  show = () => {
    const paint = PHONE ? (here === 'signoff' ? 'ember' : 'pine') : (here === 'work' && room) || PAINT[here] || 'pine';
    if (front.dataset.paint === paint) return;
    const next = front === a ? b : a;
    next.dataset.paint = paint; next.offsetWidth; // painted before it fades in
    next.classList.add('on'); front.classList.remove('on'); front = next;
  };
  // the section across the middle of the screen sets the colour
  const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { here = e.target.id; show(); }
    // back up to About, which was still there underneath the projects
    else if (e.target.id === 'work' && e.boundingClientRect.top > 0) { here = 'about'; show(); } }), { rootMargin: '-50% 0px -50% 0px' });
  document.querySelectorAll('main section').forEach(s => io.observe(s));
}
