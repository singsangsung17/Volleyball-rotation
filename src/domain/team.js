import { DEFAULT_ANCHORS } from "./anchors.js";
import { PRESETS, slotRoleAt } from "./rotation.js";

export const EMPTY_COURT = [null, null, null, null, null, null];
export const uid = (p) => p + Math.random().toString(36).slice(2, 8);
export const newTeam = (name) => ({
  id: uid("t"), name, roster: [], court: [...EMPTY_COURT], mode: null, slotRot: 0, pri: {}, backMode: "def", tweaks: {}, liberoId: null,
  anchors: JSON.parse(JSON.stringify(DEFAULT_ANCHORS)), recvMode: "R5",
});

// 沒有存檔時的起始團隊
export const DEFAULT_TEAMS = [{
  id: "t-giants",
  name: "小巨人",
  mode: null,
  anchors: JSON.parse(JSON.stringify(DEFAULT_ANCHORS)),
  recvMode: "R5",
  court: [...EMPTY_COURT],
  roster: ["安", "佾", "羊", "蓁", "宋", "妙", "張", "邱"].map((n, i) => ({
    id: "g" + (i + 1), name: n, role: "", libero: false,
  })),
}];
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

export const clearCourt = (t) => ({ ...t, court: [...EMPTY_COURT], slotRot: 0 });
