import { DEFAULT_ANCHORS } from "./anchors.js";
import { MODE_B2, MODE_TURN } from "../../foundation/constants.js";

export const EMPTY_COURT = [null, null, null, null, null, null];
export const uid = (p) => p + Math.random().toString(36).slice(2, 8);
export const newTeam = (name) => ({
  id: uid("t"), name, roster: [], court: [...EMPTY_COURT], mode: null, slotRot: 0, pri: {}, backMode: "def", tweaks: {}, liberoId: null,
  anchors: JSON.parse(JSON.stringify(DEFAULT_ANCHORS)), recvMode: "R5",
});

export const PRESETS = {
  "砲中(雙)": ["舉球", "大砲", "攔中", "舉球", "大砲", "攔中"],
  "中砲(雙)": ["舉球", "攔中", "大砲", "舉球", "攔中", "大砲"],
  "砲背(雙)": ["舉球", "副攻", "大砲", "舉球", "副攻", "大砲"],
  // 砲中背(雙)：兩位舉球輪到前排時當副攻打（見 effRole），所以舉球永遠只在後排
  [MODE_B2]: ["舉球", "大砲", "攔中", "舉球", "大砲", "攔中"],
  // 單舉：全隊只有一位舉球，有三輪舉球會在後排
  單舉: ["舉球", "大砲", "攔中", "副攻", "大砲", "攔中"],
  [MODE_TURN]: Array(6).fill(MODE_TURN),
};

/* rot＝這一隊「位置對號位」的偏移量（team.slotRot，0–5）。
   有名字的人輪轉時是人在 court 裡移動，位置跟著人走；
   沒有名字的格子沒有東西可以移動，所以改由這個偏移量帶著轉。
   兩者一起轉，號位與位置的對應才不會錯開。 */
export const slotRoleAt = (seq, zoneIdx, rot) => seq[(zoneIdx + (rot || 0)) % 6];

// 沒有存檔時的起始團隊
export const DEFAULT_TEAMS = [{
  id: "t-demo",
  name: "示範隊",
  mode: null,
  anchors: JSON.parse(JSON.stringify(DEFAULT_ANCHORS)),
  recvMode: "R5",
  court: [...EMPTY_COURT],
  roster: ["小安", "小琪", "小雨", "小晴", "小葵", "小恩", "小柔", "小嵐"].map((n, i) => ({
    id: "d" + (i + 1), name: n, role: "", libero: false,
  })),
}];
export const untouched = (t, games, sets) => {
  const [demo] = DEFAULT_TEAMS;
  return t.id === demo.id && t.name === demo.name && !t.mode && !t.practice && !t.court.some(Boolean)
    && t.roster.length === demo.roster.length && t.roster.every((e, i) => e.name === demo.roster[i].name && !e.tally && !Number.isInteger(e.number))
    && ![...games, ...sets].some((x) => x.teamId === t.id);
};
export const newPlayer = (fields = {}) => ({
  id: uid("m"), name: "", role: "", wish1: "", wish2: "", number: null, height: null, reach: null, jump: null, flex: null, sprint: null, hand: "", ...fields,
});
export const ROSTER_LIMIT = 40;
export const splitNames = (text, roster) => {
  const all = text.split(/[\s,、，\n]+/).filter(Boolean);
  const names = all.filter((n, i) => all.indexOf(n) === i);
  const same = names.filter((n) => roster.some((e) => e.name === n));
  const fresh = names.filter((n) => !same.includes(n));
  const room = Math.max(0, ROSTER_LIMIT - roster.length);
  return { add: fresh.slice(0, room), same, over: fresh.slice(room) };
};
// 後排依位置固定防守位置（可改；設為 null 即不套用）
export const DEFAULT_ROLE_MAP = { 攔中: "L", 副攻: "L", 大砲: "C", 舉球: "R", 自由: null };

export const syncCourtRoles = (t) => {
  const seq = t.mode && PRESETS[t.mode];
  if (!seq) return t;
  const roster = t.roster.map((e) => {
    const z = t.court.indexOf(e.id);
    return z >= 0 ? { ...e, role: slotRoleAt(seq, z, t.slotRot) } : e;
  });
  return { ...t, roster };
};

const pairKind = (roles) =>
  roles.includes("舉球") ? "set"
    : roles.includes("大砲") ? "opp"
      : roles.every((r) => r === "攔中" || r === "副攻") ? "mid" : null;

const pairKinds = (seq) => {
  if (!seq) return null;
  const kinds = [0, 1, 2].map((i) => pairKind([seq[i], seq[i + 3]]));
  return ["set", "opp", "mid"].every((k) => kinds.filter((x) => x === k).length === 1) ? kinds : null;
};

export const switchMode = (t, mode) => {
  if (t.mode === mode) return t;
  const rot = t.slotRot || 0;
  const from = pairKinds(t.mode && PRESETS[t.mode]);
  const to = pairKinds(PRESETS[mode]);
  if (!from || !to || from.indexOf("set") !== to.indexOf("set")) return syncCourtRoles({ ...t, mode });
  const court = [...EMPTY_COURT];
  t.court.forEach((id, z) => {
    const idx = (z + rot) % 6;
    const half = idx >= 3 ? 3 : 0;
    const newIdx = to.indexOf(from[idx % 3]) + half;
    court[(newIdx - rot + 6) % 6] = id;
  });
  return syncCourtRoles({ ...t, mode, court });
};

const shiftRounds = (map, d) => Object.fromEntries(Object.entries(map || {}).map(([key, v]) => {
  const [r, ...rest] = key.split(":");
  return [[(Number(r) + d + 6) % 6, ...rest].join(":"), v];
}));
export const rotateTeam = (t, step) => ({
  ...t,
  court: step > 0 ? [...t.court.slice(1), t.court[0]] : [t.court[5], ...t.court.slice(0, 5)],
  slotRot: ((t.slotRot || 0) + step + 6) % 6,
  tweaks: shiftRounds(t.tweaks, -step),
  pri: shiftRounds(t.pri, -step),
  ...(t.moved ? { moved: shiftRounds(t.moved, -step) } : {}),
  ...(t.why ? { why: shiftRounds(t.why, -step) } : {}),
});
export const roundsAhead = (court, started) =>
  Math.max(0, [0, 1, 2, 3, 4, 5].findIndex((k) => started.every((id, i) => id === court[(i + k) % 6])));

export const clearCourt = (t) => ({ ...t, court: [...EMPTY_COURT], slotRot: 0 });
