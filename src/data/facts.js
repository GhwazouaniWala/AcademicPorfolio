import { deep } from '../i18n.js';
// Lists rendered by JS. Source: fact bank (11 Nov 2026). Nothing here may go beyond it.
// Experience and education (academic path and internships only: Wala, 1 Dec 2026). What recruiters look for first comes
// first; the last row is the PFE itself, still open. [what, when, 'where · detail', open?, the project it produced]
export const REVISIONS = [
  ['Internship', 'Jun – Aug 2026', 'Wevioo · AI engineering intern. Built the AI behind Solace, from model choice to deployment.', false, 'solace'],
  ['Internship', 'Jul – Aug 2025', 'Wevioo · Software engineering intern. Built MeetSummary, from sign-in to finished summary.', false, 'meet'],
  ['Education', '2024 – 2027', 'ESPRIT, Tunis · Engineering degree in Computer Science, Data Science track. EUR-ACE accredited.'],
  ['Education', '2022 – 2024', 'IPEI Bizerte · Preparatory cycle in maths and physics.'],
  ['Next', 'Jan 2027', 'Your team · This page is still blank. Six months to write it.', true],
];

// Download counts, likes and dates are left out until rechecked (fact bank: "recheck before quoting").
// tag = the Hugging Face task category the model's task falls under; kind = which 3D object shows it (src/gl/views/modelobjs.js).
export const HF_PROFILE = 'https://huggingface.co/Ghazouaniwala';
export const MODELS = [
  { name: 'silma-tts-derja', task: 'Text-to-speech for Tunisian Derja, including Arabic/French code-switching (F5-TTS fine-tune)', url: 'https://huggingface.co/Ghazouaniwala/silma-tts-derja', tag: 'Text-to-Speech', kind: 'tts' },
  { name: 'emotions_speech', task: '7-class speech emotion recognition (wav2vec2-XLSR-53 fine-tune, speaker-independent evaluation)', url: 'https://huggingface.co/Ghazouaniwala/emotions_speech', tag: 'Audio Classification', kind: 'ser' },
  // base: fact bank (Wathiqa): "TrOCR fine-tuned for handwritten Tunisian Arabic, published as trocr-tunisian-arabic"
  { name: 'trocr-tunisian-arabic', task: 'Handwritten Arabic OCR, 30k-token vocabulary', url: 'https://huggingface.co/Ghazouaniwala/trocr-tunisian-arabic', tag: 'Image-to-Text', kind: 'ocr', base: 'TrOCR fine-tune' },
];

// Never list "Applications of AI for Anomaly Detection".
export const CERTIFICATES = [
  { title: 'Building Transformer-Based NLP Applications', issuer: 'NVIDIA Deep Learning Institute', date: '2026' },
  { title: 'AWS Academy Graduate – Cloud Foundations (training badge)', issuer: 'AWS Academy', date: 'Oct 2026' },
  { title: 'LLM Engineering in Practice', issuer: '365 Data Science', date: 'Mar 2026' },
  { title: 'Fundamentals of Deep Learning', issuer: 'NVIDIA Deep Learning Institute', date: 'Jan 2026' },
  { title: 'Building AI Agents with Multimodal Models', issuer: 'NVIDIA Deep Learning Institute', date: 'Jan 2025' },
  { title: 'Generative AI with Diffusion Models', issuer: 'NVIDIA Deep Learning Institute', date: '' },
];
[REVISIONS, MODELS, CERTIFICATES].forEach(deep); // into French, when that is the page's language
