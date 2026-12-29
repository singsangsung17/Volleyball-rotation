import { addRally, changeRally, dropRally, flipServe } from "./quick.js";
import { serverOn } from "./court.js";

const EDIT = 100000;
const over = (u, t, target) => Math.max(u, t) >= target && Math.abs(u - t) >= 2;

const search = (m, goal, limit) => {
  const wins = m.rallies.map((ra) => !!ra.won);
  const n = wins.length;
  const start = n ? m.rallies[0].serving : m.serving;
  const target = m.target || 25;
  const W = (goal.them + 1) * 12;
  const keyOf = (u, t, rot, s) => u * W + t * 12 + rot * 2 + (s ? 1 : 0);
  const layers = Array.from({ length: n + 1 }, () => new Map());
  const put = (i, u, t, rot, s, cost, from) => {
    if (u > goal.us || t > goal.them || cost >= EDIT * (limit + 1)) return;
    const k = keyOf(u, t, rot, s);
    const had = layers[i].get(k);
    if (!had || cost < had.cost) layers[i].set(k, { i, u, t, rot, s, cost, from });
  };
  const play = (x, i, won, cost, op) => {
    if (won) put(i, x.u + 1, x.t, x.s ? x.rot : (x.rot + 1) % 6, true, cost, { x, op });
    else put(i, x.u, x.t + 1, x.rot, false, cost, { x, op });
  };
  if (!(goal.never && start)) put(0, 0, 0, 0, start, 0, null);
  if (!(goal.never && !start)) put(0, 0, 0, 0, !start, EDIT + n, { x: null, op: { do: "start" } });
  for (let i = 0; i <= n; i += 1) {
    const late = n - i;
    for (let sum = 0; sum <= goal.us + goal.them; sum += 1) {
      for (let u = Math.max(0, sum - goal.them); u <= Math.min(sum, goal.us); u += 1) {
        for (let r = 0; r < 12; r += 1) {
          const x = layers[i].get(u * W + (sum - u) * 12 + r);
          if (!x) continue;
          if (i < n) put(i + 1, x.u, x.t, x.rot, x.s, x.cost + EDIT + late, { x, op: { do: "drop", i } });
          if (over(x.u, x.t, target)) continue;
          [true, false].forEach((won) => play(x, i, won, x.cost + EDIT + late, { do: "add", i, won }));
          if (i < n) {
            play(x, i + 1, wins[i], x.cost, null);
            play(x, i + 1, !wins[i], x.cost + EDIT + late, { do: "flip", i, won: !wins[i] });
          }
        }
      }
    }
  }
  const end = layers[n].get(keyOf(goal.us, goal.them, goal.rot, goal.serving));
  if (!end) return null;
  const ops = [];
  for (let x = end; x; x = x.from ? x.from.x : null) if (x.from && x.from.op) ops.push(x.from.op);
  return ops;
};

export const findFix = (m, goal) => {
  if (goal.us < 0 || goal.them < 0) return null;
  const most = m.rallies.length + goal.us + goal.them + 1;
  for (const limit of [2, 5, most]) {
    const ops = search(m, goal, limit);
    if (ops) return ops;
  }
  return null;
};

const unsure = (won) => (won ? "usUnsure" : "themUnsure");

export const applyFix = (m, ops) => ops.reduce((x, op) => {
  if (op.do === "start") return flipServe(x, serverOn);
  if (op.do === "drop") return dropRally(x, op.i, serverOn);
  if (op.do === "flip") return changeRally(x, op.i, { end: unsure(op.won) }, serverOn);
  return addRally(x, op.i, unsure(op.won), serverOn);
}, m);

export const fixText = (m, ops) => {
  const side = (won) => (won ? "我們得分" : "對方得分");
  const out = [];
  if (ops.some((o) => o.do === "start")) out.push("一開始誰先發球選反了，已經改過來。");
  const groups = [
    ["add", (o) => o.won, (won, list) => `少記了 ${list.length} 球${side(won)}，已經補上。`],
    ["drop", (o) => !!m.rallies[o.i].won, (won, list) => `多記了 ${list.length} 球${side(won)}，拿掉的是第 ${list.map((o) => o.i + 1).reverse().join("、")} 球。`],
    ["flip", (o) => o.won, (won, list) => `有 ${list.length} 球按反了，第 ${list.map((o) => o.i + 1).reverse().join("、")} 球改成${side(won)}。`],
  ];
  groups.forEach(([kind, wonOf, say]) => [true, false].forEach((won) => {
    const list = ops.filter((o) => o.do === kind && wonOf(o) === won);
    if (list.length) out.push(say(won, list));
  }));
  if (ops.some((o) => o.do === "add" || o.do === "flip")) out.push("不知道是誰的，先算「不確定」，不會算到別人身上。");
  if (ops.some((o) => o.do !== "start")) out.push("是哪一球是系統猜的，不對的話可以在「記過的球」改。");
  return out;
};

