import { boot } from './boot.js';
import { t, translatePage, initLang } from './i18n.js';
import './styles/base.css';
import './styles/motion.css';
import './styles/sections.css';
import './styles/walls.css';
import './styles/about.css';
import './styles/phone.css';
import { initWalls } from './walls.js';
import { prefs } from './prefs.js';
import { renderReel, renderTables, renderWhere, splitHeadings, initSignoff } from './sections/content.js';
import { initQR } from './sections/qr.js';
import { initCerts } from './sections/certs.js';
import { initBinder } from './sections/binder.js';
import { initPegboard } from './sections/pegboard.js';
import { initWaveform } from './sections/waveform.js';
import { initModels } from './sections/models.js';
import { initMore } from './sections/more.js';
import { initAbout } from './sections/about.js';
import { initRoles } from './sections/roles.js';
import { createDeckController } from './sections/deck.js';
import { initTeardown } from './teardown/state.js';
import { initMotion } from './motion/index.js';
import { initHero } from './hero/loader.js';
import { initNotes } from './motion/notes.js';
import { initCameraCuts } from './motion/camera.js';
import { initSmoothScroll, jump } from './motion/smooth.js';
import { initMenu } from './sections/menu.js';
import { initCord } from './motion/cord.js';
import { GL_OK, PHONE } from './gl/support.js';
import { sound } from './sound.js';

// placeholders (SLOT captions) never ship: they exist in `npm run dev` only
if (!import.meta.env.DEV) document.querySelectorAll('.dev-only').forEach(el => el.remove());

// the header's height, so the full-screen project scene fits exactly below it
const setHH = () => document.documentElement.style.setProperty('--hh', document.querySelector('header').offsetHeight + 'px');
setHH(); new ResizeObserver(setHH).observe(document.querySelector('header'));
translatePage();    // before anything reads or splits the page's text
initWalls();        // dark mode's painted walls, behind everything
initSmoothScroll(); // Lenis momentum scrolling, synced with GSAP
// the depth world behind the page: the camera flies through it as you scroll (loaded after the page is up)
if (GL_OK && !PHONE) { if (window.requestIdleCallback) requestIdleCallback(loadWorld, { timeout: 1500 }); else setTimeout(loadWorld, 600); }
function loadWorld() { import('./gl/world.js').then(m => m.createWorld()).catch(e => console.warn('Depth world unavailable.', e)); }

renderReel();     // card list: the no-WebGL fallback for the chapters
renderTables();
renderWhere();
splitHeadings(); initSignoff();
initBinder();
initPegboard();
initQR();
initCerts();
initModels();     // renders the model cards, including the greeting button that initWaveform wires
initWaveform();
const chapters = createDeckController();
initMore();
initRoles();
initAbout();

initNotes();      // pinned paper swings (after the pegboard and chapters have rendered their notes)

const mb = document.getElementById('motion');
const sync = () => mb.setAttribute('aria-pressed', String(prefs.motion));
sync();
mb.addEventListener('click', () => { prefs.set(!prefs.motion); sync(); sound.tick(.6); });
// sound starts only from this click (browsers block audio before one) and is never remembered
const sb = document.getElementById('sound');
sb.addEventListener('click', () => { sound.set(!sound.on); sb.setAttribute('aria-pressed', String(sound.on)); sound.pin(); });

// touch screens keep page scroll over the 3D stage, so turning is mouse-only
if (matchMedia('(pointer:coarse)').matches) {
  document.querySelector('#teardown .hint').textContent = t('Tap a layer or a row');
  ['more-hint', 'roles-hint'].forEach(id => { document.getElementById(id).textContent = t('Tap one'); });
}

initTeardown();
initMotion(chapters);
initCameraCuts();   // in-page links move like a camera (View Transitions)
initHero();
initLang(jump);   // the EN / FR switch
initMenu();       // phones: the menu
initCord();       // the pull-cord light switch (dark mode)
boot();           // lift the loading screen once the fonts and the portrait are ready
