import { MODE_KEYS, MODE_VARIANTS } from "../foundation/constants.js";
import { normalizeAnchors, defAnchors } from "../domain/team/anchors.js";
import { DEFAULT_TEAMS, DEFAULT_ROLE_MAP } from "../domain/team/team.js";
import { gamesFromSets } from "../domain/match/game.js";
import { SYNC_ENABLED, createRemote } from "./remote.js";

export const STORAGE_KEY = "volley-squad-v1";
export const STORAGE_V = 19; // 每次改變存檔結構就 +1，並在 MIGRATIONS 補一步

/* ---- 存檔位置 ----------------------------------------------------------
   Claude 內建環境有 window.storage（每位使用者各自一份，預設 shared=false）。
   自行部署成網站時沒有這個 API，退回瀏覽器的 localStorage（每台裝置一份）。
   兩種情況都是「各存各的」，不同使用者不會互相覆蓋。
   ---------------------------------------------------------------------- */
const hostStore = () => (typeof window !== "undefined" && window.storage) || null;
export const createStore = (remote = null) => ({
  async get(key) {
    const h = hostStore();
    if (h) return h.get(key, false); // false＝個人資料，非共用
    const v = window.localStorage.getItem(key);
    const saved = remote ? await remote.open(v) : v;
    if (saved == null) return null;
    if (saved !== v) window.localStorage.setItem(key, saved);
    return { key, value: saved };
  },
  async set(key, value) {
    const h = hostStore();
    if (h) return h.set(key, value, false);
    window.localStorage.setItem(key, value);
    if (remote) remote.push(value);
    return { key, value };
  },
  async remove(key) {
    const h = hostStore();
    if (h) return h.delete(key, false);
    window.localStorage.removeItem(key);
    return { key, deleted: true };
  },
  sync: remote && {
    status: remote.status,
    subscribe: remote.subscribe,
    check: remote.check,
    keepMine: remote.keepMine,
    async takeTheirs(key) {
      const saved = await remote.takeTheirs();
      if (saved === null) return false;
      window.localStorage.setItem(key, saved);
      return true;
    },
  },
});
export const store = createStore(SYNC_ENABLED ? createRemote() : null);

/* ---- 存檔升級 ----------------------------------------------------------
   MIGRATIONS[n] 把「第 n 版」轉成「第 n+1 版」，只處理那一步的差異。
   舊存檔沒有 v 欄位（v1–v4 期間結構變過數次且無法區分），
   由 fromLegacy() 一次正規化到目前結構。
   新增結構改動時：STORAGE_V += 1，並在此加上 MIGRATIONS[舊版號]。
   ---------------------------------------------------------------------- */
