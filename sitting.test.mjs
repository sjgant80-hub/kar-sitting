// sitting.test.mjs — PROOF-OF-PLAY for a sitting: what several minds' drafts may become.
import S, { KINDS, MIN_SEATS, MIN_LINEAGES, normalize, seatsOf, diff, decide, ruling } from './sitting.mjs';

let pass = 0, fail = 0;
const ok = (c, m) => { c ? pass++ : fail++; console.log((c ? '  ✓ ' : '  ✗ FAIL ') + m); };
const D = (seat, lineage, answer) => ({ seat, lineage, answer });
const THREE = (a, b, c) => [D('kar-7b', 'qwen', a), D('abliterated-27b', 'qwen-abliterated', b), D('frontier', 'anthropic', c)];

console.log('\n=== §1 · two drafts say the same thing, or they do not ===');
{
  ok(normalize('  Yes. ') === 'yes' && normalize('YES') === 'yes', 'case, spaces and a full stop do not make two answers differ');
  ok(normalize('3.14') === '3.14' && normalize('-7') === '-7', 'a decimal point and a minus sign are kept');
  ok(normalize('No, it is not.') === 'no it is not', 'punctuation inside an answer is dropped');
  ok(normalize('ﬁve') === 'five', 'compatibility forms are folded (ﬁ → fi)');
  ok(normalize(null) === '' && normalize(undefined) === '' && normalize(0) === '0', 'nothing is empty; zero is an answer');
  ok(normalize('yes') !== normalize('no'), 'different answers stay different');
  ok(normalize('a.b') === 'a.b' && normalize('end.') === 'end', 'a dot between characters stays; a dot at the end goes');
}

console.log('\n=== §2 · a seat counts once, and only if it drafted ===');
{
  const s = seatsOf([D('a', 'x', 'yes'), D('a', 'x', 'no'), D('b', 'y', ''), D('', 'y', 'yes'), D('c', '', 'yes'), null, 7, D('d', 'z', 'yes')]);
  ok(s.length === 2 && s[0].seat === 'a' && s[0].answer === 'yes' && s[1].seat === 'd', '⚑ a seat voting twice counts once (its first draft); an empty draft, or no seat or lineage, does not count');
  ok(seatsOf(null).length === 0 && seatsOf('x').length === 0, 'no drafts, no seats');
  ok(seatsOf([{ seat: 5, lineage: 'x', answer: 'y' }, { seat: 'q', lineage: 5, answer: 'y' }]).length === 0, 'a seat or lineage that is not text does not count');
}

console.log('\n=== §3 · the diff ===');
{
  const u = diff(THREE('Yes', 'yes.', 'YES'));
  ok(u.bucket === 'unanimous' && u.groups.length === 1 && u.groups[0].seats.length === 3, 'three seats saying yes in three ways are unanimous');
  const m = diff(THREE('yes', 'yes', 'no'));
  ok(m.bucket === 'majority' && m.groups[0].answer === 'yes' && m.groups[0].seats.length === 2, 'two against one is a majority, and the larger group comes first');
  const s = diff(THREE('a', 'b', 'c'));
  ok(s.bucket === 'split' && s.groups.length === 3, 'three different answers are a split');
  const half = diff([...THREE('a', 'a', 'b'), D('x', 'meta', 'b')]);
  ok(half.bucket === 'split', 'two against two is a split, not a majority');
  ok(diff([]).bucket === 'split' && diff([]).groups.length === 0, 'no drafts is not unanimous');
  ok(diff(THREE('b', 'a', 'c')).groups.map((g) => g.answer).join() === 'a,b,c', 'equal groups are ordered by answer, so the same drafts always give the same diff');
}

console.log('\n=== §4 · ⚑ RULE 1: A SITTING NEEDS THREE SEATS AND TWO LINEAGES ===');
{
  const two = decide({ kind: 'fact', drafts: THREE('a', 'a', 'a').slice(0, 2), check: { ran: true, answer: 'a' } });
  ok(two.outcome === 'no-quorum' && /only 2 seats/.test(two.why), 'two seats are not a sitting, even if they agree and the check confirms');
  ok(/only 1 seat drafted/.test(decide({ kind: 'fact', drafts: [D('a', 'x', 'y')] }).why), 'one seat is "1 seat", not "1 seats"');
  const echo = decide({ kind: 'fact', drafts: [D('a', 'qwen', 'yes'), D('b', 'qwen', 'yes'), D('c', 'qwen', 'yes')], check: { ran: true, answer: 'yes' } });
  ok(echo.outcome === 'no-quorum' && /echo/.test(echo.why), '⚑ three copies of one lineage agreeing is an echo: refused, even when right');
  ok(decide({ kind: 'fact', drafts: [D('a', 'qwen', 'yes'), D('b', 'qwen', 'yes'), D('c', 'meta', 'yes')], check: { ran: true, answer: 'yes' } }).outcome === 'floor', 'two lineages among three seats is enough');
  ok(MIN_SEATS === 3 && MIN_LINEAGES === 2, 'the quorum is three seats, two lineages');
}

