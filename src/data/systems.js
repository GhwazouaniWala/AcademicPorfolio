import { deep } from '../i18n.js';
import { STORIES, LINKS } from './stories.js';

// One entry per project, in base-CV order. Source: fact bank (11 Nov 2026). Nothing here may go beyond it.
// Stage = [id, name, rank, lane, what, tools]. rank = height in the teardown, lane = side (fractions allowed).
// ed = "a>b" edges; if omitted, every stage connects to every stage one rank up.
// tools on the project = skills used in it that don't belong to one stage (linked to the first stage).
// card.proof = the visual on the front of the project's card (drawn by src/gl/cardproof.js): real numbers, or labelled an illustration.
// shot = a real capture of the app (screenshot or screen recording, never AI-made), shown on the card and in the teardown.
const RAW = [
  { id: 'claimshield', name: 'ClaimShield AI', sub: 'AI agents that check insurance claims for fraud · team lead (team of 6), ESPRIT · Oct 2026',
    metric: 'Valid outputs: 20/80 before fine-tuning, 80/80 after',
    facts: ['Fine-tuned Qwen2.5-3B with QLoRA, training 0.96% of its weights, and served it through Ollama. Valid outputs rose from 20/80 to 80/80, with 26/26 tests passing.'],
    card: { summary: 'AI agents that check an insurance claim and explain their verdict', role: 'Team lead · team of 6', org: 'ESPRIT', period: 'Oct 2026',
      kpis: [['80/80', 'valid outputs, up from 20/80'], ['11/18', 'right clauses found, up from 6/18'], ['26/26', 'tests passing']],
      proof: { kind: 'grid', title: 'Valid outputs, before and after QLoRA', from: 20, to: 80, of: 80, title2: 'Right policy clause found', from2: 6, to2: 11, of2: 18, unit2: 'queries' },
      stack: ['Qwen2.5-3B', 'QLoRA', 'Ollama', 'Qdrant', 'Gemma 2', 'Cohere rerank', 'LLM-as-a-judge', 'n8n'] },
    tools: ['QLoRA', 'Qwen2.5', 'Ollama', 'n8n'],
    st: [['claim', 'Claim', 0, 0, 'The insurance claim under review.', ''],
         ['vision', 'Vision agent', 1, -1.5, 'One of four agents running in parallel.', 'multi-agent'],
         ['ocr', 'Invoice OCR agent', 1, -.5, 'Reads the claim invoice.', 'OCR,multi-agent'],
         ['rag', 'Policy RAG agent (mine)', 1, .5, 'Qdrant with Nemotron embeddings and Cohere reranking, Gemma 2 run locally, evaluated with LLM-as-a-judge. Clause-level chunking found the right clause in 11 of 18 queries, against 6 of 18 before.', 'RAG,Qdrant,Gemma 2,LLM-as-a-judge,multi-agent'],
         ['geo', 'Map and weather agent', 1, 1.5, 'Checks the claim against map and weather data.', 'multi-agent'],
         ['decide', 'Decision agent', 2, 0, 'Receives the four agents through typed JSON contracts, gives an explainable risk score, with fail-safe routing to a human.', 'multi-agent']],
  },

  { id: 'autopilot', name: 'AutoPilot MLOps', sub: 'Self-healing MLOps pipeline, run by six AI agents · integration lead (team of 6), ESPRIT · Oct–Nov 2026',
    metric: '≈215 tests on my Monitor agent, ~1,100 across the team',
    shot: { src: '/shots/autopilot-run.webp', video: '/shots/autopilot-run.mp4', w: 1104, h: 510, cap: 'The team dashboard, recorded in simulation', alt: 'The AutoPilot dashboard: six agents around the message board, messages moving between them' },
    card: { summary: 'A self-healing MLOps pipeline, run by six AI agents', role: 'Integration lead · team of 6', org: 'ESPRIT', period: 'Oct–Nov 2026',
      kpis: [['6', 'agents sharing one message board'], ['≈215', 'tests on the agent I built'], ['~1,100', 'tests across the team']],
      proof: { kind: 'dial', title: 'How a new model goes live', stops: ['Shadow', '10%', '50%', 'Human', '100%'], note: 'With automatic rollback' },
      stack: ['LangGraph', 'SQLite', 'Pydantic v2', 'scikit-learn', 'FastAPI', 'MLflow', 'Prometheus', 'Grafana', 'Docker'] },
    facts: ['My part: the Monitor agent, and integration across all six agents: LangGraph orchestration, the team dashboard, Docker, the live simulation and the sandbox.',
            'Agents never call each other. Every message goes through one board, which rejects anything off its catalogue.',
            'Every agent follows one routine: observe, analyse, decide, dry-run, act, verify, remember. With the LLM off, every run is deterministic.'],
    tools: ['MLflow', 'Prometheus', 'Grafana', 'Docker', 'pytest'],
    st: [['setup', 'Setup agent', 0, -1, 'Generates and repairs the pipeline: Makefile, CI, Dockerfile from Jinja2 templates.', 'Jinja2,GitHub Actions'],
         ['reviewer', 'Reviewer agent', 0, 0, 'Reviews every commit: unit changes, train/serve skew, migrations.', ''],
         ['checker', 'Checker agent', 0, 1, 'Validates every batch of 100 rows: pass, repair or quarantine.', ''],
         ['board', 'Message board', 1, 0, 'SQLite board with a versioned message catalogue (Pydantic v2 contracts: sender, recipient, payload schema, deadline). My LangGraph router wakes exactly the recipients of each message, in parallel.', 'LangGraph,SQLite,Pydantic'],
         ['trainer', 'Trainer agent', 2, -1, 'Retrains on clean data only, gated on MAE, R² and per-group fairness.', 'scikit-learn'],
         ['deployer', 'Deployer agent', 2, 0, 'Progressive canary: shadow → 10% → 50% → human → 100%, with automatic rollback.', 'canary deployment'],
         ['monitor', 'Monitor agent (mine)', 2, 1, 'PSI and KS drift per feature, label-free error estimation with a gradient-boosting error model, and an LLM ReAct investigator (15 tools, max 12 calls) whose actions pass code guardrails, with a deterministic rule fallback.', 'drift detection,LangGraph,ReAct agents,scikit-learn'],
         ['model', 'Served model', 3, 0, 'Wine-quality ElasticNet (scikit-learn) behind a FastAPI model API, run in a live simulation: one simulated hour every 1.5 s.', 'FastAPI,scikit-learn']],
    ed: 'setup>board reviewer>board checker>board board>trainer board>deployer board>monitor deployer>model monitor>model' },

  { id: 'solace', name: 'Solace', sub: 'Real-time AI psychological coach · AI engineering internship, Wevioo · Jun–Aug 2026',
    metric: 'Grounded in 603 clinical psychology documents',
    shot: { src: '/shots/solace-voice.webp', w: 1380, h: 638, cap: 'The real app, in voice mode', alt: 'Solace in voice mode: a soft round shape that listens while you speak' },
    card: { summary: 'An AI psychological coach that notices how you feel, not just what you say', role: 'AI engineer · internship', org: 'Wevioo', period: 'Jun–Aug 2026',
      kpis: [['3', 'signals read at once: face, voice, words'], ['603', 'clinical documents behind its answers'], ['3', 'languages: English, French, Derja']],
      proof: { kind: 'channels', title: 'Three channels, read separately', lanes: ['Face', 'Voice', 'Words'], odd: 1, flag: 'They disagree', note: 'Illustration: flagged, not averaged away' },
      stack: ['WebSocket', 'EfficientNet-B0', 'ONNX', 'wav2vec2-XLSR-53', 'ChromaDB', 'FastAPI', 'F5-TTS', 'PyTorch'] },
    facts: ['I handled model choice, inference architecture and deployment, and shipped it within the internship.'],
    tools: ['PyTorch'],
    st: [['in', 'Live input', 0, 0, 'Full-duplex voice over WebSocket, in English, French or Tunisian Derja.', 'WebSocket'],
         ['face', 'Face', 1, -1, 'Facial-expression emotion recognition: EfficientNet-B0 on ONNX.', 'EfficientNet-B0,ONNX'],
         ['words', 'Words', 1, 0, 'What was said, read as its own channel.', ''],
         ['voice', 'Voice', 1, 1, 'Vocal-tone emotion recognition with wav2vec2-XLSR-53.', 'wav2vec2'],
         ['check', 'Channel check', 2, 0, 'Face, voice and words stay independent: when they disagree, it is flagged instead of averaged away.', ''],
         ['rag', 'Retrieval', 3, 0, 'RAG over 603 clinical psychology documents (CBT, Motivational Interviewing, Gottman, NVC, DBT).', 'RAG,ChromaDB,FastAPI'],
         ['reply', 'Reply', 4, 0, 'Every recommendation cites the named technique. Spoken back with a custom F5-TTS voice for Derja.', 'F5-TTS']],
    ed: 'in>face in>words in>voice face>check words>check voice>check check>rag rag>reply',
  },

  { id: 'critiq', name: 'Critiq', sub: 'A full UX audit in about three minutes, by six AI agents · personal project · Apr–Jun 2026',
    metric: 'stripe.com: 5 pages in 163.5 s, 88/100',
    shot: { src: '/shots/critiq-report.webp', w: 960, h: 780, cap: 'A real report: stripe.com, 88/100', alt: 'Critiq report for stripe.com: 88 out of 100, with a radar chart of its UX dimensions' },
    facts: ['Enter a web address and get a brand profile plus an evidence-based UX audit in about three minutes.',
            'Built to finish: retries, a circuit breaker, a rate limiter and a fallback for every score. Each audit completes, and each score names its source.'],
    tools: ['React', 'TypeScript', 'spaCy'],
    st: [['url', 'URL', 0, 0, 'The site to audit.', ''],
         ['render', 'Render', 1, 0, 'Playwright renders desktop and mobile, capturing screenshots, computed CSS, DOM, the accessibility tree and performance timing.', 'Playwright'],
         ['a-visual', 'Visual', 2, -2.5, 'One of six agents running concurrently.', 'LangGraph,multi-agent'],
         ['a-copy', 'Copy', 2, -1.5, 'One of six agents running concurrently.', 'LangGraph,multi-agent'],
         ['a-nav', 'Navigation', 2, -.5, 'One of six agents running concurrently.', 'LangGraph,multi-agent'],
         ['a-mobile', 'Mobile', 2, .5, 'One of six agents running concurrently.', 'LangGraph,multi-agent'],
         ['a-speed', 'Speed', 2, 1.5, 'One of six agents running concurrently.', 'LangGraph,multi-agent'],
         ['a-journey', 'Journey', 2, 2.5, 'One of six agents running concurrently.', 'LangGraph,multi-agent'],
         ['evidence', 'Evidence + research', 3, 0, 'Per dimension, an evidence extractor gathers facts and a RAG step retrieves context from a ChromaDB corpus of NN/g, Baymard, CXL and WCAG 2.1 research.', 'RAG,ChromaDB'],
         ['score', 'Score + confidence gate', 4, 0, 'Llama 3.1 70B via a hosted API scores 14 weighted UX dimensions; a confidence gate falls back to a heuristic score if the LLM fails or times out.', 'LLMs'],
         ['report', 'Report', 5, 0, 'Fusion and report assembly: priority fixes ranked by weight × (100 − score), live progress over Server-Sent Events, JSON and optional PDF.', 'FastAPI,SSE']] },

  { id: 'fx', name: 'FX AlphaLab', sub: 'Currency analysis by a team of AI agents · project lead (team of 6), ESPRIT with VALUE · Jan–Jun 2026',
    metric: '204k-row feature matrix, 2015–2025',
    facts: ['Led a six-person engineering team on an ESPRIT project delivered with VALUE, a financial services firm.',
            'Shown here is what I owned: the macroeconomic agent, end to end, and the MLOps layer the team deployed on.'],
    tools: ['ChromaDB', 'FastAPI', 'scikit-learn'],
    st: [['ingest', 'Data ingestion', 0, 0, 'Macroeconomic data in.', ''],
         ['features', 'Feature engineering', 1, 0, 'Builds a 204k-row feature matrix covering 2015–2025.', ''],
         ['regime', 'Regime detection', 2, 0, 'Market-regime detection with a Hidden Markov Model.', 'Hidden Markov Models'],
         ['train', 'Training', 3, 0, 'XGBoost and PyTorch models.', 'XGBoost,PyTorch'],
         ['backtest', 'Backtesting', 4, -1, 'Win rate, profit factor, drawdown and Sharpe ratio.', ''],
         ['serve', 'MLOps layer', 4, 1, 'Separate training and serving Docker images, MLflow experiment tracking, Prometheus monitoring.', 'Docker,MLflow,Prometheus']],
  },

  { id: 'wathiqa', name: 'Wathiqa', sub: 'Reads handwritten Arabic forms, fully offline · Mar–May 2026',
    metric: '123 tests',
    st: [['form', 'Handwritten form', 0, 0, 'A handwritten Tunisian Arabic form.', ''],
         ['cv', 'Image processing', 1, 0, 'Image processing with OpenCV.', 'OpenCV'],
         ['trocr', 'TrOCR', 2, 0, 'TrOCR fine-tuned for handwritten Tunisian Arabic, published as trocr-tunisian-arabic.', 'TrOCR,OCR,fine-tuning'],
         ['fields', 'Extracted fields', 3, 0, 'The form\'s fields, extracted fully offline.', '']],
  },

  { id: 'meet', name: 'MeetSummary', sub: 'Private meeting summaries for Microsoft Teams · software internship, Wevioo · Jul–Aug 2025',
    metric: '18 user stories, 3 sprints',
    facts: ['Built in three Scrum sprints (18 user stories, UML): a JavaFX app and a Flask service joined by a REST bridge, on a MySQL data model.'],
    tools: ['Flask', 'JavaFX', 'MySQL'],
    st: [['auth', 'Sign-in', 0, 0, 'Microsoft Graph with OAuth 2.0.', 'Microsoft Graph'],
         ['find', 'Recording discovery', 1, 0, 'Finds Teams recordings in OneDrive automatically.', ''],
         ['asr', 'Transcription', 2, 0, 'Whisper transcription.', 'Whisper'],
         ['llm', 'Summary', 3, 0, 'LLM summarisation of the transcript.', 'LLMs'],
         ['pdf', 'PDF export', 4, 0, 'The summary exported as a PDF.', '']] },

  { id: 'neurashop', name: 'NeuraShop', sub: 'Finds the right category for every product photo · my module in an AI marketplace of six',
    metric: '97.4% F1 on product categorisation', print: 'number',
    // stages: the module's own README (github.com/GhwazouaniWala/NeuraShop, categorization/)
    st: [['photo', 'Product photo', 0, 0, 'The photo a seller uploads.', ''],
         ['net', 'Image model', 1, 0, 'EfficientNet-B0, fine-tuned end to end on product photos.', 'EfficientNet-B0,fine-tuning,PyTorch'],
         ['cat', 'Category', 2, 0, 'The best match out of 14 categories, with the runners-up.', ''],
         ['ok', 'Seller confirms', 3, 0, 'The category is a suggestion: the seller keeps it or changes it.', '']] },
];

