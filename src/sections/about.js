// What I do: one general statement and four areas of expertise. Kept short and professional on purpose; the projects come next.
import gsap from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { t } from '../i18n.js';

// 64 × 64 line drawings; pathLength 1 lets them draw themselves, .o = the orange part
const ln = (d, c = '') => `<path class="${c}" pathLength="1" d="${d}"/>`, dot = (x, y, c = '', r = 4) => `<circle class="${c}" cx="${x}" cy="${y}" r="${r}"/>`;
const AREAS = [
  ['Generative AI', 'LLM applications, RAG and AI agents.', ln('M32 16V26M32 26L14 46M32 26L50 46M14 50H50') + dot(32, 12, 'o', 6) + dot(14, 50) + dot(50, 50)],
  ['Machine learning', 'Models trained and fine-tuned for a specific need.', ln('M8 8V56H58') + ln('M14 48C30 46 34 18 56 14', 'o') + dot(22, 40, '', 3) + dot(36, 36, '', 3) + dot(46, 22, '', 3)],
  ['Deep learning', 'Computer vision, speech and NLP.', ln('M12 20L32 12M12 20L32 32M12 20L32 52M12 44L32 12M12 44L32 32M12 44L32 52M32 12L54 32M32 32H54M32 52L54 32') + dot(12, 20) + dot(12, 44) + dot(32, 12) + dot(32, 32) + dot(32, 52) + dot(54, 32, 'o', 6)],
  ['MLOps', 'Deployment, monitoring and maintenance.', ln('M32 32C24 18 6 18 6 32s18 14 26 0 26-14 26 0-18 14-26 0Z') + dot(32, 32, 'o', 5)],
];
// [name, logo in public/logos/tools]
const WORKED = [['PyTorch', 'pytorch'], ['LangGraph', 'langgraph'], ['FastAPI', 'fastapi'], ['scikit-learn', 'scikitlearn'], ['Docker', 'docker'], ['MLflow', 'mlflow'], ['Prometheus', 'prometheus'], ['Qdrant', 'qdrant'], ['Ollama', 'ollama'], ['ONNX', 'onnx'], ['OpenCV', 'opencv'], ['Grafana', 'grafana'], ['Pydantic', 'pydantic'], ['n8n', 'n8n'], ['spaCy', 'spacy'], ['React', 'react'], ['TypeScript', 'typescript'], ['Flask', 'flask'], ['MySQL', 'mysql'], ['SQLite', 'sqlite'], ['pytest', 'pytest'], ['GitHub Actions', 'githubactions']];
const $ = id => document.getElementById(id);

export function initAbout() {
  const p = $('ab-say'); p.innerHTML = p.textContent.trim().split(/\s+/).map(w => `<span class="ab-w"><span>${w}</span></span>`).join(' ');
  $('ab-areas').innerHTML = AREAS.map(([h, d, pic]) => `<li><svg viewBox="0 0 64 64" aria-hidden="true">${pic}</svg><div><h3>${t(h)}</h3><p>${t(d)}</p></div></li>`).join('');
  const w = $('ab-worked'); w.innerHTML = WORKED.map(([n, f]) => `<li><i style="--logo:url(/logos/tools/${f}.svg)" aria-hidden="true"></i>${n}</li>`).join('');
  const copy = w.cloneNode(true); copy.removeAttribute('id'); copy.setAttribute('aria-hidden', 'true'); w.after(copy); // the belt loops
}

// called inside the motion layer's gsap.context, so it is reverted with it
export function buildAbout() {
  const on = (trigger, start = 'top 80%') => ({ trigger, start });
  gsap.from('#ab-say .ab-w > span', { yPercent: 105, stagger: .05, duration: 1, ease: 'power4.out', scrollTrigger: on('#ab-say') });
  gsap.from('#ab-areas > li', { y: 48, opacity: 0, stagger: .12, duration: 1, ease: 'power3.out', clearProps: 'transform,opacity', scrollTrigger: on('#ab-areas', 'top 88%') });
  gsap.fromTo('#ab-areas path', { strokeDashoffset: 1.02 }, { strokeDashoffset: 0, duration: 1.6, delay: .3, ease: 'power2.inOut', stagger: .12, scrollTrigger: on('#ab-areas', 'top 88%') });
  gsap.from('#ab-areas circle', { scale: 0, transformOrigin: '50% 50%', duration: .7, delay: .9, stagger: .05, ease: 'back.out(2)', scrollTrigger: on('#ab-areas', 'top 88%') });
  // the belt only moves while it can be seen
  const live = s => $('about').classList.toggle('live', s.isActive);
  ScrollTrigger.create({ trigger: '#about', start: 'top bottom', end: 'bottom top', onToggle: live, onRefresh: live });
}