const MIGRATIONS = {
  // v5 → v6：原本單一名單，改成可以有多個團隊
  5: (d) => ({
    anchors: d.anchors,
    roleMap: d.roleMap,
    activeId: null,
    teams: (d.roster && d.roster.length)
      ? [{ id: "t-legacy", name: "我的隊伍", roster: d.roster, court: d.court || [null, null, null, null, null, null] }]
      : [],
  }),
  // v6 → v7：接發拆成 4 人／5 人兩套，並記住目前用哪一套
  6: (d) => ({
    ...d,
    recvMode: "R5",
    anchors: d.anchors ? normalizeAnchors(d.anchors) : d.anchors,
  }),
  // v7 → v8：前排規則改成「有背時 舉→中、背→右」，
  // 舊存檔的砲背座標仍是「FC＝背、FR＝舉」的年代，把中／右對調回來
  7: (d) => {
    const def = d.anchors && d.anchors.def;
    if (!def || !def.A) return { ...d };
    const A = {};
    ["L", "C", "R"].forEach((k) => {
      const s = def.A[k];
      A[k] = s ? { ...s, FC: s.FR, FR: s.FC } : s;
    });
    return { ...d, anchors: { ...d.anchors, def: { ...def, A } } };
  },
  // v8 → v9：預設團隊「小巨人」。舊存檔存著空的團隊清單會蓋掉預設值，
  // 這一步只在清單為空時補上，之後使用者刪掉就是刪掉，不會再長回來
  8: (d) => ({ ...d, teams: d.teams && d.teams.length ? d.teams : DEFAULT_TEAMS }),
  // v9 → v10：新增「跑位目標位」座標（介面已移除，資料仍保留）
  9: (d) => ({ ...d, anchors: d.anchors ? normalizeAnchors(d.anchors) : d.anchors }),
  // v10 → v11：新增比賽追蹤
  10: (d) => ({ ...d, match: null }),
  // v11 → v12：後排防守取消「依位置」那一層，把舊設定併進每位球員身上
  11: (d) => {
    const rm = d.roleMap || {};
    return {
      ...d,
      roleMap: null,
      teams: (d.teams || []).map((t) => ({
        ...t,
        roster: (t.roster || []).map((e) => ({ ...e, back: e.back || rm[e.role] || null })),
      })),
    };
  },
  // v12 → v13：打完的局存進清單，統計才有跨場資料
  12: (d) => ({ ...d, sets: [] }),
  // v13 → v14：後排防守改成三種模式。已經逐人設定過的隊伍沿用「特」，維持原本行為
  13: (d) => ({
    ...d,
    teams: (d.teams || []).map((t) => ({
      ...t,
      backMode: t.backMode || ((t.roster || []).some((e) => e.back) ? "custom" : "def"),
    })),
  }),
  // v14 → v15：定點與接發人數改成每隊一份。
  // 順序很重要：先把原本的全域座標複製給每一支隊伍，複製完才拿掉頂層欄位。
  14: (d) => ({
    ...d,
    teams: (d.teams || []).map((t) => ({
      ...t,
      anchors: t.anchors || (d.anchors ? normalizeAnchors(d.anchors) : normalizeAnchors({})),
      recvMode: t.recvMode || d.recvMode || "R5",
    })),
    anchors: undefined,
    recvMode: undefined,
  }),
  // v15 → v16：新增三人接發、舉球在後排的接發套數（P1/P5/P6）與第三套防守「砲中背」。
  // 重跑一次 normalizeAnchors 就會補上這些新結構的預設值，既有座標原封不動。
  15: (d) => ({
    ...d,
    teams: (d.teams || []).map((t) => ({
      ...t,
      anchors: t.anchors ? normalizeAnchors(t.anchors) : t.anchors,
    })),
  }),
  // v16 → v17：模式改名（另外新增了「砲中背(雙)」，舊存檔不會有，不用處理）
  16: (d) => {
    const rename = { 砲中: "砲中(雙)", 砲背: "砲背(雙)" };
    return {
      ...d,
      teams: (d.teams || []).map((t) => (rename[t.mode] ? { ...t, mode: rename[t.mode] } : t)),
    };
  },
  /* v17 → v18：模式名稱的括號改半形；防守定點改成每個模式各存一份。
     normalizeAnchors 會把舊的共用 def.M／A／B 深拷貝給每個用得到的模式
     （砲中(雙).M、砲背(雙).A、砲中背(雙).B、單舉.M、單舉.B），座標原封不動。
     注意順序：要先改名再正規化，anchors 才會存到新的模式名底下。 */
  17: (d) => {
    // 模式名稱把全形括號換成半形；換完認得出來才算數，認不出來的原樣保留
    const half = (m) => (typeof m === "string" ? m.replace(/（/g, "(").replace(/）/g, ")") : m);
    return {
      ...d,
      teams: (d.teams || []).map((t) => ({
        ...t,
        mode: MODE_KEYS.includes(half(t.mode)) ? half(t.mode) : t.mode,
        anchors: t.anchors ? normalizeAnchors(t.anchors) : t.anchors,
      })),
    };
  },
  18: (d) => ({ ...d, ...gamesFromSets(d.sets, d.match, d.activeId) }),
  // 下次改結構時照這個形狀往下加：
  // 19: (d) => ({ ...d, 新欄位: 預設值 }),
};


// 無版本號的舊存檔 → 目前結構
function fromLegacy(d) {
  return {
    v: 5,
    roster: (d.roster || []).map((e) => ({
      id: e.id, name: e.name || "", role: e.role || "", libero: !!e.libero,
      back: e.back || null, // 後排固定位置
    })),
    court: d.court,
    // 注意：fromLegacy 產出的是 v5 結構，接著會被 MIGRATIONS[5] 轉成團隊制
    anchors: d.anchors ? normalizeAnchors(d.anchors) : null,
    roleMap: d.roleMap ? { ...DEFAULT_ROLE_MAP, ...d.roleMap } : null,
  };
}

