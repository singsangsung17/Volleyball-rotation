import { isPart } from "./parts.js";
import { addRally, changeRally, dropRally, firstChoices, flipServe, reopenSet } from "./quick.js";
import { serverOn } from "./court.js";

const NEAR = 15 * 60 * 1000;
export const pairOf = (x) => (x && x.vs ? { vs: x.vs, round: x.round } : {});
const crossed = (a, b) => a !== b && !isPart(a) && !isPart(b) && !!a.vs && a.teamId === b.teamId && a.gameId === b.gameId && a.squad === b.vs && a.vs === b.squad;

const nearest = (list, x) => list.filter((y) => crossed(x, y))
  .map((y) => ({ y, same: y.round === x.round, gap: Math.abs((y.startedAt || 0) - (x.startedAt || 0)) }))
  .sort((a, b) => b.same - a.same || (a.same ? (b.y.rallies || []).length - (a.y.rallies || []).length : 0) || a.gap - b.gap);

export const rivalOf = (sets, x) => {
  if (!x.vs || isPart(x)) return null;
  const [best] = nearest(sets, x);
  if (!best || best.same) return best ? best.y : null;
  if (best.gap > NEAR || nearest(sets, best.y).some((z) => z.same)) return null;
  const [back] = nearest(sets, best.y);
  return back.y === x || (back.y.setNo === x.setNo && back.y.squad === x.squad) ? best.y : null;
};

export const splitAt = (a, b) => {
  const [p, q] = [a.rallies || [], b.rallies || []];
  if (!p.length || !q.length) return null;
  if (p[0].serving === q[0].serving) return { at: 0, serve: true };
  const n = Math.max(p.length, q.length);
  for (let i = 0; i < n; i += 1) if (!p[i] || !q[i] || p[i].won === q[i].won) return { at: i, serve: false };
  return null;
};

export const clashesOf = (sets) => {
  const out = [];
  sets.forEach((a) => {
    const b = rivalOf(sets, a);
    if (!b || out.some((x) => x.sets.includes(a) || x.sets.includes(b))) return;
    const diff = splitAt(a, b);
    if (diff) out.push({ sets: a.squad < b.squad ? [a, b] : [b, a], ...diff });
  });
  return out;
};

const patched = (x, m) => ({ ...x, rallies: m.rallies, us: m.us, them: m.them, ...(m.subs ? { subs: m.subs } : {}) });
export const clashFixes = (x, other, { at, serve }) => {
  const m = reopenSet({ ...x, startedAt: x.startedAt || x.at }, serverOn);
  if (serve) return [{ key: "serve", label: "先發球的隊選反了", run: () => patched(x, flipServe(m, serverOn)) }];
  const [mine, theirs] = [x.rallies[at], other.rallies[at]];
  const end = theirs && !theirs.won ? "usUnsure" : "themUnsure";
  return [
    ...(theirs ? [{ key: "add", label: "我漏記了一球", run: () => patched(x, addRally(m, at, end, serverOn)) }] : []),
    ...(mine && theirs ? [{ key: "flip", label: "我按反了", run: () => patched(x, changeRally(m, at, { end }, serverOn)) }] : []),
    ...(mine ? [{ key: "drop", label: "我多記了一球", run: () => patched(x, dropRally(m, at, serverOn)) }] : []),
  ];
};

const TURN = { true: { miss: "ace", plain: "good", good: "plain" }, false: { ace: "miss", good: "plain", plain: "good" } };
const lend = (ra, rb) => {
  let next = ra;
  if (!ra.serving && ra.won && ra.end === "usUnsure" && (rb.first === "miss" || rb.end === "serveMiss")) next = { ...next, end: "oppMiss", lent: true };
  const first = TURN[ra.serving][rb.first];
  if ((ra.first === undefined || ra.first === "none") && first && firstChoices(ra).some(([k]) => k === first)) next = { ...next, first, lent: true };
  return next;
};

export const lendPairs = (sets) => {
  if (!sets.some((x) => x.vs)) return sets;
  return sets.map((x) => {
    const y = x.vs && x.input === "quick" ? rivalOf(sets, x) : null;
    if (!y || y.input !== "quick") return x;
    const diff = splitAt(x, y);
    const upTo = diff ? diff.at : x.rallies.length;
    return upTo ? { ...x, rallies: x.rallies.map((ra, i) => (i < upTo ? lend(ra, y.rallies[i]) : ra)) } : x;
  });
};
