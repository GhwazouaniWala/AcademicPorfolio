// Light / dark theme. index.html sets data-theme on <html> before the first paint (stored choice, else the OS
// setting); this module changes it and tells the 3D scenes, which repaint their backgrounds to match.
import { PHONE } from './gl/support.js';
const root = document.documentElement, subs = new Set();
const meta = document.querySelector('meta[name=theme-color]');

export const theme = {
  get dark() { return root.dataset.theme === 'dark'; },
  set(dark) {
    root.dataset.theme = dark ? 'dark' : 'light';
    if (meta) meta.content = dark ? '#0F2C23' : '#E8E2D7';
    try { localStorage.setItem('theme', root.dataset.theme); } catch { /* storage blocked */ }
    subs.forEach(f => f(dark));
  },
  on(f) { subs.add(f); },
};
// the background of the project scene (gl/views/deck.js): one colour by day; lights off, each project's room
// is painted in its own. The text over it fades into the same colour (--room in sections.css).
export const ROOM = { light: 0xe8e2d7, dark: 0x113a2e, claimshield: 0x123f69, autopilot: 0x6e3018, solace: 0x0e4743 };
export const roomColor = id => theme.dark ? (PHONE ? null : ROOM[id]) ?? ROOM.dark : ROOM.light;
