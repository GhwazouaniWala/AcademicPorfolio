// Models: my Hugging Face profile, shown inside a Safari window, one model card per published model.
// Each card's preview holds a 3D object for the task (src/gl/views/modelobjs.js). Every link goes to the real page.
// Only fact-bank content: name, task, base model and URL. No downloads, likes or dates (not verified).
import { t } from '../i18n.js';
import { MODELS } from '../data/facts.js';
import { GL_OK } from '../gl/support.js';
import { prefs } from '../prefs.js';
import { voiceLevels } from './waveform.js';

const $ = id => document.getElementById(id);
// small task icons, in the spirit of the pills on Hugging Face model pages
const ICON = {
  tts: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><path d="M2.5 6v4h2.5l3.5 3V3L5 6z"/><path d="M11 5.5a3.5 3.5 0 0 1 0 5M12.8 3.6a6 6 0 0 1 0 8.8"/></svg>',
  ser: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"><path d="M2 8h1.5M5 5v6M8 3v10M11 5.5v5M14 8h-.5"/></svg>',
  ocr: '<svg viewBox="0 0 16 16" fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" stroke-linejoin="round"><rect x="2" y="2.5" width="12" height="11" rx="2"/><path d="M5 10.5l2-2.5 1.6 1.8L10 8l2 2.5"/><circle cx="6" cy="5.8" r=".9"/></svg>',
};
const TINT = { tts: '#e8590c', ser: '#1f6fb5', ocr: '#059669' };

export function initModels() {
  const grid = $('hf-grid');
  $('hf-count').textContent = MODELS.length;
  grid.innerHTML = MODELS.map(m => {
    const [, what, inTask] = m.task.match(/^(.*?)\s*(?:\((.*)\))?$/);
    const pills = (inTask || m.base || '').split(', ').filter(Boolean).map(p => `<span class="hf-pill">${p}</span>`).join('');
    const owner = m.url.split('/').slice(-2, -1)[0];
    return `<li class="hf-card k-${m.kind}">
      <a class="hf-prev" href="${m.url}" target="_blank" rel="noopener" tabindex="-1" aria-hidden="true"><span class="hf-view"></span>${m.kind === 'tts' ? '<canvas id="wavecv"></canvas>' : `<span class="hf-flat">${ICON[m.kind]}</span>`}</a>
      <div class="hf-body">
        <a class="hf-id" href="${m.url}" target="_blank" rel="noopener"><span class="hf-owner">${owner}/</span>${m.name}</a>
        <div class="hf-tags"><span class="hf-pill" style="--tc:${TINT[m.kind]}">${ICON[m.kind]}${m.tag}</span>${pills}</div>
        <p>${what}.</p>
        ${m.kind === 'tts' ? '<div class="hf-voice"><button type="button" id="b-greet" hidden>' + t('▶ Play a Derja greeting') + '</button><span class="mut small" id="wave-note">' + t('A greeting in Tunisian Derja, spoken by this model, will play here.') + '</span></div>' : ''}
      </div></li>`;
  }).join('');

  if (!GL_OK) return;
  const cards = [...grid.children];
  import('../gl/views/modelobjs.js').then(({ createModelObject }) => {
    const objs = cards.map((li, i) => createModelObject(li.querySelector('.hf-view'), MODELS[i].kind, { levels: voiceLevels, index: i }));
    // the object turns toward the pointer while you are over its card
    cards.forEach((li, i) => {
      li.addEventListener('pointermove', e => { const r = li.getBoundingClientRect(); objs[i].hover(true, (e.clientX - r.left) / r.width - .5, (e.clientY - r.top) / r.height - .5); });
      li.addEventListener('pointerleave', () => objs[i].hover(false));
    });
    // the objects assemble the first time the window comes into view
    const enter = () => objs.forEach(o => o.enter());
    if (!prefs.motion) enter();
    else new IntersectionObserver((es, io) => { if (es.some(e => e.isIntersecting)) { enter(); io.disconnect(); } }, { threshold: .2 }).observe(grid);
    prefs.on(v => { if (!v) enter(); });
  }).catch(e => console.warn('3D model objects unavailable.', e));
}