// Each project's anodized colour (its sculpture and its stage accents).
const COLOR = { claimshield: 0x3b6fd6, autopilot: 0xff5a1f, solace: 0x23a88e, critiq: 0x1f8fb3, fx: 0xe2a21b, wathiqa: 0xb4532a, meet: 0x4b5563, neurashop: 0xd4475f };

// The 3D object that represents each stage (see src/gl/objects.js).
const KINDS = {
  claimshield: { claim: 'doc', vision: 'camera', ocr: 'scanner', rag: 'store', geo: 'map', decide: 'stamp' },
  autopilot: { setup: 'gear', reviewer: 'agent', checker: 'agent', board: 'board', trainer: 'tiles', deployer: 'split', monitor: 'dial', model: 'server' },
  solace: { in: 'feed', face: 'camera', words: 'speech', voice: 'wave', check: 'gate', rag: 'store', reply: 'speech' },
  critiq: { url: 'browser', render: 'browser', 'a-visual': 'agent', 'a-copy': 'agent', 'a-nav': 'agent', 'a-mobile': 'agent', 'a-speed': 'agent', 'a-journey': 'agent', evidence: 'store', score: 'gate', report: 'doc' },
  fx: { ingest: 'feed', features: 'grid', regime: 'states', train: 'gear', backtest: 'chart', serve: 'server' },
  wathiqa: { form: 'doc', cv: 'gear', trocr: 'tiles', fields: 'tiles' },
  meet: { auth: 'key', find: 'folder', asr: 'wave', llm: 'tiles', pdf: 'doc' },
  neurashop: { photo: 'camera', net: 'gear', cat: 'grid', ok: 'stamp' },
};

