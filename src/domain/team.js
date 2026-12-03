import { DEFAULT_ANCHORS } from "./anchors.js";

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
