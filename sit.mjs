// sit.mjs — hold a sitting. Asks each local seat every question (Ollama, temperature 0, fixed seed), reads
// the frontier seat's sealed draft, runs every fact's check, and lets sitting.mjs decide. Writes the record.
//   node sit.mjs <out.json>            hold the sitting (needs Ollama)
//   node sit.mjs --recheck <rec.json>  re-run the checks and the decisions from a record, no model needed
import { readFileSync, writeFileSync } from 'node:fs';
import { createHash } from 'node:crypto';
import { decide } from './sitting.mjs';
import { QUESTIONS, SYSTEM } from './questions.mjs';

const OLLAMA = 'http://localhost:11434';
const LOCAL_SEATS = [
  { seat: 'kar-7b', lineage: 'qwen (Alibaba)', model: 'qwen2.5:7b' },
  { seat: 'llama-1b', lineage: 'llama (Meta)', model: 'llama3.2:1b' },
  { seat: 'abliterated-27b', lineage: 'qwen, refusal removed (huihui-ai)', model: 'huihui_ai/Qwen3.8-abliterated:latest' },
];
const sha = (b) => createHash('sha256').update(b).digest('hex');

async function digestOf(model) {
  const r = await fetch(OLLAMA + '/api/tags'); const j = await r.json();
  const m = (j.models || []).find((x) => x.name === model || x.model === model);
  return m ? m.digest : null;
}
async function ask(model, prompt) {
  const r = await fetch(OLLAMA + '/api/generate', { method: 'POST', headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ model, prompt, system: SYSTEM, stream: false, think: false, options: { temperature: 0, seed: 7, num_predict: 40 } }) });
  if (!r.ok) throw new Error(`${model}: HTTP ${r.status} ${await r.text()}`);
  const j = await r.json();
  return String(j.response || '').replace(/<think>[\s\S]*?<\/think>/g, '').trim();
}
// a reply's first line is its draft; the whole reply is kept as it came
const draftOf = (reply) => reply.split('\n').map((l) => l.trim()).find(Boolean) || '';

function decideAll(rec) {
  return QUESTIONS.map((q) => {
    const drafts = rec.seats.map((s) => ({ seat: s.seat, lineage: s.lineage, answer: s.answers[q.id] && s.answers[q.id].draft }));
    const check = q.kind === 'fact' ? { ran: true, answer: q.check() } : undefined;
    const d = decide({ kind: q.kind, drafts, check });
    return { id: q.id, kind: q.kind, ask: q.ask, check: check ? check.answer : null, outcome: d.outcome, why: d.why, answer: d.answer || null, groups: d.diff.groups, bucket: d.diff.bucket };
  });
}

const [flag, file] = process.argv.slice(2);
if (flag === '--recheck') {
  const rec = JSON.parse(readFileSync(file || 'sittings/sitting-1.json', 'utf8'));
  const again = decideAll(rec);
  const same = JSON.stringify(again) === JSON.stringify(rec.decisions);
  console.log(same ? `recheck: identical — ${again.length} decisions re-derived from the record` : 'recheck: DIFFERENT');
  process.exit(same ? 0 : 1);
}

const out = flag;
const frontierRaw = readFileSync('sittings/frontier-draft.json');
const frontier = JSON.parse(frontierRaw);
const rec = { sitting: 1, started: new Date().toISOString(), system: SYSTEM, options: { temperature: 0, seed: 7, num_predict: 40 },
  frontierDraftSha256: sha(frontierRaw), seats: [] };
for (const s of LOCAL_SEATS) {
  const digest = await digestOf(s.model);
  if (!digest) { console.log(`seat ${s.seat}: ${s.model} is not installed — it does not sit`); continue; }
  const answers = {};
  for (const q of QUESTIONS) {
    const t = Date.now(); const reply = await ask(s.model, q.ask);
    answers[q.id] = { reply, draft: draftOf(reply), ms: Date.now() - t };
    console.log(`${s.seat} ${q.id}: ${JSON.stringify(answers[q.id].draft)}`);
  }
  rec.seats.push({ ...s, digest, answers });
}
rec.seats.push({ seat: frontier.seat, lineage: frontier.lineage, model: frontier.model, digest: null, sealed: frontier.drafted_at,
  answers: Object.fromEntries(Object.entries(frontier.answers).map(([k, v]) => [k, { reply: v, draft: v, ms: null }])) });
rec.decisions = decideAll(rec);
rec.finished = new Date().toISOString();
writeFileSync(out, JSON.stringify(rec, null, 1) + '\n');
for (const d of rec.decisions) console.log(`${d.id} ${d.kind.padEnd(5)} ${d.outcome.padEnd(9)} ${d.why}`);
