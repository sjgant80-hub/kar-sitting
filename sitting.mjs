// sitting.mjs — the rules of a sitting. No model inside: models draft, this decides what a draft may become.
//
// A sitting puts one question to several minds of different lineage. Each drafts blind. The drafts are
// compared. What becomes the floor is decided HERE, by three rules:
//
//   1. A sitting needs at least three seats from at least two lineages, or it is not a quorum.
//      Three copies of one model agree with themselves; that is an echo, not a check.
//   2. A FACT becomes the floor only when every seat agrees AND a re-runnable check confirms it.
//      Agreement without the check is a flag to look, never a pass. A check that says otherwise wins,
//      however many seats agreed: the room can be wrong together.
//   3. ⚑ A VALUE is never decided by the machine. Unanimous or not, it goes to the owner, who decides
//      and writes down why. The check can prove a fact; it cannot prove a value, so nothing here is
//      allowed to dress a value up as a proven fact.
//
// Pure: no clock, no network, no model. The caller passes the drafts and what the check returned.

export const KINDS = Object.freeze(['fact', 'value']);
export const MIN_SEATS = 3;
export const MIN_LINEAGES = 2;

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);

/** normalize(answer) → the form two drafts are compared in: lower case, words only, spaces collapsed. */
export function normalize(answer) {
  return String(answer == null ? '' : answer).toLowerCase().normalize('NFKC').replace(/[^\p{L}\p{N}.\-]+/gu, ' ').replace(/\s+/g, ' ').replace(/(^| )\.|\.( |$)/g, ' ').trim();
}

/** seats(drafts) → the drafts that can count: a seat name, a lineage, and an answer. */
export function seatsOf(drafts) {
  const out = [], seen = new Set();
  for (const d of Array.isArray(drafts) ? drafts : []) {
    if (!isObj(d) || typeof d.seat !== 'string' || !d.seat || typeof d.lineage !== 'string' || !d.lineage) continue;
    if (seen.has(d.seat)) continue;            // one seat, one voice
    const a = normalize(d.answer);
    if (!a) continue;                          // a seat that said nothing has not drafted
    seen.add(d.seat);
    out.push({ seat: d.seat, lineage: d.lineage, answer: a });
  }
  return out;
}

/** diff(drafts) → { seats, groups: [{ answer, seats }], bucket: 'unanimous' | 'majority' | 'split' }. */
export function diff(drafts) {
  const seats = seatsOf(drafts);
  const by = new Map();
  for (const s of seats) { if (!by.has(s.answer)) by.set(s.answer, []); by.get(s.answer).push(s.seat); }
  const groups = [...by.entries()].map(([answer, ss]) => ({ answer, seats: ss })).sort((a, b) => b.seats.length - a.seats.length || a.answer.localeCompare(b.answer, 'en'));
  const top = groups.length ? groups[0].seats.length : 0;
  const bucket = groups.length === 1 ? 'unanimous' : top * 2 > seats.length ? 'majority' : 'split';
  return { seats, groups, bucket };
}

/**
 * decide({ kind, drafts, check }) → { outcome, why, answer?, diff }
 *   outcome: 'floor'      — a fact every seat agreed on and the check confirmed
 *            'to-owner'   — the owner decides: a value, a split, a majority, or a check that disagreed
 *            'no-quorum'  — not enough seats, or not enough lineages, to call it a sitting
 *   check:   for a fact, { ran: true, answer } — what a re-runnable check computed. Absent means no check ran.
 */
export function decide(q) {
  const o = isObj(q) ? q : {};
  const d = diff(o.drafts);
  const lineages = new Set(d.seats.map((s) => s.lineage));
  if (!KINDS.includes(o.kind)) return { outcome: 'to-owner', why: 'the question is not marked fact or value, so the machine does not decide it', diff: d };
  if (d.seats.length < MIN_SEATS) return { outcome: 'no-quorum', why: `only ${d.seats.length} seat${d.seats.length === 1 ? '' : 's'} drafted; a sitting needs ${MIN_SEATS}`, diff: d };
  if (lineages.size < MIN_LINEAGES) return { outcome: 'no-quorum', why: `every seat is one lineage (${[...lineages][0]}); agreement among copies is an echo, not a check`, diff: d };

  if (o.kind === 'value') {
    return { outcome: 'to-owner', why: d.bucket === 'unanimous'
      ? 'every seat agreed, but this is a value: a check cannot prove it, so the owner decides and writes down why'
      : 'this is a value and the seats differ: the owner decides and writes down why', diff: d };
  }

  const c = isObj(o.check) && o.check.ran === true ? normalize(o.check.answer) : null;
  if (c === null) return { outcome: 'to-owner', why: d.bucket === 'unanimous' ? 'every seat agreed, but no check ran: agreement alone is a flag, not a pass' : 'the seats differ and no check ran', diff: d };
  if (d.bucket !== 'unanimous') {
    const right = d.groups.filter((g) => g.answer === c).flatMap((g) => g.seats);
    return { outcome: 'to-owner', why: `the seats differ; the check says "${c}"` + (right.length ? `, as ${right.join(', ')} drafted` : ', which no seat drafted'), check: c, diff: d };
  }
  if (d.groups[0].answer !== c) return { outcome: 'to-owner', why: `every seat agreed on "${d.groups[0].answer}", and the check says "${c}": the room was wrong together`, check: c, diff: d };
  return { outcome: 'floor', why: 'every seat agreed and the check confirmed it', answer: c, check: c, diff: d };
}

/** ruling(decision, owner) → the line the ledger keeps when the owner decides: their answer and their reason, or nothing. */
export function ruling(decision, owner) {
  if (!isObj(decision) || decision.outcome !== 'to-owner') return { ok: false, why: 'only a question sent to the owner takes an owner’s ruling' };
  if (!isObj(owner) || !normalize(owner.answer)) return { ok: false, why: 'a ruling needs the owner’s answer' };
  const reason = typeof owner.reason === 'string' ? owner.reason.trim() : '';
  if (reason.length < 10) return { ok: false, why: 'a ruling needs the reason, in words, so it can be read and changed later' };
  return { ok: true, line: { answer: normalize(owner.answer), reason, by: 'owner' } };
}

export default { KINDS, MIN_SEATS, MIN_LINEAGES, normalize, seatsOf, diff, decide, ruling };
