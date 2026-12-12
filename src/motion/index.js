// Motion layer: each sheet's signature move. Everything here is reverted when motion is off.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { prefs } from '../prefs.js';
import { buildAbout } from '../sections/about.js';
import { PHONE } from '../gl/support.js';
import { hero } from '../hero/loader.js';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.clearScrollMemory('manual'); // else each refresh hands scroll restoring back to the browser, and Back jumps before a project's page has slid away
const root = document.documentElement, $ = id => document.getElementById(id), on = () => root.classList.contains('mo');
const fine = matchMedia('(pointer:fine)').matches;
const CSS_VIEW = CSS.supports('animation-timeline: view()'); // scroll-driven CSS animations (Baseline since Firefox 159)
let ctx = null, gallery = null, binderST = null;
const dollied = []; // sections moved by the camera transitions (styles reset when motion turns off)

/* ---------- pointer-driven bits ---------- */
function wirePointer() {
  // the orange buttons lean toward the pointer (one reused tween per axis, not a new tween per mouse move)
  if (fine) document.querySelectorAll('.btn.go, button.go').forEach(b => {
    const qx = gsap.quickTo(b, 'x', { duration: .3, ease: 'power3.out' }), qy = gsap.quickTo(b, 'y', { duration: .3, ease: 'power3.out' });
    b.addEventListener('pointermove', e => { if (!on()) return; const r = b.getBoundingClientRect(); qx((e.clientX - r.left - r.width / 2) * .25); qy((e.clientY - r.top - r.height / 2) * .35); });
    b.addEventListener('pointerleave', () => gsap.to(b, { x: 0, y: 0, duration: .6, ease: 'elastic.out(1,.4)', overwrite: true }));
  });
  // panels without 3D inside lean toward the pointer in perspective, like objects on the desk
  if (fine) document.querySelectorAll('.tw, .cvside, .spec').forEach(p => {
    const rx = gsap.quickTo(p, 'rotationX', { duration: .6, ease: 'power3.out' }), ry = gsap.quickTo(p, 'rotationY', { duration: .6, ease: 'power3.out' });
    gsap.set(p, { transformPerspective: 1100 });
    p.addEventListener('pointermove', e => { if (!on()) return; const r = p.getBoundingClientRect(); ry(((e.clientX - r.left) / r.width - .5) * 7); rx(-((e.clientY - r.top) / r.height - .5) * 6); });
    p.addEventListener('pointerleave', () => { rx(0); ry(0); });
  });
  // binder (laptops): a click on a page turns to the next one (phones turn them by scrolling only)
  if (!PHONE) $('flipbook').addEventListener('click', e => {
    if (!binderST || e.target.closest('a')) return;
    const n = document.querySelectorAll('#flipbook .page').length - 1, k = Math.min(n, Math.floor(binderST.progress * n + .001) + 1);
    scrollTo({ top: binderST.start + (binderST.end - binderST.start) * k / n, behavior: 'smooth' });
  });
}

/* ---------- timelines ---------- */
// where About stops: under the header, or, when it is taller than the screen, with its foot at the screen's foot
function stick() { const h = $('about'); h.style.setProperty('--stick', Math.min(document.querySelector('header').offsetHeight, root.clientHeight - h.offsetHeight) + 'px'); }
new ResizeObserver(stick).observe($('about')); addEventListener('resize', stick);

