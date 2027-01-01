import { FRONT } from "../../foundation/constants.js";
import { checkLegal } from "./rotation.js";

export const MOVED = 0.03;
const NEAR_NET = 0.2;
const LITTLE = 0.15;
const ZONES = [1, 2, 3, 4, 5, 6];

const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
export const movesOf = (base, now) => now.flatMap((s) => {
  const from = (base.find((b) => b.pos === s.pos) || {}).xy;
  return from && apart(from, s.xy) >= MOVED ? [{ pos: s.pos, from, to: s.xy, spot: s }] : [];
});

const sceneOfKey = (key) => key.split(":")[1];
export const countTweaks = (tweaks, scene = null) =>
  new Set(Object.keys(tweaks || {}).filter((k) => !scene || sceneOfKey(k) === scene).map((k) => k.split(":").slice(0, 2).join(":"))).size;
export const dropTweaks = (tweaks, scene = null) =>
  (scene ? Object.fromEntries(Object.entries(tweaks || {}).filter(([k]) => sceneOfKey(k) !== scene)) : {});

const blockers = (spots) => spots.filter((s) => FRONT.includes(s.pos) && s.xy[1] <= NEAR_NET).length;
const third = (x) => (x < 0.35 ? "左邊" : x < 0.65 ? "中間" : "右邊");
const wayText = ({ from, to }) => {
  const dx = to[0] - from[0];
  const dy = to[1] - from[1];
  const way = [
    Math.abs(dy) >= Math.abs(dx) * 0.5 && (dy < 0 ? "往前" : "往後"),
    Math.abs(dx) >= Math.abs(dy) * 0.5 && (dx < 0 ? "往左" : "往右"),
  ].filter(Boolean).join("、");
  return `${way}${apart(from, to) < LITTLE ? "一點" : ""}`;
};

export const moveNotes = (scene, base, now, nameOf, hidden = []) => {
  const moves = movesOf(base, now);
  const out = [];
  if (scene === "recv") {
    const named = now.map((s) => ({ pos: s.pos, xy: s.xy, e: { name: nameOf(s) } }));
    const wrong = ZONES.every((p) => named.some((s) => s.pos === p)) ? checkLegal(named) : [];
    if (wrong.length) out.push({ bad: true, text: `站位錯誤：${wrong.map((t) => t.replace(/（\d號位）/g, "").replace(/ /g, "")).join("；")}` });
  }
  if (!moves.length) return out;
  if (scene === "serve") {
    const m = moves.find((x) => x.pos === 1);
    if (m && m.to[1] > 1 && third(m.from[0]) !== third(m.to[0])) out.push({ text: `${nameOf(m.spot)}改在${third(m.to[0])}發球` });
  } else if (scene !== "recv") {
    const [a, b] = [blockers(base), blockers(now)];
    if (a !== b) out.push({ text: `攔網 ${a} 人變 ${b} 人` });
  }
  const small = moves.filter((m) => hidden.includes(m.pos));
  if (small.length) out.push({ text: small.map((m) => `${nameOf(m.spot)}${wayText(m)}`).join("，") });
  return out;
};
