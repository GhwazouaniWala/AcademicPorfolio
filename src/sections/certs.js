// Certificates as a visionOS-style window: one round 3D icon per certificate (src/gl/views/certicons.js), a label under
// each, and a segmented control that filters by issuer. Without WebGL the logo sits flat on a coloured plate.
// Everything shown comes from CERTIFICATES in the fact bank.
import { t as tr } from '../i18n.js';
import { CERTIFICATES } from '../data/facts.js';
import { GL_OK } from '../gl/support.js';
import { prefs } from '../prefs.js';
import { sound } from '../sound.js';

const $ = id => document.getElementById(id);
const ISSUERS = [
  { key: 'nvidia', test: /nvidia/i, short: 'NVIDIA DLI', name: 'NVIDIA', logo: '/logos/nvidia.svg' },
  { key: 'aws', test: /aws/i, short: 'AWS Academy', name: 'AWS', logo: '/logos/amazonwebservices.svg' },
  { key: 'ds365', test: /365/, short: '365 Data Science', name: '365 Data Science', logo: '/logos/365datascience.svg' },
];

export function initCerts() {
  const grid = $('certgrid'), seg = $('cert-filter');
  const items = CERTIFICATES.map((c, i) => ({ c, i, is: ISSUERS.find(x => x.test.test(c.issuer)) })).filter(x => x.is);
  grid.innerHTML = items.map(({ c, i, is }) => `<li class="cert" data-k="${is.key}">
    <button type="button" class="cert-icon is-${is.key}" aria-pressed="false" aria-label="${c.title}">
      <span class="cert-view" aria-hidden="true"></span><i class="cert-logo" style="--logo:url(${is.logo})" aria-hidden="true"></i></button>
    <h3 class="cert-t">${c.title}</h3><p class="cert-m">${is.short}${c.date ? ' · ' + c.date : ''}</p></li>`).join('');

  // filter: All, then each issuer, with counts
  const present = ISSUERS.filter(is => items.some(x => x.is === is)), count = is => items.filter(x => x.is === is).length;
  seg.innerHTML = `<i class="seg-thumb" aria-hidden="true"></i><button type="button" data-k="all" aria-pressed="true">${tr('All')} <span>${items.length}</span></button>`
    + present.map(is => `<button type="button" data-k="${is.key}" aria-pressed="false">${is.name} <span>${count(is)}</span></button>`).join('');
  const thumb = seg.querySelector('.seg-thumb');
  const placeThumb = () => { const b = seg.querySelector('[aria-pressed=true]'); if (!b || !b.offsetWidth) return; thumb.style.width = b.offsetWidth + 'px'; thumb.style.translate = b.offsetLeft + 'px 0'; };
  thumb.style.transition = 'none'; placeThumb(); requestAnimationFrame(() => requestAnimationFrame(() => { thumb.style.transition = ''; }));
  new ResizeObserver(placeThumb).observe(seg); if (document.fonts) document.fonts.ready.then(placeThumb);

  const lis = [...grid.children], icons = [];
  seg.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    seg.querySelectorAll('button').forEach(x => x.setAttribute('aria-pressed', String(x === b))); placeThumb(); sound.tick(.6);
    const k = b.dataset.k;
    lis.forEach((li, j) => { const off = k !== 'all' && li.dataset.k !== k; li.classList.toggle('off', off); icons[j] && icons[j].dim(off); });
  });

  // pointer and keyboard: hover tilts the icon toward the pointer, a click or Enter turns it over
  lis.forEach((li, j) => {
    const btn = li.querySelector('.cert-icon');
    btn.addEventListener('pointermove', e => { const r = btn.getBoundingClientRect(); icons[j] && icons[j].hover(true, (e.clientX - r.left) / r.width - .5, (e.clientY - r.top) / r.height - .5); });
    btn.addEventListener('pointerleave', () => icons[j] && icons[j].hover(false));
    btn.addEventListener('focus', () => icons[j] && btn.matches(':focus-visible') && icons[j].hover(true, 0, 0));
    btn.addEventListener('blur', () => icons[j] && icons[j].hover(false));
    btn.addEventListener('click', () => { const v = btn.getAttribute('aria-pressed') !== 'true'; btn.setAttribute('aria-pressed', String(v)); icons[j] && icons[j].flip(v); sound.tick(.6); });
  });

  if (!GL_OK) return;
  import('../gl/views/certicons.js').then(({ createCertIcon }) => {
    lis.forEach((li, j) => { const { c, is } = items[j]; icons[j] = createCertIcon(li.querySelector('.cert-view'), { key: is.key, issuerShort: is.short, date: c.date, index: j }); });
    // the icons pop in, one after another, the first time the window comes into view
    const enter = () => icons.forEach(ic => ic.enter());
    if (!prefs.motion) enter();
    else new IntersectionObserver((es, io) => { if (es.some(e => e.isIntersecting)) { enter(); io.disconnect(); } }, { threshold: .25 }).observe(grid);
    prefs.on(v => { if (!v) enter(); });
  }).catch(e => console.warn('3D certificate icons unavailable, keeping the flat logos.', e));
}
