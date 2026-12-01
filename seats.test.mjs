// seats.test.mjs — a seat is earned from the record. Plain script: any failed check throws and exits non-zero.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import S, { MIN_ASKED, EARN_NUM, EARN_DEN, DOWN_NUM, DOWN_DEN, tally, standingOf, table, mayAsk } from './seats.mjs';

let n = 0;
const ok = (cond, what) => { assert.ok(cond, what); n++; console.log('  ✓ ' + what); };
const eq = (a, b, what) => { assert.deepEqual(a, b, what); n++; console.log('  ✓ ' + what); };

const fact = (id, check) => ({ id, kind: 'fact', check });
const seat = (name, answers, extra = {}) => ({ seat: name, model: 'm-' + name, digest: 'd1', answers: Object.fromEntries(Object.entries(answers).map(([k, v]) => [k, { draft: v }])), ...extra });
const REC = { sitting: 1, decisions: [fact('F1', 'no'), fact('F2', '391'), { id: 'V1', kind: 'value', check: null }], seats: [seat('a', { F1: 'No.', F2: '391', V1: 'yes' }), seat('b', { F1: 'yes', F2: ' 391 ', V1: 'no' })] };

console.log('=== tally: only checked facts count ===');
{
  const t = tally([REC]);
  eq(t.seats, [{ seat: 'a', model: 'm-a', digest: 'd1', asked: 2, right: 2, wrong: [] }, { seat: 'b', model: 'm-b', digest: 'd1', asked: 2, right: 1, wrong: ['1:F1'] }], 'answers are compared the way a sitting compares them; a value never counts');
  eq(tally([]), { ok: true, seats: [] }, 'no records, no seats');
  const two = tally([REC, { ...REC, sitting: 2 }]);
  eq(two.seats.map((s) => [s.seat, s.asked, s.right, s.wrong]), [['a', 4, 4, []], ['b', 4, 2, ['1:F1', '2:F1']]], 'records add up, and each miss names its sitting');
}
console.log('=== tally: what does not count ===');
{
  const rec = { sitting: 3, decisions: [fact('F1', 'no'), fact('F1', 'yes'), { id: 'F2', kind: 'fact', check: null }, { id: 'F3', kind: 'fact', check: ' ' }, { id: '', kind: 'fact', check: 'x' }, null, fact('F4', 'x')],
    seats: [{ seat: 'a', model: null, digest: null, answers: { F1: { draft: 'no' }, F2: { draft: 'x' }, F3: { draft: 'x' }, F4: { draft: ' ' } } }, { seat: 'b', answers: { F4: 'x' } }] };
  eq(tally([rec]).seats, [{ seat: 'a', model: null, digest: null, asked: 1, right: 1, wrong: [] }, { seat: 'b', model: null, digest: null, asked: 0, right: 0, wrong: [] }], 'a fact with no check, a repeated id, a blank draft and a draft that is not a record are all left out');
}
console.log('=== tally: a new version of a model starts a new record ===');
{
  const v2 = { sitting: 2, decisions: REC.decisions, seats: [seat('b', { F1: 'no', F2: '391' }, { digest: 'd2' }), seat('b', { F1: 'no', F2: '0' }, { model: 'other' })] };
  eq(tally([REC, v2]).seats.map((s) => [s.seat, s.model, s.digest, s.right, s.asked]), [['a', 'm-a', 'd1', 2, 2], ['b', 'm-b', 'd1', 1, 2], ['b', 'm-b', 'd2', 2, 2], ['b', 'other', 'd1', 1, 2]], 'same seat name, another digest or another model: another row');
}
console.log('=== tally: malformed records are refused ===');
{
  ok(/must be a list/.test(tally(null).why) && /must be a list/.test(tally({}).why), 'not a list');
  for (const bad of [null, {}, { seats: [] }, { decisions: [] }, { seats: 'x', decisions: [] }, { seats: [], decisions: 'x' }]) ok(/each record needs seats and decisions/.test(tally([bad]).why), 'a record without seats and decisions: ' + JSON.stringify(bad));
  for (const bad of [null, { seat: '', answers: {} }, { seat: 'a' }, { seat: 'a', answers: [] }, { seat: 7, answers: {} }]) ok(/each seat needs a name and its answers/.test(tally([{ decisions: [], seats: [bad] }]).why), 'a seat without a name or answers: ' + JSON.stringify(bad));
}
console.log('=== standingOf: the bars, exactly ===');
{
  eq([MIN_ASKED, EARN_NUM, EARN_DEN, DOWN_NUM, DOWN_DEN], [12, 9, 10, 1, 2], 'twelve facts before anything is said; 9 in 10 earns; half or fewer stands down');
  const st = (right, asked) => standingOf({ right, asked }).standing;
  eq([st(11, 11), st(0, 11), st(0, 0)], ['too few', 'too few', 'too few'], 'eleven facts are too few, whatever the score');
  eq(standingOf({ right: 1, asked: 1 }).why, '1 checked fact on record; 12 are needed before anything is said', 'the reason says how many there are');
  eq(standingOf({ right: 3, asked: 11 }).why, '11 checked facts on record; 12 are needed before anything is said', 'and counts in the plural');
  eq([st(12, 12), st(11, 12), st(18, 20), st(17, 20)], ['earned', 'earned', 'earned', 'holds'], '11 of 12 and 18 of 20 earn; 17 of 20 does not');
  eq([st(6, 12), st(7, 12), st(10, 20), st(11, 20), st(0, 12)], ['stood down', 'holds', 'stood down', 'holds', 'stood down'], 'exactly half stands down; one more holds');
  eq([standingOf({ right: 11, asked: 12 }).why, standingOf({ right: 6, asked: 12 }).why, standingOf({ right: 8, asked: 12 }).why], ['11 right of 12: at least 9 in 10', '6 right of 12: half or fewer', '8 right of 12'], 'each standing says its count');
  for (const bad of [null, {}, { right: 1 }, { right: 1.5, asked: 12 }, { right: 1, asked: 12.5 }, { right: -1, asked: 12 }, { right: 13, asked: 12 }, { right: 0, asked: -1 }, { right: '1', asked: 12 }]) ok(/whole counts/.test(standingOf(bad).why), 'refused: ' + JSON.stringify(bad));
  ok(standingOf({ right: 12, asked: 12 }).ok === true && standingOf({ right: 0, asked: 0 }).ok === true, 'a full score and an empty record are both readable rows');
}
console.log('=== table and mayAsk ===');
{
  const many = (name, rightOf12, extra) => ({ sitting: 9, decisions: Array.from({ length: 12 }, (_, i) => fact('F' + i, 'y')), seats: [seat(name, Object.fromEntries(Array.from({ length: 12 }, (_, i) => ['F' + i, i < rightOf12 ? 'y' : 'n'])), extra)] });
  const t = table([many('good', 12), many('mid', 8), many('bad', 5)]);
  eq(t.seats.map((s) => [s.seat, s.standing, s.why]), [['good', 'earned', '12 right of 12: at least 9 in 10'], ['mid', 'holds', '8 right of 12'], ['bad', 'stood down', '5 right of 12: half or fewer']], 'the table carries counts, standing and why');
  ok(!('ok' in t.seats[0]) && t.seats[2].wrong.length === 7, 'and the misses, with no stray fields');
  eq(mayAsk(t.seats, 'bad', 'm-bad', 'd1'), { ask: false, why: 'bad stands down on facts (5 right of 12: half or fewer)' }, 'a stood-down seat is not asked');
  eq(mayAsk(t.seats, 'bad', 'm-bad', 'd2'), { ask: true, why: 'bad: no record for this version yet' }, '⚑ a new version of it is asked: the old score was the old weights');
  eq(mayAsk(t.seats, 'bad', 'other', 'd1').ask, true, 'another model under the same seat name is asked');
  eq(mayAsk(t.seats, 'good', 'm-good', 'd1'), { ask: true, why: 'good: earned (12 right of 12: at least 9 in 10)' }, 'an earned seat is asked');
  eq(mayAsk(t.seats, 'mid', 'm-mid', 'd1').ask, true, 'a holding seat is asked');
  eq(mayAsk(null, 'x', 'm', 'd'), { ask: true, why: 'x: no record for this version yet' }, 'no table, everyone is asked');
  const nulls = table([{ sitting: 1, decisions: Array.from({ length: 12 }, (_, i) => fact('F' + i, 'y')), seats: [{ seat: 'f', answers: Object.fromEntries(Array.from({ length: 12 }, (_, i) => ['F' + i, { draft: 'n' }])) }] }]);
  eq(mayAsk(nulls.seats, 'f', undefined, undefined).ask, false, 'a seat with no model or digest on record is matched by its name alone');
  ok(/must be a list/.test(table('x').why), 'a bad record list is refused by the table too');
  ok(S.tally === tally && S.table === table && S.mayAsk === mayAsk && S.standingOf === standingOf && S.MIN_ASKED === MIN_ASKED, 'the default export carries the same functions');
}
console.log('=== the real record: sitting 1 ===');
{
  const rec = JSON.parse(readFileSync(new URL('./sittings/sitting-1.json', import.meta.url), 'utf8'));
  const t = table([rec]);
  eq(t.seats.map((s) => [s.seat, s.right, s.asked, s.standing]), [['kar-7b', 5, 6, 'too few'], ['llama-1b', 2, 6, 'too few'], ['abliterated-27b', 6, 6, 'too few'], ['frontier', 6, 6, 'too few']], 'six facts each: too few to say anything yet, and it says so');
}
console.log(`\n✓ ALL PASS — ${n} checks`);
