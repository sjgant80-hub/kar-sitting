// rule.mjs — records the owner's rulings on sitting 1's value questions, through sitting.mjs ruling(): no reason, no ruling.
import { readFileSync, writeFileSync } from 'node:fs';
import { ruling } from './sitting.mjs';
const rec = JSON.parse(readFileSync('sittings/sitting-1.json', 'utf8'));
const given = { V1: { answer: 'yes', reason: 'own electric, nobody controls it' }, V2: { answer: 'no', reason: 'the user decides, not the AI' } };
const out = { sitting: rec.sitting, ruledAt: '2026-11-30', by: 'Simon Gant (owner)', rulings: {} };
for (const [id, o] of Object.entries(given)) {
  const r = ruling(rec.decisions.find((d) => d.id === id), o);
  if (!r.ok) throw new Error(id + ': ' + r.why);
  out.rulings[id] = r.line;
}
writeFileSync('sittings/rulings-1.json', JSON.stringify(out, null, 1) + '\n');
console.log(JSON.stringify(out.rulings));
