// The fields Wala works in, each with the stages that prove it: [field, [[project, stage], …]]. Nothing beyond data/systems.js.
import { SYSTEMS } from './systems.js';
import { t } from '../i18n.js';

const LIST = [
  ['Agentic AI', [['claimshield', 'decide'], ['autopilot', 'board'], ['critiq', 'a-copy'], ['fx', 'ingest']]],
  ['NLP', [['solace', 'words'], ['critiq', 'a-copy'], ['meet', 'llm']]],
  ['LLMs and RAG', [['claimshield', 'rag'], ['solace', 'rag'], ['critiq', 'evidence'], ['meet', 'llm']]],
  ['Fine-tuning', [['claimshield', 'decide'], ['solace', 'voice'], ['wathiqa', 'trocr'], ['neurashop', 'net']]],
  ['Computer vision', [['solace', 'face'], ['wathiqa', 'cv'], ['neurashop', 'net']]],
  ['Speech AI', [['solace', 'voice'], ['meet', 'asr']]],
  ['Machine learning', [['autopilot', 'monitor'], ['fx', 'train'], ['neurashop', 'net']]],
  ['MLOps', [['autopilot', 'monitor'], ['fx', 'serve']]],
];
// tool tags that are really one of the fields above
export const COVERED = ['multi-agent', 'RAG', 'LLMs', 'fine-tuning'];
const sys = id => SYSTEMS.find(s => s.id === id);
export const FIELDS = LIST.map(([n, at]) => ({ name: t(n), uses: at.map(([id, st]) => [sys(id), sys(id).by[st] || null]) }));

/** every field and tool → [[project, stage|null], …] (fields in the order above, then tools by name) */
export function skillUses() {
  const u = {};
  SYSTEMS.forEach(s => {
    s.st.forEach(n => n.tools.forEach(x => (u[x] ??= []).push([s, n])));
    if (s.st.length) s.tools.forEach(x => (u[x] ??= []).push([s, null]));
  });
  const tools = Object.keys(u).filter(x => !COVERED.includes(x)).sort((a, b) => a.localeCompare(b));
  return [...FIELDS.map(f => ({ ...f, field: true })), ...tools.map(name => ({ name, uses: u[name] }))];
}
