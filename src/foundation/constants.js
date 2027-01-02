/* ============================================================
   PART 0 — 角色
   引擎只看「組」：舉球=S、攔中/副攻=M、大砲/自由=X（同組可互為對角）
   前排中間那位是攔中或副攻，決定防守用「砲中」還是「砲背」那一套定點
   ============================================================ */
// 名單頁能選的位置。「自由」已改用每位球員的 libero 開關指定，這裡不再列出，
// 但 GROUP／DEFAULT_BACK_ROLE 仍保留它，舊存檔裡的「自由」不會壞掉
export const ROLE_LIST = ["舉球", "大砲", "副攻", "攔中"];
export const WISHES = [...ROLE_LIST, "自由"];
export const GROUP = { 舉球: "S", 攔中: "M", 副攻: "M", 大砲: "X", 自由: "X" };
/* 五種模式，以及每個模式會用到哪幾套防守定點（M＝砲中、A＝砲背、B＝砲中背）。
   這張表是模式清單的單一來源：定點頁的按鈕、防守排、存檔裡的 anchors.def 都看它。
   單舉六輪前排會在 砲中舉／砲中背 之間交替，所以是兩套。 */
export const MODE_VARIANTS = {
  "砲中(雙)": ["M"],
  "中砲(雙)": ["M"],
  "砲背(雙)": ["A"],
  "砲中背(雙)": ["B"],
  單舉: ["M", "B"],
  輪舉: ["A"],
};
export const MODE_KEYS = Object.keys(MODE_VARIANTS);
export const MODE_ORDER = ["輪舉", "砲背(雙)", "中砲(雙)", "砲中(雙)", "單舉", "砲中背(雙)"];
export const MODE_LABEL = {
  "砲中(雙)": "4-2 砲中（舉砲中）",
  "中砲(雙)": "4-2 砲中（舉中砲）",
  "砲背(雙)": "4-2 兩邊",
  "砲中背(雙)": "6-2 砲中背",
  單舉: "5-1 單舉",
  輪舉: "輪舉",
};
export const MODE_DESC = {
  "砲中(雙)": "場上有兩位舉球。站在前排的那位舉球，後排的那位防守。發球輪流的順序是：舉球 → 大砲 → 攔中。",
  "中砲(雙)": "場上有兩位舉球。站在前排的那位舉球，後排的那位防守。發球輪流的順序是：舉球 → 攔中 → 大砲。跟「4-2 砲中（舉砲中）」只差在這個順序。",
  "砲背(雙)": "場上有兩位舉球。站在前排的那位舉球，後排的那位防守。另外四個人是兩位大砲、兩位副攻。",
  "砲中背(雙)": "場上有兩位舉球。站在後排的那位舉球，前排的那位改當副攻去攻擊，所以前排永遠有三個人可以打。",
  單舉: "整隊只有一位舉球，六輪都是同一個人舉。他在後排時，前排三個人都可以攻擊。",
  輪舉: "不固定誰舉球。輪到 3 號位的人就舉球，六個人都會舉到。站位先跟「4-2 兩邊」一樣，想改就到「六輪全圖」點一張拖。",
};
export const BODY = [
  ["height", "身高（公分）", 100, 230], ["reach", "摸高（公分）", 100, 400], ["jump", "立定跳（公分）", 30, 400],
  ["flex", "柔軟度（公分）", -50, 80], ["sprint", "100 公尺（秒）", 9, 60],
];
export const MODE_TURN = "輪舉";
export const MODE_B2 = "砲中背(雙)"; // 只有這個模式的舉球會在前排改打副攻（見 effRole）
// 每一套防守定點的「原生」模式：查不到指定模式時從這裡退回
export const VARIANT_HOME = { M: "砲中(雙)", A: "砲背(雙)", B: "砲中背(雙)" };
// 全圖切到「位置」模式時圈圈裡顯示的簡稱
export const ROLE_ABBR = { 舉球: "舉", 大砲: "砲", 攔中: "中", 副攻: "背", 自由: "自" };
// 接發模式 → 接發人數（畫面標題用）
const ONE_SETS = { R3: "3", R4: "4" };
const PAIR_SETS = { R3: "4", R4: "4", R5: "5" };
export const recvChoices = (mode) => (["單舉", MODE_B2].includes(mode) ? ONE_SETS : PAIR_SETS);
export const recvOf = (mode, key) => (recvChoices(mode)[key] ? key : mode === "單舉" ? "R3" : mode === MODE_B2 ? "R4" : "R5");
export const recvLabel = (mode, key) => {
  const n = recvChoices(mode)[recvOf(mode, key)];
  return `${n}人${n !== "3" && recvOf(mode, key) === "R3" ? "・壓左" : ""}`;
};
export const FRONT = [4, 3, 2]; // 左4 中3 右2
export const BACK = [5, 6, 1];  // 左5 中6 右1
export const ZONE_NAME = { 1: "右後・先發球", 2: "右前", 3: "中前", 4: "左前", 5: "左後", 6: "中後" };
export const C = {
  paper: "#F3F5F8", dot: "#DCE1E8", court: "#DAB596", courtDeep: "#CDA889",
  line: "#F6F1E8", ink: "#1B2430", red: "#C4402B", blue: "#4C9FD4",
  panel: "#FFFFFF", edge: "#D9DFE7", muted: "#5F6B7A", warn: "#B5552F", green: "#4F8A3F",
  back: "#C9DCE4",
};
export const FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",system-ui,sans-serif';
export const MONO = 'ui-monospace,Menlo,monospace';
export const VB_H = 148;
// 對方進攻點（藍球）在網另一側的位置：左右兩點靠近邊線
export const BALL_X = { L: 0.12, C: 0.5, R: 0.88 };
export const toPx = (x) => x * 100;
export const toPy = (y) => 30 + y * 100;
