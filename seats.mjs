// seats.mjs — a seat is earned from the record, not from a name.
//
// Every sitting record says what each seat answered to each FACT, and what the code check found. This adds
// those up per seat and says where the seat stands. Only checked facts count: a value has no right answer,
// so no seat gains or loses standing over one. A new version of a model (a new digest) starts a new record,
// because yesterday's score belongs to yesterday's weights.
//
//   EARNED     — right on at least 9 in 10 checked facts, over at least MIN_ASKED of them
//   HOLDS      — in between
//   STOOD DOWN — right on half or fewer, over at least MIN_ASKED: the seat does not sit on facts until
//                a new version of it arrives or the owner seats it again
//   TOO FEW    — fewer than MIN_ASKED checked facts on record: nothing can be said yet
//
// A stood-down seat is never removed from the record, and standing never touches the quorum rules in
// sitting.mjs (three seats, two lineages, every fact code-checked). This only decides who is asked.
//
// Design credit: Gary W. Floyd, Lumiea Systems Research Division — ThunderStruck Service LLC —
// "NEXUS — Distributed Synthetic Intelligence: Architecture, Ethics, and the GEP-Native Mind," 2026
// (§4.2: specialist models are promoted or demoted on their measured performance). Ours counts only
// answers a code check could mark.
//
// Pure: records in, a table out.
import { normalize } from './sitting.mjs';

export const MIN_ASKED = 12;
export const EARN_NUM = 9, EARN_DEN = 10;   // at least 9 in 10
export const DOWN_NUM = 1, DOWN_DEN = 2;    // half or fewer

const isObj = (x) => x !== null && typeof x === 'object' && !Array.isArray(x);
const words = (x) => typeof x === 'string' && x.trim() !== '';

/**
 * tally(records) → { ok, seats: [{ seat, model, digest, asked, right, wrong: ['<sitting>:<id>'] }] }
 * One row per seat + model + digest, in the order first seen. A fact counts only when the record carries the
 * check's answer for it and the seat gave a draft; a question asked twice in one sitting counts once.
 */
export function tally(records) {
  if (!Array.isArray(records)) return { ok: false, why: 'records must be a list of sitting records' };
  const rows = new Map();
  for (const rec of records) {
    if (!isObj(rec) || !Array.isArray(rec.seats) || !Array.isArray(rec.decisions)) return { ok: false, why: 'each record needs seats and decisions' };
    const facts = new Map();
    for (const d of rec.decisions) if (isObj(d) && d.kind === 'fact' && words(d.id) && words(d.check) && !facts.has(d.id)) facts.set(d.id, normalize(d.check));
    for (const s of rec.seats) {
      if (!isObj(s) || !words(s.seat) || !isObj(s.answers)) return { ok: false, why: 'each seat needs a name and its answers' };
      const key = JSON.stringify([s.seat, s.model || null, s.digest || null]);
      const row = rows.get(key) || rows.set(key, { seat: s.seat, model: s.model || null, digest: s.digest || null, asked: 0, right: 0, wrong: [] }).get(key);
      for (const [id, check] of facts) {
        const a = s.answers[id];
        if (!isObj(a) || !words(a.draft)) continue;
        row.asked++;
        if (normalize(a.draft) === check) row.right++; else row.wrong.push(String(rec.sitting) + ':' + id);
      }
    }
  }
  return { ok: true, seats: [...rows.values()] };
}

/** standingOf(row) → 'earned' | 'holds' | 'stood down' | 'too few', from whole-number counts only. */
export function standingOf(row) {
  if (!isObj(row) || !Number.isInteger(row.asked) || !Number.isInteger(row.right) || row.asked < 0 || row.right < 0 || row.right > row.asked) return { ok: false, why: 'a row needs whole counts, with right no more than asked' };
  if (row.asked < MIN_ASKED) return { ok: true, standing: 'too few', why: row.asked + ' checked fact' + (row.asked === 1 ? '' : 's') + ' on record; ' + MIN_ASKED + ' are needed before anything is said' };
  const said = row.right + ' right of ' + row.asked;
  if (row.right * EARN_DEN >= row.asked * EARN_NUM) return { ok: true, standing: 'earned', why: said + ': at least 9 in 10' };
  if (row.right * DOWN_DEN <= row.asked * DOWN_NUM) return { ok: true, standing: 'stood down', why: said + ': half or fewer' };
  return { ok: true, standing: 'holds', why: said };
}

/** table(records) → every seat with its counts and its standing. */
export function table(records) {
  const t = tally(records);
  if (!t.ok) return { ok: false, why: t.why };
  return { ok: true, seats: t.seats.map((r) => { const s = standingOf(r); return { ...r, standing: s.standing, why: s.why }; }) };
}

/**
 * mayAsk(tableSeats, seat, model, digest) → { ask, why }
 * A seat is asked unless THIS version of it stands down. A version with no record yet is asked: it is new.
 */
export function mayAsk(tableSeats, seat, model, digest) {
  const row = (Array.isArray(tableSeats) ? tableSeats : []).find((r) => r.seat === seat && r.model === (model || null) && r.digest === (digest || null));
  if (row && row.standing === 'stood down') return { ask: false, why: seat + ' stands down on facts (' + row.why + ')' };
  return { ask: true, why: row ? seat + ': ' + row.standing + ' (' + row.why + ')' : seat + ': no record for this version yet' };
}

export default { MIN_ASKED, tally, standingOf, table, mayAsk };
