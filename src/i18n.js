// English / French. English is the source, written where it is used; data/fr.js maps each English string to its French.
// index.html picks the language before the first paint (<html lang>). Switching reloads the page in the other language:
// half the words are printed on 3D objects or split into letters, so starting again is the simplest way to change them all.
// Also imported by scripts/facts-page.js in Node, where there is no document: that page stays in English.
import { FR } from './data/fr.js';

const doc = typeof document === 'undefined' ? null : document;
export const LANG = doc && doc.documentElement.lang === 'fr' ? 'fr' : 'en';
// French puts a space, which must not break, before : ; ? ! % and inside « »
const nb = s => s.replace(/ ([:;?!»%])/g, ' $1').replace(/« /g, '« ');
export const t = s => LANG === 'fr' && Object.hasOwn(FR, s) ? nb(FR[s]) : s;
/** every string inside an object or array, translated in place */
export function deep(o) {
  if (LANG === 'fr') for (const k of Object.keys(o)) { if (typeof o[k] === 'string') o[k] = t(o[k]); else if (o[k] && typeof o[k] === 'object') deep(o[k]); }
  return o;
}

/** the text already in index.html */
export function translatePage() {
  if (LANG !== 'fr') return;
  const w = doc.createTreeWalker(doc.body, NodeFilter.SHOW_TEXT), nodes = []; while (w.nextNode()) nodes.push(w.currentNode);
  nodes.forEach(n => { const s = n.nodeValue.trim().replace(/\s+/g, ' '); if (s && Object.hasOwn(FR, s)) n.nodeValue = n.nodeValue.match(/^\s*/)[0] + t(s) + n.nodeValue.match(/\s*$/)[0]; });
  doc.querySelectorAll('[aria-label],[title],[alt]').forEach(e => ['aria-label', 'title', 'alt'].forEach(a => { if (e.hasAttribute(a)) e.setAttribute(a, t(e.getAttribute(a))); }));
  doc.title = t(doc.title);
  doc.querySelectorAll('a[href*="subject=PFE"]').forEach(a => { a.href = a.href.replace(/subject=.*/, 'subject=' + encodeURIComponent('PFE à partir de janvier 2027')); });
}

/** the switch in the header */
export function initLang(jump) {
  const root = doc.documentElement, b = doc.getElementById('lang'), to = LANG === 'fr' ? 'en' : 'fr';
  root.classList.remove('tr-wait');
  b.textContent = to.toUpperCase(); b.lang = to; b.title = to === 'fr' ? 'Passer le site en français' : 'Switch the site to English'; b.setAttribute('aria-label', b.title);
  b.addEventListener('click', () => {
    const at = [...doc.querySelectorAll('main section')].filter(s => s.offsetHeight && s.getBoundingClientRect().top < innerHeight / 2).pop();
    try { localStorage.setItem('lang', to); sessionStorage.setItem('lang-at', scrollY < 200 || !at ? '' : at.id); } catch { /* storage blocked: the address below still says it */ }
    const u = new URL(location.href); u.searchParams.set('lang', to); u.hash = ''; location.replace(u);
  });
  // back to the section being read
  let id = ''; try { id = sessionStorage.getItem('lang-at'); sessionStorage.removeItem('lang-at'); } catch { /* storage blocked */ }
  const el = id && id !== 'teardown' && doc.getElementById(id);
  if (el) setTimeout(() => { const p = el.parentElement.matches('.pin-spacer,.about-run') ? el.parentElement : el; jump(p.getBoundingClientRect().top + scrollY - doc.querySelector('header').offsetHeight); }, 700);
}
