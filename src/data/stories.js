import { deep } from '../i18n.js';
// The story behind each project (the pinned notes on its page), its links, and the roles I'm looking for.
// Source: the fact bank, and the projects' own READMEs on GitHub (read 8 Dec 2026). No figure here that is not in the
// fact bank. lessons and limits only say what the repos document; Wala should read them and change any that don't sound right.
const GH = 'https://github.com/GhwazouaniWala/', HF = 'https://huggingface.co/Ghazouaniwala/';

// the notes, in the order the thread joins them
export const STORY_NOTES = [['problem', 'The problem'], ['scope', 'The scope'], ['choice', 'The key decision'], ['lessons', 'What I learned'], ['limits', 'What I’d improve next']];

export const STORIES = {
  solace: {
    problem: 'People rarely say exactly how they feel. An AI coach that only reads text misses the worried face and the shaky voice.',
    scope: 'The AI side of the product, in one internship: choosing the models, running them in real time, and deploying the result.',
    choice: 'Keep face, voice and words apart. When calm words come with an angry voice, that contradiction is the signal. Averaging would hide it.',
    lessons: ['Test a voice model on people it has never heard. Otherwise it learns the speakers, not the emotions.', 'Measure before optimising. The delay came from speech-to-text, not the language model.'],
    limits: 'Bring voice and word emotions into the same turn (they arrive one turn late today), then grow past a single server.' },
  claimshield: {
    problem: 'A car insurance claim is a story, some photos and a repair invoice. Someone has to check that they agree, and justify the decision.',
    scope: 'I led a team of six. Private car claims, end to end: four agents check in parallel, then each claim is approved, sent to a person or investigated.',
    choice: 'Fine-tune a small model instead of writing longer prompts. Qwen2.5-3B went from 20 to 80 valid outputs out of 80, and it runs locally.',
    lessons: ['A prompt asks for a format. Fine-tuning teaches it.', 'Let AI gather the evidence and a person make the accusation: the customer’s email never mentions fraud.'],
    limits: 'Tune the fraud score on real claims. So far it has been tested on made-up scenarios.' },
  autopilot: {
    problem: 'Models fail quietly. A unit changes, data arrives broken, the world moves on, and the true answers come a day too late to warn you.',
    scope: 'Six agents keep one wine-quality model healthy in a live simulation: they find what changed, trace the cause and prepare the fix. A person approves the last step.',
    choice: 'The LLM proposes, code disposes. Code does all the measuring, the LLM judges only the unclear cases, and rules check what it decides.',
    lessons: ['Retraining is not always the cure. On broken data it makes things worse, so find the cause first.', 'Make it run without the LLM. The same input then gives the same result, and that makes it testable.'],
    limits: 'Move beyond simulation, and beyond one small model.' },
  critiq: {
    problem: 'Two experts can review the same website and disagree. Automatic tools measure speed and contrast, but not whether the message is clear.',
    scope: 'Enter a web address. About three minutes later: 14 scored areas and a ranked list of fixes. Designed and built alone, front to back.',
    choice: 'Separate evidence from opinion. Code collects the facts, then the LLM scores them, so it can’t simply repeat a number it was handed.',
    lessons: ['Plan for the LLM to fail. Every score has a backup rule, so the report always arrives.', 'Show where each score came from, the model or the backup, so readers know what to trust.'],
    limits: 'Steadier scores (two runs on one site can differ by a few points), and audits that click through forms.' },
  fx: {
    problem: 'Currency analysts juggle prices, economic news and market mood in separate tools, and the signals often contradict each other.',
    scope: 'Five months leading a team of six, with VALUE. I owned the macroeconomic agent, from raw data to trained model, and the MLOps layer we all used.',
    choice: 'Let the system say “wait”. When the agents disagree, it holds back instead of forcing a buy or a sell.',
    lessons: ['Keep training and serving apart. With separate Docker images, trying a new model can’t break the running one.', 'Log every experiment, so decisions rest on results, not memory.'],
    limits: 'Go beyond backtests. This was an academic project, with no real trades.' },
  wathiqa: {
    problem: 'Tunisian law firms take in clients on handwritten paper. Nothing can be searched, and private files can’t go to an online service.',
    scope: 'Handwritten Arabic form in, clean fields out. Fully offline, on the firm’s own computer.',
    choice: 'One specialist reader per kind of field. Handwriting, ID numbers, tick boxes and signatures are four different problems.',
    lessons: ['Shown an empty box, a model still answers with confidence. Check that something is written first.', 'Every correction a person makes is a training example.'],
    limits: 'Read full sentences instead of single words, with a stronger number reader.' },
  meet: {
    problem: 'Teams recordings pile up and nobody watches them again. Online summary tools put private meetings on someone else’s servers.',
    scope: 'From Microsoft sign-in to a finished PDF summary, self-hosted. Built in three sprints.',
    choice: 'Make the database the to-do list. Each meeting is pending, processing, finished or failed, so a restart loses nothing.',
    lessons: ['Simple can be right. A desktop app has no public address to call back, so it checks for new recordings itself.', 'Write all three summary styles once, and switching between them is instant.'],
    limits: 'Renew the sign-in automatically, and serve more than one user.' },
  neurashop: {
    problem: 'A product in the wrong category is a product shoppers never find.',
    scope: 'An online shop with six AI modules, by a team of six. Mine looks at a product photo and picks one of 14 categories.',
    choice: 'Fine-tune a small image model, EfficientNet-B0, instead of using CLIP untrained: lighter to run, and better at telling close categories apart.',
    lessons: ['Suggest, don’t decide. Show the best guess and the runners-up, and let the seller confirm.'] },
};

