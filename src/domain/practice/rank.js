import { LATELY, TALLY_ITEMS, tallyOf, tallyTrend } from "./tally.js";

const ONE_MOVES = 10;
const TEAM_MOVES = 5;
const moved = (now, before, by) => (now - before >= by ? "進步" : before - now >= by ? "退步" : "");

export const rankOf = (people, key) => people.map((e) => ({ e, ...tallyTrend(e, key) })).filter((r) => r.dots.length)
  .sort((a, b) => a.now.part / a.now.total - b.now.part / b.now.total)
  .map(({ e, dots, now, before, enough }) => ({ id: e.id, name: e.name, pct: now.pct, mark: enough ? moved(now.pct, before.pct, ONE_MOVES) : dots.length < LATELY ? `只記過 ${dots.length} 次` : "" }));

const teamMove = (people, key, by) => {
  const rows = people.map((e) => tallyTrend(e, key)).filter((r) => r.enough);
  if (!rows.length) return null;
  const pct = (part) => Math.round((rows.reduce((a, r) => a + r[part].part, 0) / rows.reduce((a, r) => a + r[part].total, 0)) * 100);
  return moved(pct("now"), pct("before"), by);
};
const WORDS = { 進步: "比之前進步", 退步: "比之前退步", "": "跟之前差不多" };
const ORDER = ["退步", "", "進步"];

const moveAdvice = (people, by) => {
  const seen = TALLY_ITEMS.map(([key, label]) => ({ key, label, move: teamMove(people, key, by) })).filter((x) => x.move !== null);
  if (!seen.length) return { text: "", first: null };
  const [a, b] = seen;
  if (!b) return { text: `${a.label}${WORDS[a.move]}。`, first: null };
  if (a.move === b.move) return { text: `${a.label}和${b.label}都${WORDS[a.move]}。`, first: null };
  const first = ORDER.indexOf(a.move) < ORDER.indexOf(b.move) ? a : b;
  return { text: `${a.label}${WORDS[a.move]}，${b.label}${WORDS[b.move]}。`, first };
};

export const adviceOf = (people, by = TEAM_MOVES, worth = null) => {
  const { text, first } = moveAdvice(people, by);
  const [key, label] = TALLY_ITEMS.find(([k]) => k === worth) || [];
  return { text, first: key ? { key, label } : first };
};

const pctOf = (list) => Math.round((list.reduce((a, x) => a + x.ok, 0) / list.reduce((a, x) => a + x.n, 0)) * 100);
export const teamOn = (people, date, key) => {
  const now = people.filter((e) => tallyOf(e, date, key));
  if (!now.length) return null;
  const last = now.flatMap((e) => Object.keys(e.tally).filter((d) => d < date && tallyOf(e, d, key))).sort().pop();
  const both = last ? now.filter((e) => tallyOf(e, last, key)) : [];
  const move = both.length ? moved(pctOf(both.map((e) => tallyOf(e, date, key))), pctOf(both.map((e) => tallyOf(e, last, key))), TEAM_MOVES) : null;
  return { pct: pctOf(now.map((e) => tallyOf(e, date, key))), than: move === null ? "" : move ? `比上次${move}` : "跟上次差不多" };
};

export const oneAdvice = (e) => adviceOf([e], ONE_MOVES);
export const moveOf = ({ now, before, enough }) => (enough ? moved(now.pct, before.pct, ONE_MOVES) || "差不多" : "");