// Scripted runs: the story each project's "Run the flow" tells. Only fact-bank wording.
// step = { hot: [ids], say, fx } or { go: [[from, to], ...], fx }. fx names are drawn by src/teardown/fx.js (3D only).
const SCRIPTS = {
  claimshield: [
    { hot: ['claim'], say: 'A claim comes in.' },
    { go: [['claim', 'vision'], ['claim', 'ocr'], ['claim', 'rag'], ['claim', 'geo']], fx: 'dossier' },
    { hot: ['vision', 'ocr', 'rag', 'geo'], say: 'Four agents work in parallel: vision, invoice OCR, policy RAG, map and weather checks.' },
    { go: [['vision', 'decide'], ['ocr', 'decide'], ['rag', 'decide'], ['geo', 'decide']] },
    { hot: ['decide'], fx: 'stamp', say: 'Typed JSON contracts feed the decision agent: an explainable risk score, with fail-safe routing to a human.' },
  ],
  autopilot: [
    { hot: ['setup', 'reviewer', 'checker', 'trainer', 'deployer', 'monitor'], fx: 'loop', say: 'Every agent runs the same loop: observe → analyze → decide → dry-run → act → verify → remember.' },
    { hot: ['monitor'], say: 'The Monitor agent (mine) raises an incident.' },
    { go: [['monitor', 'board']] },
    { hot: ['board'], fx: 'beams', say: 'No agent calls another: the board router wakes exactly the recipients.' },
    { go: [['board', 'checker'], ['board', 'reviewer'], ['board', 'deployer']] },
    { hot: ['checker', 'reviewer', 'deployer'], say: 'Root-cause rules query Checker, Reviewer and Deployer in parallel.' },
    { hot: ['deployer'], fx: 'canary', say: 'Deployer: progressive canary, shadow → 10% → 50% → human → 100%, with automatic rollback.' },
  ],
  solace: [
    { hot: ['in'], say: 'Full-duplex voice over WebSocket.' },
    { go: [['in', 'face'], ['in', 'words'], ['in', 'voice']], fx: 'channels' },
    { hot: ['face', 'words', 'voice'], say: 'Face, words and voice are read as independent channels.' },
    { go: [['face', 'check'], ['words', 'check'], ['voice', 'check']] },
    { hot: ['check'], fx: 'flag', say: 'When the channels disagree, it is flagged rather than averaged away.' },
    { go: [['check', 'rag']] },
    { hot: ['rag'], say: 'Grounded in 603 clinical psychology documents.' },
    { go: [['rag', 'reply']] },
    { hot: ['reply'], say: 'Each recommendation cites the named technique.' },
  ],
  critiq: [
    { hot: ['url'], fx: 'scan', say: 'Submit a URL.' },
    { go: [['url', 'render']] },
    { hot: ['render'], say: 'Playwright renders desktop and mobile viewports.' },
    { go: ['a-visual', 'a-copy', 'a-nav', 'a-mobile', 'a-speed', 'a-journey'].map(a => ['render', a]), fx: 'lenses' },
    { hot: ['a-visual', 'a-copy', 'a-nav', 'a-mobile', 'a-speed', 'a-journey'], say: 'Six agents run concurrently: visual, copy, navigation, mobile, speed, journey.' },
    { go: ['a-visual', 'a-copy', 'a-nav', 'a-mobile', 'a-speed', 'a-journey'].map(a => [a, 'evidence']) },
    { hot: ['evidence'], say: 'Evidence plus retrieved UX research, per dimension.' },
    { go: [['evidence', 'score']] },
    { hot: ['score'], say: 'The LLM scores; a confidence gate falls back to a heuristic if it fails or times out.' },
    { go: [['score', 'report']] },
    { hot: ['report'], fx: 'chip', say: 'Benchmark: stripe.com, 5 pages, 163.5 s, 88/100.' },
  ],
  wathiqa: [
    { hot: ['form'], fx: 'ink', say: 'A handwritten Tunisian Arabic form (illustration).' },
    { go: [['form', 'cv']] },
    { hot: ['cv'], say: 'Image processing with OpenCV.' },
    { go: [['cv', 'trocr']] },
    { hot: ['trocr'], say: 'TrOCR, fine-tuned for handwritten Tunisian Arabic.' },
    { go: [['trocr', 'fields']], fx: 'lift' },
    { hot: ['fields'], say: 'The fields come out, fully offline.' },
  ],
};