// 回傳目前結構的存檔物件；存檔比程式新時回傳 null（不冒險解析）
export function upgradeSave(raw) {
  let d = JSON.parse(raw);
  if (typeof d.v !== "number") d = fromLegacy(d);
  while (d.v < STORAGE_V) {
    const step = MIGRATIONS[d.v];
    if (!step) { d = { ...d, v: STORAGE_V }; break; } // 缺步驟就跳到最新，不中斷
    d = { ...step(d), v: d.v + 1 };
  }
  return d.v > STORAGE_V ? null : fillMissingModes(d);
}

const fillMissingModes = (d) => {
  if (!Array.isArray(d.teams)) return d;
  let changed = false;
  const teams = d.teams.map((t) => {
    const A = t && t.anchors;
    if (!A || !A.def) return t;
    const missing = MODE_KEYS.filter((m) => !A.def[m]);
    if (!missing.length) return t;
    changed = true;
    const def = { ...A.def };
    missing.forEach((m) => {
      def[m] = Object.fromEntries(MODE_VARIANTS[m].map((v) => [v, JSON.parse(JSON.stringify(defAnchors(A, m, v)))]));
    });
    return { ...t, anchors: { ...A, def } };
  });
  return changed ? { ...d, teams } : d;
};

export const BACKUP_APP = "volleyball-rotation";
const NOT_BACKUP = "這不是 Volley Lab 的備份檔";
const TOO_NEW = "備份檔版本比目前程式新，請先更新網頁";

export const buildBackup = ({ teams, activeId, match, sets, games }, now = new Date()) =>
  JSON.stringify({ app: BACKUP_APP, v: STORAGE_V, exportedAt: now.toISOString(), teams, activeId, match, sets, games });

export const backupFileName = (now = new Date()) => {
  const p = (n) => String(n).padStart(2, "0");
  return `Volley Lab 備份-${now.getFullYear()}${p(now.getMonth() + 1)}${p(now.getDate())}.json`;
};

export const parseBackup = (text) => {
  let raw;
  try { raw = JSON.parse(text); } catch { return { ok: false, reason: NOT_BACKUP }; }
  if (!raw || typeof raw !== "object" || raw.app !== BACKUP_APP || typeof raw.v !== "number") return { ok: false, reason: NOT_BACKUP };
  let data;
  try { data = upgradeSave(text); } catch { return { ok: false, reason: NOT_BACKUP }; }
  if (data === null) return { ok: false, reason: TOO_NEW };
  if (!Array.isArray(data.teams)) return { ok: false, reason: NOT_BACKUP };
  return { ok: true, data };
};

export const OLD_KEY = `${STORAGE_KEY}-before-v${STORAGE_V}`;

export const keepOld = (raw) => {
  try {
    let v = 0;
    try { v = JSON.parse(raw).v || 0; } catch { v = 0; }
    if (v >= STORAGE_V || window.localStorage.getItem(OLD_KEY) !== null) return;
    window.localStorage.setItem(OLD_KEY, raw);
  } catch { return; }
};

export const oldBackup = () => {
  try {
    const raw = window.localStorage.getItem(OLD_KEY);
    if (raw === null) return null;
    try {
      const d = JSON.parse(raw);
      return typeof d.v === "number" ? JSON.stringify({ app: BACKUP_APP, ...d }) : raw;
    } catch { return raw; }
  } catch { return null; }
};

export const dropOld = () => { try { window.localStorage.removeItem(OLD_KEY); } catch { return; } };

export const writeSave = async ({ teams, activeId, match, sets, games }) => {
  try {
    return !!(await store.set(STORAGE_KEY, JSON.stringify({ v: STORAGE_V, teams, activeId, match, sets, games })));
  } catch {
    return false;
  }
};

export const createSaveGate = (write = writeSave) => {
  let paused = false;
  let locked = false;
  return {
    pause: () => { paused = true; },
    isPaused: () => paused,
    lock: () => { locked = true; },
    unlock: () => { locked = false; },
    isLocked: () => locked,
    save: (payload) => (paused || locked ? Promise.resolve(null) : write(payload)),
  };
};