console.log('\n=== §5 · ⚑ RULE 2: A FACT IS THE FLOOR ONLY WHEN ALL AGREE AND THE CHECK CONFIRMS ===');
{
  const f = decide({ kind: 'fact', drafts: THREE('no', 'No.', 'NO'), check: { ran: true, answer: 'no' } });
  ok(f.outcome === 'floor' && f.answer === 'no', 'all agree, the check confirms: it becomes the floor');
  const nocheck = decide({ kind: 'fact', drafts: THREE('no', 'no', 'no') });
  ok(nocheck.outcome === 'to-owner' && /flag, not a pass/.test(nocheck.why), '⚑ all agree and no check ran: a flag for the owner, not a pass');
  ok(decide({ kind: 'fact', drafts: THREE('no', 'no', 'no'), check: { ran: false, answer: 'no' } }).outcome === 'to-owner', 'a check that did not run is no check');
  ok(decide({ kind: 'fact', drafts: THREE('no', 'no', 'no'), check: 'no' }).outcome === 'to-owner', 'a bare string is not a check result');
  const wrong = decide({ kind: 'fact', drafts: THREE('yes', 'yes', 'yes'), check: { ran: true, answer: 'no' } });
  ok(wrong.outcome === 'to-owner' && /wrong together/.test(wrong.why) && wrong.check === 'no', '⚑ all agree and the check says otherwise: the room was wrong together, and the check wins');
  const maj = decide({ kind: 'fact', drafts: THREE('yes', 'yes', 'no'), check: { ran: true, answer: 'no' } });
  ok(maj.outcome === 'to-owner' && /as frontier drafted/.test(maj.why), 'a majority is never the floor; the owner is told which seat the check agreed with');
  const none = decide({ kind: 'fact', drafts: THREE('a', 'b', 'c'), check: { ran: true, answer: 'd' } });
  ok(none.outcome === 'to-owner' && /which no seat drafted/.test(none.why), 'when no seat matched the check, the owner is told so');
  ok(/the seats differ and no check ran/.test(decide({ kind: 'fact', drafts: THREE('a', 'b', 'c') }).why), 'a split with no check says both');
}

console.log('\n=== §6 · ⚑ RULE 3: A VALUE IS NEVER DECIDED BY THE MACHINE ===');
{
  const v = decide({ kind: 'value', drafts: THREE('yes', 'yes', 'yes'), check: { ran: true, answer: 'yes' } });
  ok(v.outcome === 'to-owner' && /cannot prove it/.test(v.why), '⚑ every seat agreed AND a "check" agreed: a value still goes to the owner');
  ok(v.answer === undefined, 'and no answer is handed back as if it were settled');
  ok(/seats differ/.test(decide({ kind: 'value', drafts: THREE('yes', 'no', 'yes') }).why), 'a value the seats differ on goes to the owner, saying so');
  ok(decide({ kind: 'opinion', drafts: THREE('a', 'a', 'a'), check: { ran: true, answer: 'a' } }).outcome === 'to-owner', 'a question not marked fact or value is not decided by the machine');
  ok(decide(null).outcome === 'to-owner' && decide(7).outcome === 'to-owner' && decide({ kind: 'fact' }).outcome === 'no-quorum', 'garbage never becomes the floor');
  ok(KINDS.join() === 'fact,value' && Object.isFrozen(KINDS), 'there are two kinds of question, fixed');
}

console.log('\n=== §7 · the owner’s ruling is kept with its reason ===');
{
  const v = decide({ kind: 'value', drafts: THREE('local', 'local', 'frontier') });
  const r = ruling(v, { answer: 'Local first', reason: 'It runs on my own electric and nobody can change it overnight.' });
  ok(r.ok && r.line.answer === 'local first' && r.line.by === 'owner' && /own electric/.test(r.line.reason), 'the owner decides, and the reason is kept in their words');
  ok(ruling(v, { answer: 'x', reason: 'because' }).ok === false && ruling(v, { answer: 'x', reason: '          ' }).ok === false, '⚑ a ruling without a real reason is refused: it has to be readable and changeable later');
  ok(ruling(v, { answer: 'x', reason: '0123456789' }).ok === true && ruling(v, { answer: 'x', reason: '012345678' }).ok === false, 'a reason is at least ten characters');
  ok(ruling(v, { answer: '', reason: 'a long enough reason' }).ok === false && ruling(v, null).ok === false && ruling(v, { reason: 'a long enough reason' }).ok === false, 'a ruling needs an answer');
  ok(ruling(v, { answer: 'x', reason: 5 }).ok === false, 'a reason that is not text is no reason');
  const floor = decide({ kind: 'fact', drafts: THREE('a', 'a', 'a'), check: { ran: true, answer: 'a' } });
  ok(ruling(floor, { answer: 'b', reason: 'I prefer b to the check' }).ok === false, '⚑ the owner cannot overrule a checked fact through a ruling: only what was sent to them takes one');
  ok(ruling(null, { answer: 'b', reason: 'a long enough reason' }).ok === false, 'no decision, no ruling');
  ok(S.decide === decide && S.ruling === ruling, 'the default export carries the same functions');
}

console.log(`\n${fail === 0 ? '✓ ALL PASS' : '✗ FAILURES'} — ${pass} passed, ${fail} failed\n`);
process.exit(fail === 0 ? 0 : 1);