// The deck's walk through the back of each card: three steps, each lighting a group of stages, instead of one stop per
// stage (Wala, 2 Dec 2026: the section felt long and fast). Step = [title, 'stage ids' (the first one gets the pin), text].
// Only fact-bank wording. Projects without steps here fall back to one step per stage.
const STEPS = {
  solace: [
    ['Reads three signals', 'words in face voice', 'You talk, live, in English, French or Tunisian Derja. Solace reads your face (EfficientNet-B0 on ONNX), your voice (wav2vec2-XLSR-53) and your words, each on its own.'],
    ['Catches the contradiction', 'check', 'When the words say one thing and the voice another, Solace flags it instead of averaging it away.'],
    ['Answers with sources', 'rag reply', 'Grounded in 603 clinical psychology documents. Every recommendation names its technique, spoken back in a custom Derja voice (F5-TTS).']],
  claimshield: [
    ['Four agents, one claim', 'claim vision ocr rag geo', 'A claim comes in. Four agents check it at once: the photos, the invoice, the policy, and the map and weather.'],
    ['My part: the policy RAG agent', 'rag', 'It finds the policy clause that matters: right in 11 of 18 queries, up from 6. Qdrant, Nemotron embeddings, Cohere reranking and a local Gemma 2, evaluated with LLM-as-a-judge.'],
    ['A verdict you can explain', 'decide', 'Typed JSON contracts feed one explainable risk score, with fail-safe routing to a human.']],
  autopilot: [
    ['Six agents, one routine', 'reviewer setup checker trainer deployer monitor', 'Observe, analyse, decide, dry-run, act, verify, remember. The LLM proposes, code disposes: with the LLM off, every run is deterministic.'],
    ['One shared message board', 'board', 'Agents never call each other. The board rejects any message off its catalogue, and my LangGraph router wakes only the agents concerned, in parallel.'],
    ['My part: the Monitor agent', 'monitor', 'It estimates errors without waiting for the true answers (PSI and KS drift, an error model), then an LLM investigates. Every action passes code guardrails.']],
  critiq: [
    ['Renders the site', 'render url', 'Submit a URL. Playwright renders desktop and mobile, capturing screenshots, computed CSS, DOM, the accessibility tree and performance timing.'],
    ['Six agents audit at once', 'a-nav a-visual a-copy a-mobile a-speed a-journey evidence', 'Visual, copy, navigation, mobile, speed and journey agents run concurrently, backed by NN/g, Baymard, CXL and WCAG 2.1 research retrieved from ChromaDB.'],
    ['Scores, with a safety net', 'score report', '14 weighted UX dimensions; a confidence gate falls back to a heuristic score if the LLM fails. Fixes are ranked by weight × (100 − score).']],
};

