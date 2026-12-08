// CV and LinkedIn: a real, scannable QR code of my LinkedIn profile, made of small 3D tiles (a phone camera opens the
// profile, for someone reading the site on a laptop), next to a button that opens an email asking for the CV, in English or French.
// (Wala, 8 Dec 2026: the CV is not downloadable, so that Wala chooses who gets it. Never put the PDF back on the site.)
import { t as tr, LANG } from '../i18n.js';
import QRCode from 'qrcode';
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { prefs } from '../prefs.js';
import { GL_OK } from '../gl/support.js';
import { sound } from '../sound.js';

gsap.registerPlugin(ScrollTrigger);
const $ = id => document.getElementById(id);
const LINKEDIN = 'https://www.linkedin.com/in/ghazouani-wala-eddine/';
// the email that opens, ready to fill in
const MAIL = 'walaghazouani.work@gmail.com';
const ASK = {
  en: ['CV request', ['Hi Wala,', '', 'Could you send me your CV in English?', '', 'Name:', 'Company:', 'Role:', '', 'Thank you']],
  fr: ['Demande de CV', ['Bonjour Wala,', '', 'Pourriez-vous m’envoyer votre CV en français ?', '', 'Nom :', 'Entreprise :', 'Poste :', '', 'Merci']],
};
const mailto = l => `mailto:${MAIL}?subject=${encodeURIComponent(ASK[l][0])}&body=${ASK[l][1].map(encodeURIComponent).join('%0D%0A')}`;
const QUIET = 4; // modules of white border, needed for reliable scanning

export function initQR() {
  const qr = $('qr'), card = $('qrcard'), copy = $('cv-copy');
  let lang = 'en', keys = null; // keys: the 3D keycap view, when WebGL works

  // the code: drawn once as a CSS grid (the fallback, and what screen readers get), then as 3D keys when WebGL runs
  const code = QRCode.create(LINKEDIN, { errorCorrectionLevel: 'M' }), n = code.modules.size, d = code.modules.data;
  qr.style.setProperty('--n', n + QUIET * 2);
  let h = '';
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) if (d[y * n + x]) h += `<i style="grid-area:${y + QUIET + 1}/${x + QUIET + 1}"></i>`;
  qr.innerHTML = h;

  // for anyone whose browser opens no email app
  let back = 0;
  copy.addEventListener('click', async () => {
    let ok = true; try { await navigator.clipboard.writeText(MAIL); } catch { ok = false; }
    if (!ok) getSelection().selectAllChildren(copy.previousElementSibling); // the address, selected for them to copy
    copy.textContent = tr(ok ? 'Copied' : 'Selected'); clearTimeout(back); back = setTimeout(() => { copy.textContent = tr('Copy address'); }, 2000);
  });

  // the switch's thumb slides under the pressed option
  const seg = document.querySelector('#cv .seg'), thumb = seg.querySelector('.seg-thumb');
  const placeThumb = () => { const b = seg.querySelector('[aria-pressed=true]'); if (!b || !b.offsetWidth) return; thumb.style.width = b.offsetWidth + 'px'; thumb.style.translate = b.offsetLeft + 'px 0'; };
  thumb.style.transition = 'none'; placeThumb(); document.documentElement.classList.add('seg-ready');
  requestAnimationFrame(() => requestAnimationFrame(() => { thumb.style.transition = ''; }));
  new ResizeObserver(placeThumb).observe(seg);
  if (document.fonts) document.fonts.ready.then(placeThumb);

  function setLang(l) {
    if (l === lang) return;
    lang = l;
    seg.querySelectorAll('button').forEach(b => b.setAttribute('aria-pressed', String(b.dataset.lang === l)));
    placeThumb(); sound.tick(.7);
    $('cv-ask').href = mailto(l);
  }

  $('cv-ask').href = mailto(lang);
  setLang(LANG); // a page in French asks for the CV in French
  if (GL_OK) import('../gl/views/qrkeys.js').then(({ createQRKeys }) => { keys = createQRKeys($('qrview'), code.modules); });
  seg.addEventListener('click', e => { const b = e.target.closest('button'); if (b) setLang(b.dataset.lang); });

  // tilt toward the pointer
  card.addEventListener('pointermove', e => {
    if (!prefs.motion) return;
    const r = card.getBoundingClientRect();
    if (keys) { keys.tilt((e.clientX - r.left) / r.width - .5, (e.clientY - r.top) / r.height - .5); return; }
    gsap.to(qr, { rotateY: ((e.clientX - r.left) / r.width - .5) * 22, rotateX: -((e.clientY - r.top) / r.height - .5) * 22, duration: .4 });
  });
  card.addEventListener('pointerleave', () => keys ? keys.tilt(0, 0) : gsap.to(qr, { rotateX: 0, rotateY: 0, duration: .6, ease: 'elastic.out(1,.5)' }));

  // first time it scrolls into view, the tiles assemble from the centre
  ScrollTrigger.create({
    trigger: card, start: 'top 80%', once: true,
    onEnter: () => { if (prefs.motion && !keys) gsap.from(qr.children, { scale: 0, duration: .4, ease: 'back.out(2)', stagger: { grid: 'auto', from: 'center', amount: .8 }, clearProps: 'transform' }); },
  });
}