function build() {
  root.classList.add('mo'); stick();
  const top = `top ${document.querySelector('header').offsetHeight}px`;
  ctx = gsap.context(() => {
    gsap.to('#prog', { scaleX: 1, ease: 'none', scrollTrigger: { start: 0, end: 'max', scrub: .3 } });

    // 01 · name rises letter by letter, the portrait rises in; scrolling on, the portrait leans in and fades while the
    // text drifts up and out (--fade, read by motion.css: it works whether or not the text blocks are boxes)
    const tl = gsap.timeline({ defaults: { ease: 'power3.out' }, paused: !!$('boot') });
    if ($('boot')) addEventListener('booted', () => tl.play(), { once: true }); // after the loading screen
    tl.from('#s01 .ch', { yPercent: 110, opacity: 0, stagger: .025, duration: .9 })
      .from('#s01 .eb, #s01 .tag, #s01 .proof, #s01 .mut, #s01 .row', { y: 20, opacity: 0, stagger: .08, duration: .7, clearProps: 'transform,opacity' }, .3)
      .from('#reveal .rv-photo, #reveal .rv-stack, #reveal .rv-logos', { y: 60, opacity: 0, duration: 1.2, clearProps: 'transform,opacity' }, .15)
      .from('#reveal .rv-hint', { opacity: 0, y: 10, duration: .6 }, 1.1);
    // the projects slide up over About as a rounded sheet, while it steps back (the sticking is CSS: about.css)
    if (PHONE) gallery.arrive(1); // phones: the projects simply scroll in
    else if (root.classList.contains('gl-on')) gsap.timeline({ defaults: { ease: 'none' }, scrollTrigger: { trigger: '#work', start: 'top bottom', end: top, scrub: true, onUpdate: s => gallery.arrive(s.progress), onRefresh: s => gallery.arrive(s.progress) } })
      .fromTo('#about', { scale: 1, opacity: 1 }, { scale: .92, opacity: .3 }, 0)
      .fromTo('.chapters', { scale: .9, borderRadius: 48 }, { scale: 1, borderRadius: 0 }, 0);

    // 03 · the projects: the full-screen card scene
    gallery.build(top);
    buildAbout();

    // every sheet title arrives word by word, rising and going from blurred to sharp
    gsap.utils.toArray('.sheet h2:not(#td-h, #s-h)').forEach(h => gsap.from(h.querySelectorAll('.w > span'), { yPercent: 90, opacity: 0, stagger: .06, duration: .9, ease: 'power3.out', clearProps: 'transform,opacity', scrollTrigger: { trigger: h, start: 'top 88%' } }));

    // more projects: the rows rise in one after the other
    gsap.from('#more-list li', { y: 44, opacity: 0, stagger: .09, duration: .9, ease: 'power3.out', clearProps: 'transform,opacity', scrollTrigger: { trigger: '#more-list', start: 'top 86%' } });

    // 04 + 07 · table rows slide in (the browser ties them to scroll itself where it can: see sections.css)
    if (!CSS_VIEW) gsap.utils.toArray('#models tbody tr, #certs tbody tr').forEach(r => gsap.from(r, { opacity: 0, y: 18, duration: .6, scrollTrigger: { trigger: r, start: 'top 90%' } }));

    // 05 · tools fade onto the pegboard; the drop and the swing on each peg come from motion/notes.js
    gsap.from('#pegboard .tool', { opacity: 0, duration: .45, stagger: .012, clearProps: 'opacity', scrollTrigger: { trigger: '#pegboard', start: 'top 82%' } });

    // roles: the badges drop from the rail on their lanyards, one after the other, and bounce to a stop
    gsap.from('#badges .bd-drop', { y: -620, duration: 1.7, stagger: .13, ease: 'elastic.out(.75,.62)', clearProps: 'transform', scrollTrigger: { trigger: '#badges', start: 'top 72%' } });

    // 06 · Experience: the binder's pages turn one by one with the scroll (motion off: everything on one sheet)
    const pages = gsap.utils.toArray('#flipbook .page');
    if (pages.length) {
      pages.forEach((p, i) => gsap.set(p, { z: -i * .8 })); // first page on top in the 3D stack
      const bt = gsap.timeline({ scrollTrigger: { trigger: '#revs', start: top, end: `+=${pages.length * (PHONE ? 45 : 40)}%`, scrub: .5, pin: true } });
      pages.slice(0, -1).forEach((p, i) => bt.to(p, { rotateY: -176, duration: 1, ease: 'power1.inOut' }, i));
      binderST = bt.scrollTrigger;
    }

    // 08 · the closing headline slides in across the portrait as the section arrives (its two copies move as one, so the
    // colour change sweeps through the letters), then the signature writes itself
    gsap.fromTo('.so-big > span', { x: () => innerWidth * .18 }, { x: 0, ease: 'none', scrollTrigger: { trigger: '#s-h', start: 'top bottom', end: '+=26%', scrub: .8, invalidateOnRefresh: true } });
    gsap.fromTo('.sig path', { strokeDashoffset: 1 }, { strokeDashoffset: 0, duration: 1.6, ease: 'power1.inOut', scrollTrigger: { trigger: '.so-sign', start: 'top 80%' } });

    // soft rise-in for the studio pieces as they arrive (CSS scroll timelines do most of them where supported)
    if (!CSS_VIEW) gsap.utils.toArray('.safari, .qrcard, .cvside, .pegwrap, .vwin').forEach(el => gsap.from(el, { y: 48, opacity: 0, duration: .9, ease: 'power3.out', clearProps: 'transform,opacity', scrollTrigger: { trigger: el, start: 'top 88%' } }));
    // sticky notes fade in; the drop and the swing as they settle come from motion/notes.js (no transform tweens here)
    gsap.utils.toArray('.sh>.eb, .signoff-note, .qr-note').forEach(el => gsap.from(el, { opacity: 0, duration: .5, clearProps: 'opacity', scrollTrigger: { trigger: el, start: 'top 90%' } }));

    // camera transitions for every section (the pinned ones have their own): it arrives from a little depth, low and
    // faint, settles, then drifts up past the camera and fades as it leaves. Transform and opacity only (no blur:
    // a blur filter on a whole section repaints it every frame, which is what made scrolling stutter).
    // The section's 3D views fade with it (gl/stage.js reads section._fade). Created after every pin above, so the
    // pins' extra scroll is already counted when these are measured.
    // (the binder's section is pinned, so on laptops it keeps clear of the camera moves; phones never move whole sections)
    gsap.utils.toArray('main > .sheet').filter(s => !['s01', 'work', 'about', 'teardown', ...(PHONE ? [] : ['revs'])].includes(s.id)).forEach(sec => {
      // phones scroll on their own thread: moving whole sections from script on every frame lags behind it and shakes.
      // There, each block makes one short move as it arrives, and then it is left alone.
      if (PHONE) { if (!['more', 'roles', 'signoff'].includes(sec.id)) [...sec.children].slice(1).forEach(c => gsap.from(c, { y: 44, duration: .9, ease: 'power3.out', clearProps: 'transform', scrollTrigger: { trigger: c, start: 'top 96%', once: true } })); return; }
      sec.classList.add('dolly');
      const apply = (sc, y, o) => {
        sec.style.transform = `translate3d(0,${y.toFixed(1)}px,0) scale(${sc.toFixed(4)})`;
        sec.style.opacity = o.toFixed(3); sec._fade = o;
      };
      const upd = self => {
        const vh = innerHeight, max = ScrollTrigger.maxScroll(window), total = self.end - self.start;
        const px = gsap.utils.clamp(0, total, self.scroll() - self.start);
        // near the foot of the page there may be less than the usual run-up: the section still lands fully in focus
        const ein = Math.min(1, px / Math.max(1, Math.min(vh * .72, (max - self.start) * .9)));
        // a section that can't scroll fully off the page (the last ones) never starts leaving
        const eout = self.end <= max + 1 ? gsap.utils.clamp(0, 1, (px - (total - vh * .62)) / (vh * .62)) : 0;
        if (eout > 0) { const e = eout * eout; apply(1 + .04 * e, -60 * e, 1 - .8 * e); }                 // drifting past the camera
        else { const e = 1 - Math.pow(1 - ein, 3); apply(.94 + .06 * e, 90 * (1 - e), .25 + .75 * e); }   // arriving from depth
      };
      dollied.push({ sec, upd, st: ScrollTrigger.create({ trigger: sec, start: 'top bottom', end: 'bottom top', onUpdate: upd, onToggle: t => sec.classList.toggle('moving', t.isActive) }) });
    });
    ScrollTrigger.sort(); // refresh in page order whatever the creation order

    // sheet counter in the header
    const secs = gsap.utils.toArray('main section');
    secs.forEach((s, i) => ScrollTrigger.create({
      trigger: s, start: 'top center', end: 'bottom center',
      onToggle: t => t.isActive && ($('brand').innerHTML = `WG<span class="brand-n"> · ${String(i + 1).padStart(2, '0')} / ${secs.length}</span>`),
    }));
  });
}