// [label, url, icon]. The first one is the project's code. Every address was opened and worked on 8 Dec 2026.
export const LINKS = {
  solace: [['Code on GitHub', GH + 'Solace', 'gh'], ['Voice emotion model', HF + 'emotions_speech', 'hf'], ['Derja voice model', HF + 'silma-tts-derja', 'hf']],
  claimshield: [['Code on GitHub', GH + 'ClaimshieldAi', 'gh'], ['Final report (PDF)', GH + 'ClaimshieldAi/blob/main/docs/ClaimShield_AI_Final_Project_Report.pdf', 'doc']],
  autopilot: [['Code on GitHub', GH + 'Vigil', 'gh'], ['My Monitor agent', GH + 'Vigil/tree/main/agents/monitor', 'gh']],
  critiq: [['Code on GitHub', GH + 'Critiq', 'gh']],
  fx: [['Code on GitHub', GH + 'fx-alphalabs', 'gh']],
  wathiqa: [['Code on GitHub', GH + 'Wathiqa', 'gh'], ['Handwriting model', HF + 'trocr-tunisian-arabic', 'hf']],
  meet: [['Code on GitHub', GH + 'Summify', 'gh']],
  neurashop: [['Code on GitHub', GH + 'NeuraShop', 'gh'], ['My module', GH + 'NeuraShop/tree/main/categorization', 'gh']],
};

// The roles, strongest match first. proof = [project or place, what it shows, where it leads].
export const ROLES = [
  { id: 'ai', title: 'AI Engineer', line: 'LLM agents and RAG that show their sources', color: '#FF5A1F', best: true,
    proof: [['Solace', 'AI engineering at Wevioo, start to finish', 'solace'], ['ClaimShield AI', 'Team lead, four agents in parallel', 'claimshield'], ['Critiq', 'Six agents, designed and built alone', 'critiq']] },
  { id: 'ml', title: 'Machine Learning Engineer', line: 'Fine-tuned models, measured before and after', color: '#3B6FD6',
    proof: [['ClaimShield AI', 'Valid outputs from 20/80 to 80/80 with QLoRA', 'claimshield'], ['NeuraShop', '97.4% F1 sorting product photos', 'neurashop'], ['Hugging Face', 'Three fine-tuned models published', '#models']] },
  { id: 'ops', title: 'MLOps Engineer', line: 'Models that stay healthy after launch', color: '#23A88E',
    proof: [['AutoPilot MLOps', 'Integration lead, built the Monitor agent', 'autopilot'], ['FX AlphaLab', 'Docker, MLflow and Prometheus for a team of six', 'fx']] },
  { id: 'data', title: 'Data Scientist', line: 'Raw data into decisions you can defend', color: '#E2A21B',
    proof: [['FX AlphaLab', '204k rows of data, 2015–2025', 'fx'], ['AutoPilot MLOps', 'Drift statistics and error prediction', 'autopilot'], ['ESPRIT', 'Engineering degree, Data Science track', '#revs']] },
  { id: 'speech', title: 'Speech and Vision Engineer', line: 'Models that listen, see and read', color: '#D4475F',
    proof: [['Solace', 'Reads emotion in a face and a voice', 'solace'], ['Wathiqa', 'Reads handwritten Arabic, offline', 'wathiqa'], ['Hugging Face', 'A voice for Tunisian Derja', '#models']] },
];
[STORY_NOTES, STORIES, LINKS, ROLES].forEach(deep); // into French, when that is the page's language