// The project deck shows three projects (2 Dec 2026; Critiq left the deck to shorten it, its steps are kept above):
// the industry internship at Wevioo, the measured fine-tuning result, and the agent-run
// MLOps pipeline. Every project keeps its teardown at /work/<id> (the skills board still links to all of them).
const FEATURED = ['solace', 'claimshield', 'autopilot'];

[RAW, STEPS, SCRIPTS].forEach(deep); // into French, when that is the page's language
export const SYSTEMS = RAW.map(s => {
  const st = s.st.map(a => ({ id: a[0], name: a[1], r: a[2], l: a[3], what: a[4], tools: a[5] ? a[5].split(',') : [], kind: (KINDS[s.id] || {})[a[0]] || 'slab' }));
  const steps = STEPS[s.id] ? STEPS[s.id].map(([title, ids, text]) => ({ title, nodes: ids.split(' '), text }))
    : st.map(n => ({ title: n.name, nodes: [n.id], text: n.what.replace(' ⚑', '') }));
  return {
    ...s, st, steps, story: STORIES[s.id] || null, links: LINKS[s.id] || [], repo: (LINKS[s.id] || [[]])[0][1], tools: s.tools || [], facts: s.facts || [], script: SCRIPTS[s.id] || null, color: COLOR[s.id],
    by: Object.fromEntries(st.map(n => [n.id, n])),
    ed: s.ed ? s.ed.split(' ').map(e => e.split('>')) : st.flatMap(a => st.filter(b => b.r === a.r + 1).map(b => [a.id, b.id])),
    seen: new Set(),
  };
});
export const DECK = FEATURED.map(id => SYSTEMS.find(s => s.id === id));