function unbuild() {
  if (ctx) ctx.revert();
  dollied.splice(0).forEach(({ sec: s }) => { s.style.transform = s.style.opacity = ''; s._fade = 1; s.classList.remove('dolly'); });
  gallery.arrive(1); ctx = null; binderST = null; gallery.unbuild(); root.classList.remove('mo');
  $('brand').textContent = 'WG';
}

export function initMotion(galleryCtl) {
  gallery = galleryCtl;
  wirePointer();
  // the camera transforms on the sections would skew ScrollTrigger's measurements: lift them while it measures,
  // then put every section back where its scroll position says it is
  ScrollTrigger.addEventListener('refreshInit', () => dollied.forEach(d => { d.sec.style.transform = ''; }));
  ScrollTrigger.addEventListener('refresh', () => dollied.forEach(d => d.upd(d.st)));
  // teardown opened or closed: layout height changed, and the parts list slides in
  addEventListener('teardown', e => {
    ScrollTrigger.refresh();
    if (e.detail.open && on()) {
      // the page has slid up: its title, text and picture rise into place one after the other
      gsap.from('#teardown .sh .eb, #td-h, #td-sub, #td-facts li, #td-links li, #teardown .sh .row', { y: 46, opacity: 0, stagger: .07, duration: .9, delay: .38, ease: 'power3.out', clearProps: 'transform,opacity' });
      gsap.from('#td-shot', { y: 60, rotation: 5, opacity: 0, duration: 1, delay: .62, ease: 'power3.out', clearProps: 'transform,opacity' });
      gsap.from('#parts li', { x: 24, opacity: 0, stagger: .05, duration: .5, delay: .6, ease: 'power2.out' });
      gsap.from('#spec', { y: 14, opacity: 0, duration: .5, delay: .9 });
    }
  });
  prefs.on(v => { if (v && !ctx) build(); else if (!v && ctx) unbuild(); ScrollTrigger.refresh(); });
  if (prefs.motion) build();
  if (document.fonts) document.fonts.ready.then(() => ScrollTrigger.refresh());
}
