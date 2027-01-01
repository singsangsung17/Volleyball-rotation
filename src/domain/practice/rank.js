import { LATELY, TALLY_ITEMS, tallyTrend } from "./tally.js";

const ONE_MOVES = 10;
const TEAM_MOVES = 5;
const moved = (now, before, by) => (now - before >= by ? "進步" : before - now >= by ? "退步" : "");

export const rankOf = (people, key) => people.map((e) => ({ e, ...tallyTrend(e, key) })).filter((r) => r.dots.length)
  .sort((a, b) => a.now.part / a.now.total - b.now.part / b.now.total)
  .map(({ e, dots, now, before, enough }) => ({ id: e.id, name: e.name, pct: now.pct, mark: enough ? moved(now.pct, before.pct, ONE_MOVES) : dots.length < LATELY ? `只記過 ${dots.length} 次` : "" }));

const teamMove = (people, key) => {
  const rows = people.map((e) => tallyTrend(e, key)).filter((r) => r.enough);
  if (!rows.length) return null;
  const pct = (part) => Math.round((rows.reduce((a, r) => a + r[part].part, 0) / rows.reduce((a, r) => a + r[part].total, 0)) * 100);
  return moved(pct("now"), pct("before"), TEAM_MOVES);
};
const WORDS = { 進步: "比之前進步", 退步: "比之前退步", "": "跟之前差不多" };
const ORDER = ["退步", "", "進步"];

export const adviceOf = (people) => {
  const seen = TALLY_ITEMS.map(([key, label]) => ({ key, label, move: teamMove(people, key) })).filter((x) => x.move !== null);
  if (!seen.length) return { text: "", first: null };
  const [a, b] = seen;
  if (!b) return { text: `${a.label}${WORDS[a.move]}。`, first: null };
  if (a.move === b.move) return { text: `${a.label}和${b.label}都${WORDS[a.move]}。`, first: null };
  const first = ORDER.indexOf(a.move) < ORDER.indexOf(b.move) ? a : b;
  return { text: `${a.label}${WORDS[a.move]}，${b.label}${WORDS[b.move]}。`, first };
};
