import { useState, useMemo, useRef, useEffect } from "react";

/* ============================================================
   PART 0 — 角色
   引擎只看「組」：舉球=S、攔中/副攻=M、大砲/自由=X（同組可互為對角）
   前排中間那位是攔中或副攻，決定防守用「砲中」還是「砲背」那一套定點
   ============================================================ */
// 名單頁能選的位置。「自由」已改用每位球員的 libero 開關指定，這裡不再列出，
// 但 GROUP／DEFAULT_BACK_ROLE 仍保留它，舊存檔裡的「自由」不會壞掉
export const ROLE_LIST = ["舉球", "大砲", "副攻", "攔中"];
export const GROUP = { 舉球: "S", 攔中: "M", 副攻: "M", 大砲: "X", 自由: "X" };
/* 四種模式，以及每個模式會用到哪幾套防守定點（M＝砲中、A＝砲背、B＝砲中背）。
   這張表是模式清單的單一來源：定點頁的按鈕、防守排、存檔裡的 anchors.def 都看它。
   單舉六輪前排會在 砲中舉／砲中背 之間交替，所以是兩套。 */
export const MODE_VARIANTS = {
  "砲中(雙)": ["M"],
  "砲背(雙)": ["A"],
  "砲中背(雙)": ["B"],
  單舉: ["M", "B"],
};
export const MODE_KEYS = Object.keys(MODE_VARIANTS);
export const MODE_B2 = "砲中背(雙)"; // 只有這個模式的舉球會在前排改打副攻（見 effRole）
// 每一套防守定點的「原生」模式：查不到指定模式時從這裡退回
export const VARIANT_HOME = { M: "砲中(雙)", A: "砲背(雙)", B: "砲中背(雙)" };
// 全圖切到「位置」模式時圈圈裡顯示的簡稱
export const ROLE_ABBR = { 舉球: "舉", 大砲: "砲", 攔中: "中", 副攻: "背", 自由: "自" };

/* ============================================================
   PART 1 — 定點表（全系統的座標真相）
   接發＝號位制（1–6）　防守＝角色制（FL/FC/FR/BL/BC/BR）
   防守分三套：A＝砲背（前排有副攻）、M＝砲中（前排有攔中）、B＝砲中背（前排沒有舉球）
   砲中：砲(左) 中(中) 舉(右)　／　砲背：砲(左) 舉(中) 背(右)
   砲中背：砲(左) 中(中) 背(右)（砲中背(雙)與單舉會輪到）
   發球圖用固定的平行陣（SERVE_GRID），格子分配與防守完全同一套規則；
   1號位是發球員，站在端線外
   ============================================================ */
// 發球站位：平行的兩排，格子分配與防守同一套規則（前排看角色、後排看個人設定）
export const SERVE_GRID = {
  FL: [0.20, 0.14], FC: [0.50, 0.14], FR: [0.80, 0.14],
  BL: [0.20, 0.70], BC: [0.50, 0.70], BR: [0.80, 0.70],
  SV: [0.80, 1.06], // 發球員（1號位）站端線外
};
export const DEFAULT_ANCHORS = {
  // 使用者的慣用陣型（實際拉點校準）
  // 接發分三種人數：R5＝5人接發、R4＝4人接發、R3＝3人接發；
  // 每種人數再依舉球站的號位分 P1–P6（P1／P5／P6 是舉球在後排，砲中背(雙) 與單舉會用到）
  recv: {
    R5: { // 5 人接發
      P1: { 1: [0.947, 0.561], 2: [0.85, 0.454], 3: [0.513, 0.257], 4: [0.104, 0.442], 5: [0.293, 0.787], 6: [0.709, 0.795] },
      P2: { 1: [0.746, 0.816], 2: [0.906, 0.115], 3: [0.828, 0.413], 4: [0.168, 0.407], 5: [0.297, 0.816], 6: [0.503, 0.616] },
      P3: { 1: [0.787, 0.844], 2: [0.837, 0.368], 3: [0.595, 0.127], 4: [0.189, 0.373], 5: [0.248, 0.821], 6: [0.525, 0.625] },
      P4: { 1: [0.798, 0.816], 2: [0.847, 0.356], 3: [0.188, 0.394], 4: [0.075, 0.093], 5: [0.266, 0.81], 6: [0.523, 0.643] },
      P5: { 1: [0.757, 0.804], 2: [0.843, 0.43], 3: [0.191, 0.437], 4: [0.088, 0.105], 5: [0.04, 0.207], 6: [0.359, 0.812] },
      P6: { 1: [0.691, 0.77], 2: [0.84, 0.467], 3: [0.5, 0.06], 4: [0.174, 0.469], 5: [0.361, 0.779], 6: [0.5, 0.2] },
    },
    R4: { // 4 人接發（不接的兩位拉到網前）
      P1: { 1: [0.96, 0.592], 2: [0.859, 0.513], 3: [0.505, 0.165], 4: [0.168, 0.5], 5: [0.322, 0.766], 6: [0.645, 0.8] },
      P2: { 1: [0.675, 0.746], 2: [0.906, 0.115], 3: [0.825, 0.458], 4: [0.086, 0.079], 5: [0.187, 0.462], 6: [0.341, 0.763] },
      P3: { 1: [0.837, 0.504], 2: [0.67, 0.236], 3: [0.595, 0.127], 4: [0.19, 0.498], 5: [0.353, 0.762], 6: [0.688, 0.749] },
      P4: { 1: [0.772, 0.769], 2: [0.824, 0.438], 3: [0.157, 0.102], 4: [0.052, 0.239], 5: [0.208, 0.577], 6: [0.413, 0.832] },
      P5: { 1: [0.73, 0.779], 2: [0.817, 0.484], 3: [0.214, 0.482], 4: [0.118, 0.084], 5: [0.079, 0.233], 6: [0.398, 0.807] },
      P6: { 1: [0.718, 0.745], 2: [0.859, 0.422], 3: [0.5, 0.06], 4: [0.138, 0.444], 5: [0.36, 0.777], 6: [0.5, 0.2] },
    },
    R3: { // 3 人接發：舉球與副攻已拉開不接，第三個不接的人由使用者自行拖走
      P1: { 1: [0.902, 0.698], 2: [0.797, 0.547], 3: [0.477, 0.15], 4: [0.172, 0.144], 5: [0.191, 0.642], 6: [0.523, 0.762] },
      P2: { 1: [0.88, 0.584], 2: [0.885, 0.135], 3: [0.169, 0.642], 4: [0.051, 0.129], 5: [0.348, 0.93], 6: [0.522, 0.665] },
      P3: { 1: [0.862, 0.652], 2: [0.594, 0.224], 3: [0.499, 0.112], 4: [0.182, 0.575], 5: [0.535, 0.716], 6: [0.714, 0.93] },
      P4: { 1: [0.957, 0.814], 2: [0.188, 0.596], 3: [0.109, 0.256], 4: [0.075, 0.078], 5: [0.508, 0.713], 6: [0.84, 0.658] },
      P5: { 1: [0.82, 0.7], 2: [0.865, 0.162], 3: [0.2, 0.652], 4: [0.135, 0.113], 5: [0.046, 0.242], 6: [0.5, 0.8] },
      P6: { 1: [0.834, 0.636], 2: [0.775, 0.227], 3: [0.563, 0.101], 4: [0.169, 0.581], 5: [0.486, 0.713], 6: [0.566, 0.233] },
    },
  },
  /* 防守：模式 → 套別 → 對方攻擊方向。每個模式各存一份，
     改其中一個模式的點不會動到別的模式（哪個模式用哪幾套見 MODE_VARIANTS）。 */
  def: {
    "砲中(雙)": {
      // M＝砲中：砲(左) 中(中) 舉(右)
      M: {
        L: { FL: [0.174, 0.075], FC: [0.314, 0.291], FR: [0.805, 0.33], BL: [0.171, 0.841], BC: [0.475, 0.798], BR: [0.703, 0.656] },
        C: { FL: [0.285, 0.342], FC: [0.509, 0.127], FR: [0.762, 0.33], BL: [0.235, 0.708], BC: [0.5, 0.88], BR: [0.786, 0.687] },
        R: { FL: [0.168, 0.364], FC: [0.781, 0.097], FR: [0.635, 0.337], BL: [0.303, 0.641], BC: [0.568, 0.816], BR: [0.869, 0.844] },
      },
    },
    "砲背(雙)": {
      // A＝砲背：砲(左) 舉(中) 背(右)
      A: {
        L: { FL: [0.216, 0.075], FC: [0.364, 0.325], FR: [0.826, 0.348], BL: [0.171, 0.841], BC: [0.475, 0.798], BR: [0.703, 0.656] },
        C: { FL: [0.285, 0.342], FC: [0.503, 0.154], FR: [0.725, 0.339], BL: [0.235, 0.708], BC: [0.5, 0.88], BR: [0.786, 0.687] },
        R: { FL: [0.168, 0.364], FC: [0.633, 0.325], FR: [0.807, 0.076], BL: [0.303, 0.641], BC: [0.568, 0.816], BR: [0.869, 0.844] },
      },
    },
    "砲中背(雙)": {
      // B＝砲中背：砲(左) 中(中) 背(右)
      B: {
        L: { FL: [0.153, 0.043], FC: [0.294, 0.31], FR: [0.826, 0.348], BL: [0.171, 0.841], BC: [0.475, 0.798], BR: [0.703, 0.656] },
        C: { FL: [0.294, 0.334], FC: [0.509, 0.067], FR: [0.728, 0.339], BL: [0.235, 0.708], BC: [0.5, 0.88], BR: [0.786, 0.687] },
        R: { FL: [0.168, 0.364], FC: [0.64, 0.075], FR: [0.854, 0.06], BL: [0.303, 0.641], BC: [0.568, 0.816], BR: [0.869, 0.844] },  // FC 為避開 FR 重疊而外移：預設值，待使用者校準
      },
    },
    "單舉": {
      // M＝砲中：砲(左) 中(中) 舉(右)
      M: {
        L: { FL: [0.174, 0.075], FC: [0.314, 0.291], FR: [0.805, 0.33], BL: [0.171, 0.841], BC: [0.475, 0.798], BR: [0.703, 0.656] },
        C: { FL: [0.285, 0.342], FC: [0.509, 0.127], FR: [0.762, 0.33], BL: [0.235, 0.708], BC: [0.5, 0.88], BR: [0.786, 0.687] },
        R: { FL: [0.168, 0.364], FC: [0.781, 0.097], FR: [0.635, 0.337], BL: [0.303, 0.641], BC: [0.568, 0.816], BR: [0.869, 0.844] },
      },
      // B＝砲中背：砲(左) 中(中) 背(右)
      B: {
        L: { FL: [0.153, 0.043], FC: [0.294, 0.31], FR: [0.826, 0.348], BL: [0.171, 0.841], BC: [0.475, 0.798], BR: [0.703, 0.656] },
        C: { FL: [0.294, 0.334], FC: [0.509, 0.067], FR: [0.728, 0.339], BL: [0.235, 0.708], BC: [0.5, 0.88], BR: [0.786, 0.687] },
        R: { FL: [0.168, 0.364], FC: [0.64, 0.075], FR: [0.854, 0.06], BL: [0.303, 0.641], BC: [0.568, 0.816], BR: [0.869, 0.844] },  // FC 為避開 FR 重疊而外移：預設值，待使用者校準
      },
    },
  },
};
// 跑位目標位（目前介面未使用，保留結構讓已拖曳過的座標不會在載入時被丟掉）
DEFAULT_ANCHORS.move = JSON.parse(JSON.stringify(DEFAULT_ANCHORS.recv));

export const DEF_MAP = { d1: "R", d2: "C", d3: "L" };
/* 取某個模式的某一套防守定點。模式沒選、存檔還沒補上那一套時，
   先退回同一套定點的原生模式，再退回內建預設值——不會回傳 undefined。 */
// 這一隊的定點；結構缺東西（舊版存檔、手動匯入）就整包退回預設值
export const anchorsOf = (t) =>
  ((t && t.anchors && t.anchors.recv && t.anchors.def && t.anchors.def[MODE_KEYS[0]])
    ? t.anchors : DEFAULT_ANCHORS);
export const defAnchors = (A, mode, variant) => {
  const d = (A && A.def) || {};
  const home = VARIANT_HOME[variant] || MODE_KEYS[0];
  return (d[mode] && d[mode][variant])
    || (d[home] && d[home][variant])
    || DEFAULT_ANCHORS.def[home][variant];
};
// 接發模式 → 接發人數（畫面標題用）
export const RECV_N = { R3: "3", R4: "4", R5: "5" };

/* ============================================================
   PART 2 — 純引擎
   ============================================================ */
export const FRONT = [4, 3, 2]; // 左4 中3 右2
export const BACK = [5, 6, 1];  // 左5 中6 右1
/* 砲中背(雙)：兩位舉球都是雙重身份——輪到前排時當副攻打，輪到後排才是舉球。
   名單上他們的位置一律是「舉球」，引擎要看的是「這一輪實際打什麼」，
   所以全檔一律用 effRole(e, pos, mode) 取角色，不要直接讀 e.role。 */
export const effRole = (e, pos, mode) =>
  (!e ? null
    : mode === MODE_B2 && e.role === "舉球" && FRONT.includes(pos) ? "副攻"
      : e.role);
// 前排沒有舉球 →「砲中背」；前排有副攻 →「砲背」；其餘 →「砲中」
export const frontVariant = (occ, mode) =>
  !FRONT.some((p) => effRole(occ[p], p, mode) === "舉球") ? "B"
    : FRONT.some((p) => effRole(occ[p], p, mode) === "副攻") ? "A" : "M";
export const PIN_SLOT = { L: "BL", C: "BC", R: "BR" };
export const PIN_NAME = { L: "守左", C: "守中", R: "守右" };
// 前排的點只要圓圈碰得到網線（半徑 9／100），就視為那一套的攔網球員
export const NET_TOUCH = 0.09;
// 防守頁畫記號時，筆畫本身要碰到網線（y=0）才算攔網——只看整筆最高的那個點。
// 這是容許的手誤：畫到 y 還差一點點也認。覺得太鬆或太緊就改這個數字
export const NET_TOUCH_INK = 0.02;
export const FRONT_SLOTS = ["FL", "FC", "FR"];

// 後排三格分配，三層優先序：
// ① 個人指定的格子 → ② 依基本輪轉順序遞補
// 同一格若兩人搶，先輪到的人（5→6→1）取得，另一人往下一層遞補；三格必定填滿
/* 後排防守位置有三種模式：
   def    預設   ── 依隊伍模式查 MODE_BACK_ROLE（沒選模式時用 DEFAULT_BACK_ROLE）
   none   不指定 ── 全部依基本輪轉順序
   custom 特     ── 逐人指定，撞格的輪次由使用者用 pri 排除
   pri：{ "輪次:格子": 球員id } */
// 沒選過模式時的後備表（也留著給舊資料裡的「自由」位置）
export const DEFAULT_BACK_ROLE = { 大砲: "C", 攔中: "L", 副攻: "L", 舉球: "R", 自由: "L" };
// 「預設」後排守位：每個模式各一張表（位置 → 格子）
export const MODE_BACK_ROLE = {
  "砲中(雙)": { 攔中: "L", 大砲: "C", 舉球: "R" },
  "砲背(雙)": { 副攻: "L", 大砲: "C", 舉球: "R" },
  "砲中背(雙)": { 攔中: "L", 大砲: "C", 舉球: "R" },
  單舉: { 攔中: "L", 大砲: "C", 舉球: "R", 副攻: "R" },
};
export const backRoleTable = (teamMode) => MODE_BACK_ROLE[teamMode] || DEFAULT_BACK_ROLE;
export const LIBERO_BACK = "L"; // 自由球員替上場時守左
export const backWant = (e, pos, serve, mode, teamMode) => {
  if (!e || mode === "none") return null;
  if (mode === "custom") return e.back || null;
  if (e.libero && !(serve && pos === 1)) return LIBERO_BACK; // 這一格其實是自由球員
  return backRoleTable(teamMode)[effRole(e, pos, teamMode)] || null;
};

// 「預設」那段說明文字，跟著模式走（沒選模式就照後備表講）
export const backRuleText = (teamMode) =>
  Object.keys(backRoleTable(teamMode))
    .filter((r) => r !== "自由")
    .map((r) => `${r}${PIN_NAME[backRoleTable(teamMode)[r]]}`)
    .join("・") + `・自由球員${PIN_NAME[LIBERO_BACK]}`;

export function backOrder(occ, r, pri, mode, serve, ovBack, teamMode) {
  // ovBack＝這一球臨時指定的後排三人（依 左中右），優先於所有規則
  if (ovBack && ovBack.length === 3) {
    const byId = {};
    BACK.forEach((p) => { if (occ[p]) byId[occ[p].id] = { pos: p, e: occ[p] }; });
    const out = ovBack.map((id) => byId[id]).filter(Boolean);
    if (out.length === 3) return out;
  }
  const players = BACK.map((p) => ({ pos: p, e: occ[p] }));
  const slotted = {};
  const done = new Set();
  // 每一格有幾個人想守
  const wantOf = players.map((pl) => backWant(pl.e, pl.pos, serve, mode, teamMode));
  const wantCount = {};
  wantOf.forEach((w) => { if (w) wantCount[w] = (wantCount[w] || 0) + 1; });
  // ① 只有真的撞格時才套用優先權，而且只能指定「想守那一格」的人。
  //    這樣介面上看不到的舊設定就不會暗中生效。
  ["L", "C", "R"].forEach((k) => {
    if ((wantCount[k] || 0) < 2) return;
    const id = pri && pri[`${r}:${k}`];
    if (!id) return;
    const i = players.findIndex((pl, idx) => !done.has(idx) && pl.e && pl.e.id === id && wantOf[idx] === k);
    if (i < 0) return;
    slotted[PIN_SLOT[k]] = players[i];
    done.add(i);
  });
  // ② 其餘照各自想守的格子，先輪到的先取
  players.forEach((pl, i) => {
    if (done.has(i)) return;
    const s = PIN_SLOT[wantOf[i]];
    if (s && !slotted[s]) { slotted[s] = pl; done.add(i); }
  });
  const rest = players.filter((_, i) => !done.has(i)); // ③ 剩下的依輪轉順序遞補
  let ri = 0;
  return ["BL", "BC", "BR"].map((s) => slotted[s] || rest[ri++]);
}


// 同排三人規則撞格：列出每一輪的衝突
// 回傳 [{ r, slot, players:[球員] }]：某一輪同一格有兩人以上想守
export function backConflicts(lineup, mode, teamMode) {
  const out = [];
  for (let r = 0; r < 6; r++) {
    const occ = occupancy(lineup, r);
    const want = {};
    BACK.forEach((p) => {
      const e = occ[p];
      const k = backWant(e, p, false, mode, teamMode);
      if (k) (want[k] = want[k] || []).push(e);
    });
    Object.keys(want).forEach((k) => {
      if (want[k].length > 1) out.push({ r, slot: k, players: want[k] });
    });
  }
  return out;
}

/* 只想看輪轉、還沒指定球員時，用「佔位球員」頂替那一格：
   有指定球員就用本人；沒有人但模式排得出位置，就生一個只存在於計算過程的虛擬球員。
   它永遠不會被寫進 team.court／team.roster，存檔裡看不到它。 */
export const slotEntry = (pos, role) => ({ id: `slot-${pos}`, name: null, role, placeholder: true });
/* rot＝這一隊「位置對號位」的偏移量（team.slotRot，0–5）。
   有名字的人輪轉時是人在 court 裡移動，位置跟著人走；
   沒有名字的格子沒有東西可以移動，所以改由這個偏移量帶著轉。
   兩者一起轉，號位與位置的對應才不會錯開。 */
export const slotRoleAt = (seq, zoneIdx, rot) => seq[(zoneIdx + (rot || 0)) % 6];
export const fillSlots = (entries, teamMode, rot) => {
  const seq = (teamMode && PRESETS[teamMode]) || null;
  if (!seq || entries.every(Boolean)) return entries;
  return entries.map((e, i) => e || slotEntry(i + 1, slotRoleAt(seq, i, rot)));
};

export function occupancy(lineup, r) {
  const occ = {};
  for (let p = 1; p <= 6; p++) occ[p] = lineup[(p - 1 + r) % 6];
  return occ;
}

// 位置簡寫的編號：同位置有兩人時標 1／2（砲1／砲2）。
// 砲中背(雙)的兩位舉球不編號——他們一前一後，簡寫本來就會是「背」與「舉」
/* 某一輪的位置簡寫（id → 「砲」「砲1」…）。
   砲中背(雙)的舉球在前排是副攻、在後排是舉球，同一個人不同輪次標籤會變，
   所以要逐輪算：先用 effRole 取這一輪每個號位的有效位置，
   再在「同一個有效位置」的人之間編號。編號依 court 順序，六輪都不會跳號；
   一輪裡只有一個人的位置（例如砲中背(雙)的 1 背 1 舉）就不編號。 */
export function roleTagsAt(lineup, r, teamMode) {
  const occ = occupancy(lineup, r);
  const eff = {};
  for (let q = 1; q <= 6; q++) {
    const e = occ[q];
    if (e && e.role) eff[e.id] = effRole(e, q, teamMode);
  }
  const group = {};
  lineup.forEach((e) => { // 依 court 順序分組，編號才穩定
    if (!e || !eff[e.id]) return;
    (group[eff[e.id]] = group[eff[e.id]] || []).push(e.id);
  });
  const out = {};
  Object.entries(group).forEach(([role, ids]) => {
    ids.forEach((id, i) => {
      out[id] = (ROLE_ABBR[role] || "？") + (ids.length > 1 ? String(i + 1) : "");
    });
  });
  return out;
}

export function frontByRole(occ, set, mode) {
  const roles = FRONT.map((p) => effRole(occ[p], p, mode));
  if (roles.some((r) => !GROUP[r])) return { err: "前排有位置未定" };
  if (roles.filter((r) => GROUP[r] === "X").length !== 1) return { err: "前排大砲不是 1 人" };
  // 前排三格，三種組合：
  //   舉＋中＋砲：砲→左、中→中、舉→右
  //   舉＋背＋砲：砲→左、舉→中、背→右
  //   中＋背＋砲：砲→左、中→中、背→右（單舉前排沒有舉球時）
  const n = (r) => roles.filter((x) => x === r).length;
  let slotFor;
  if (n("舉球") === 1 && n("副攻") === 1) slotFor = (rl) => (rl === "副攻" ? "FR" : rl === "舉球" ? "FC" : "FL");
  else if (n("舉球") === 1 && n("攔中") === 1) slotFor = (rl) => (rl === "舉球" ? "FR" : rl === "攔中" ? "FC" : "FL");
  else if (n("攔中") === 1 && n("副攻") === 1) slotFor = (rl) => (rl === "副攻" ? "FR" : rl === "攔中" ? "FC" : "FL");
  else return { err: "前排角色組合不符" };
  return {
    spots: FRONT.map((p, i) => {
      const k = slotFor(roles[i]);
      return { pos: p, e: occ[p], xy: set[k], slot: k }; // slot 要留著，攔網選人靠它
    }),
  };
}

// 自由球員替上：該員輪到後排即替換；但發球那一格由本人發球（自由不能發球）
// keepServer＝1號位那位還在場上（他剛發完球，整個回合都留著），自由球員不會替他
export const liberoIn = (e, pos, keepServer) => !!(e && e.libero) && BACK.includes(pos) && !(keepServer && pos === 1);

// 站位解析：{ok, spots:[{pos, e, xy, lib}]} 或 {ok:false, reason}
export function formation(lineup, r, sceneId, A, recvMode, pri, backMode, weServe, ovBack, teamMode) {
  if (lineup.length !== 6 || lineup.some((e) => !e)) return { ok: false, reason: "有格子還沒排位置" };
  const occ = occupancy(lineup, r);

  if (sceneId === "recv") {
    // 前排剛好一個舉球就用他的號位；舉球在後排時（單舉、砲中背(雙)）改用全場唯一那位
    const fs = FRONT.filter((p) => effRole(occ[p], p, teamMode) === "舉球");
    const all = [1, 2, 3, 4, 5, 6].filter((p) => effRole(occ[p], p, teamMode) === "舉球");
    const sp = fs.length === 1 ? fs[0] : all.length === 1 ? all[0] : null;
    if (!sp) return { ok: false, reason: fs.length ? `前排舉球 ${fs.length} 人` : `全場舉球 ${all.length} 人` };
    const set = (A.recv[recvMode || "R5"] || A.recv.R5)["P" + sp];
    if (!set) return { ok: false, reason: `沒有「舉球在${sp}號位」的定點` };
    return {
      ok: true,
      spots: [1, 2, 3, 4, 5, 6].map((p) => ({ pos: p, e: occ[p], xy: set[p], lib: liberoIn(occ[p], p, false) })),
    };
  }

  // atk＝攻擊模式：跟發球同一組平行陣，只是發球者已經補位進場
  const useGrid = sceneId === "serve" || sceneId === "atk";
  // 發完球的人整個回合都留在場上（發球→防守→攻擊）；要等失分、換對方發球時，
  // 自由球員才會在接發時替他上場。weServe 沒給時（全圖）一律當成我方發球那條線。
  const keepServer =
    sceneId === "serve" ? true
      : sceneId === "recv" ? false
        : weServe === undefined ? true : !!weServe;
  const set = useGrid ? SERVE_GRID : defAnchors(A, teamMode, frontVariant(occ, teamMode))[DEF_MAP[sceneId]];
  const f = frontByRole(occ, set, teamMode);
  if (f.err) return { ok: false, reason: f.err };
  const spots = [...f.spots];
  backOrder(occ, r, pri, backMode, keepServer, ovBack, teamMode).forEach((b, i) => {
    const k = ["BL", "BC", "BR"][i];
    const xy = sceneId === "serve" && b.pos === 1 ? SERVE_GRID.SV : set[k];
    spots.push({ ...b, xy, slot: k, lib: liberoIn(b.e, b.pos, keepServer) });
  });
  return { ok: true, spots };
}

// 位置錯誤檢查（僅接發：擊球瞬間的相對順序）
export function checkLegal(spots) {
  const at = {}, who = {};
  spots.forEach((s) => { at[s.pos] = s.xy; who[s.pos] = (s.e && (s.e.name || ROLE_ABBR[s.e.role])) || "？"; });
  const bad = [];
  const nm = (p) => `${who[p]}（${p}號位）`;
  const fb = (f, b) => { if (at[f][1] >= at[b][1]) bad.push(`${nm(f)} 站得比 ${nm(b)} 還後面`); };
  fb(4, 5); fb(3, 6); fb(2, 1);
  const lr = (l, r) => { if (at[l][0] >= at[r][0]) bad.push(`${nm(l)} 站得比 ${nm(r)} 還右邊`); };
  lr(4, 3); lr(3, 2); lr(5, 6); lr(6, 1);
  return bad;
}

/* ============================================================
   比賽追蹤：純狀態轉移，與畫面無關
   一局 25 分，24 平之後要領先 2 分。
   輪轉只在 side-out 發生：我方在「沒有發球權」的狀態下得分才轉一格。
   ============================================================ */
/* 手勢辨識：一筆畫分辨三種記號（座標為球場正規化座標，y 往底線遞增）
   圈＝繞回起點附近；勾＝一個明顯轉折且終點比起點高；斜線＝夠直的一筆
   認不出來時回傳 null，交給畫面上的按鈕手動指定 */
export function recognize(pts) {
  if (!pts || pts.length < 4) return null;
  const d = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
  let path = 0;
  for (let i = 1; i < pts.length; i++) path += d(pts[i - 1], pts[i]);
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
  const size = Math.max(Math.max(...xs) - Math.min(...xs), Math.max(...ys) - Math.min(...ys));
  if (size < 0.05 || path < 0.1) return null; // 太小，當成誤觸
  const A = pts[0], B = pts[pts.length - 1];
  const chord = d(A, B);
  // 累積轉向角：圈接近 360°，勾只有一個轉折，直線幾乎為 0
  let turn = 0;
  for (let i = 2; i < pts.length; i++) {
    const a1 = Math.atan2(pts[i - 1][1] - pts[i - 2][1], pts[i - 1][0] - pts[i - 2][0]);
    const a2 = Math.atan2(pts[i][1] - pts[i - 1][1], pts[i][0] - pts[i - 1][0]);
    let dd = a2 - a1;
    while (dd > Math.PI) dd -= 2 * Math.PI;
    while (dd < -Math.PI) dd += 2 * Math.PI;
    turn += dd;
  }
  if (Math.abs(turn) > 4.4) return "o";                     // 圈（畫不滿也算）
  if (chord / size < 0.45 && path / size > 2.2) return "o"; // 圈（有閉合）
  const cl = Math.max(chord, 1e-6);
  let maxPerp = 0, corner = null;
  for (const q of pts) {
    const t = Math.abs((B[0] - A[0]) * (A[1] - q[1]) - (A[0] - q[0]) * (B[1] - A[1])) / cl;
    if (t > maxPerp) { maxPerp = t; corner = q; }
  }
  if (maxPerp / cl > 0.22 && corner && corner[1] > A[1] && corner[1] > B[1] && B[1] < A[1]) return "v"; // 勾
  if (chord / path > 0.75) return "x"; // 斜線
  return null;
}

export const END_LABEL = {
  ace: "Ace", oppMiss: "對方失誤", atkPoint: "攻擊得分", blockPoint: "攔網得分",
  serveMiss: "發球失誤", recvMiss: "接發失誤", defMiss: "防守失誤", atkMiss: "攻擊失誤",
  blockOut: "攔網出界", blockMiss: "攔網失分", netTouch: "觸網", overLine: "越界",
};
export const WIN_ENDS = ["ace", "oppMiss", "atkPoint", "blockPoint"];
// blockMiss 已無對應按鈕，只留標籤給舊資料看，不列進儀表板
export const LOSE_ENDS = ["serveMiss", "recvMiss", "defMiss", "atkMiss", "blockOut", "netTouch", "overLine"];
// 這些結束原因沒有對應的記號，不去猜是誰
export const NO_BLAME = ["blockPoint", "blockOut", "blockMiss", "netTouch", "overLine"]; // 攔網類：用點選的球員
export const SRC_LABEL = { recv: "接發", def: "防守", atk: "攻擊" };

// 把一堆球算成報表用的數字（純函式，好驗證）
export function statsOf(rallies) {
  const causes = {};
  const byRot = Array.from({ length: 6 }, () => ({ srv: { n: 0, w: 0 }, rcv: { n: 0, w: 0 } }));
  const dir = { L: { n: 0, dug: 0 }, C: { n: 0, dug: 0 }, R: { n: 0, dug: 0 } };
  const trend = [];
  let us = 0, them = 0;
  rallies.forEach((ra) => {
    if (ra.end) causes[ra.end] = (causes[ra.end] || 0) + 1;
    const slot = byRot[ra.rot] && byRot[ra.rot][ra.serving ? "srv" : "rcv"];
    if (slot) { slot.n += 1; if (ra.won) slot.w += 1; }
    (ra.marks || []).forEach((mk) => {
      if (mk.dir && dir[mk.dir]) { dir[mk.dir].n += 1; if (mk.kind === "o") dir[mk.dir].dug += 1; }
    });
    if (ra.won) us += 1; else them += 1;
    trend.push({ us, them, end: ra.end, rot: ra.rot, serving: ra.serving });
  });
  const touches = rallies.reduce((a, ra) => a + (ra.touched || 0), 0);
  return { causes, byRot, dir, trend, touches, total: rallies.length, us, them };
}

// 某個結束原因是誰造成的：發球失誤看發球員，其餘看該球最後一個記號
export function blameOf(rallies, end) {
  const tally = {};
  let us = 0, them = 0;
  rallies.forEach((ra, i) => {
    if (ra.won) us += 1; else them += 1;
    if (ra.end !== end) return;
    let id;
    if (end === "oppMiss") id = "__opp";
    else if (NO_BLAME.includes(end)) id = ra.blockBy || null;  // 攔網：用你點選的攔網球員
    else if (end === "serveMiss" || end === "ace") id = ra.serverId; // 發球相關的算發球員
    else {
      const mk = (ra.marks || []).slice(-1)[0];                 // 其餘看該球最後畫的那個記號
      id = mk ? mk.playerId : null;
    }
    const key = id || "__none";
    (tally[key] = tally[key] || []).push({
      i, us, them, rot: ra.rot, at: ra.at, base: ra._base, setIdx: ra._set, ri: ra._ri,
    });
  });
  return Object.entries(tally).sort((a, b) => b[1].length - a[1].length);
}

// 毫秒轉 mm:ss，給回放影片對時間用
export const clock = (ms) => {
  if (ms === null || ms === undefined || !isFinite(ms) || ms < 0) return "—";
  const s = Math.floor(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;
};

// 攻擊表現拆到每個人：誰出手幾次、得幾分，附上每一次的比分與時間
export function attackByPlayer(rallies) {
  const t = {};
  let us = 0, them = 0;
  rallies.forEach((ra) => {
    if (ra.won) us += 1; else them += 1;
    (ra.marks || []).forEach((mk) => {
      if (mk.src !== "atk") return;
      const id = mk.playerId || "__none";
      const o = (t[id] = t[id] || { point: 0, over: 0, miss: 0, total: 0, list: [] });
      if (mk.kind === "v") o.point += 1;
      else if (mk.kind === "o") o.over += 1;
      else if (mk.kind === "x") o.miss += 1;
      o.total += 1;
      o.list.push({ kind: mk.kind, us, them, rot: ra.rot, at: ra.at, base: ra._base });
    });
  });
  return Object.entries(t)
    .map(([id, o]) => ({ id, ...o, rate: o.total ? Math.round((o.point / o.total) * 100) : null }))
    .sort((a, b) => b.total - a.total);
}

// 攻擊表現：得分／出手數
export function attackOf(rallies) {
  let point = 0, over = 0, miss = 0;
  rallies.forEach((ra) => (ra.marks || []).forEach((mk) => {
    if (mk.src !== "atk") return;
    if (mk.kind === "v") point += 1;
    else if (mk.kind === "o") over += 1;
    else if (mk.kind === "x") miss += 1;
  }));
  const total = point + over + miss;
  const skipped = rallies.reduce((a, ra) => a + (ra.atkSkip || 0), 0);
  const all = total + skipped;
  return {
    point, over, miss, total, skipped, all,
    rate: total ? Math.round((point / total) * 100) : null,
    skipRate: all ? Math.round((skipped / all) * 100) : null,
  };
}

// 給「剛才按了什麼」用的中文標籤
export function labelOf(a) {
  if (!a) return "";
  if (a.kind === "swapback") return a.ovBack ? "後排換位" : "後排復原";
  if (a.page === "serve") return a.kind === "miss" ? "發球失誤" : "發球成功";
  const pg = { def: "防守", recv: "接發", atk: "攻擊" }[a.page] || "";
  if (a.skip) return a.page === "recv" ? "接發跳過（含攻擊）" : `${pg} 跳過`;
  if (a.kind === "ace") return "Ace";
  if (a.kind === "oppmiss") return a.page === "recv" ? "對方發球失誤" : "對方失誤";
  if (a.kind === "touch") return "攔網 touch";
  if (a.kind === "blockPoint") return "攔網得分";
  if (["blockOut", "netTouch", "overLine"].includes(a.kind)) return `攔網 ${END_LABEL[a.kind]}`;
  if (a.mark) {
    const k = { o: a.page === "atk" ? "○過網" : "○接起", x: "✕失誤", v: "✓得分" }[a.mark.kind] || "";
    return `${pg} ${k}`;
  }
  return pg;
}

export const SET_TARGET = 25;
export const setWinner = (us, them) => {
  const done = (a, b) => a >= SET_TARGET && a - b >= 2;
  return done(us, them) ? "us" : done(them, us) ? "them" : null;
};

// 回傳新的比賽狀態；action = { page, kind, ... }
export function applyAction(m, act) {
  if (act.kind === "swapback") return { ...m, ovBack: act.ovBack }; // 只改這一球的後排分配
  const n = { ...m, marks: [...m.marks], rallies: [...m.rallies] };
  const winRally = () => {
    n.us += 1;
    if (!n.serving) { n.rot = (n.rot + 1) % 6; n.serving = true; n.serveCount = 0; } // side-out
  };
  const loseRally = () => { n.them += 1; if (n.serving) { n.serving = false; n.serveCount = 0; } };
  const endRally = (won, end) => {
    n.rallies.push({
      rot: m.rot, serving: m.serving, serverId: n.serverId, serveCount: m.serveCount,
      marks: n.marks, won, end, at: act.at || null,
      touched: n.touched || 0, touchers: n.touchers || [], blockBy: n.blockBy || null,
      atkSkip: n.atkSkip || 0,
    });
    n.marks = [];
    n.serverId = null;
    n.touched = 0;
    n.touchers = [];
    n.blockBy = null;
    n.atkSkip = 0;
    n.ovBack = null; // 臨時換位只在這一球有效
  };

  if (act.page === "serve") {
    n.serveCount = m.serveCount + 1;
    n.serverId = act.serverId;
    if (act.kind === "miss") { loseRally(); endRally(false, "serveMiss"); n.page = "recv"; }
    else n.page = "def";
  } else if (act.kind === "oppmiss") {
    // 對方失誤：我方得分，若原本沒有發球權就 side-out 輪轉
    winRally(); endRally(true, "oppMiss"); n.page = "serve";
  } else if (act.kind === "touch") {
    n.touched = (m.touched || 0) + 1; // 攔到球但回合還沒結束，留在防守頁繼續畫
    n.touchers = [...(m.touchers || []), act.by || null];
  } else if (act.kind === "blockPoint") {
    n.blockBy = act.by || null;
    winRally(); endRally(true, "blockPoint"); n.page = "serve";
  } else if (["blockOut", "blockMiss", "netTouch", "overLine"].includes(act.kind)) {
    n.blockBy = act.by || null;
    loseRally(); endRally(false, act.kind); n.page = "recv";
  } else if (act.kind === "ace") {
    // Ace 在防守頁按下：對方完全沒碰到球。發球數已在發球頁計過，這裡只加分
    winRally(); endRally(true, "ace"); n.page = "serve";
  } else if (act.skip) {
    // 跳過：不留記號直接往下走
    //   防守跳過 → 攻擊（接起來了，攻擊還要記）
    //   攻擊跳過 → 防守（球過網了）
    //   接發跳過 → 直接跳到防守，接發和攻擊都不記
    if (act.page === "atk" || act.page === "recv") n.atkSkip = (m.atkSkip || 0) + 1;
    n.page = act.page === "def" ? "atk" : "def";
  } else {
    n.marks.push(act.mark);
    if (act.page === "def") {
      if (act.mark.kind === "o") n.page = "atk";
      else { loseRally(); endRally(false, "defMiss"); n.page = "recv"; }
    } else if (act.page === "recv") {
      if (act.mark.kind === "o") n.page = "atk";
      else { loseRally(); endRally(false, "recvMiss"); n.page = "recv"; }
    } else if (act.page === "atk") {
      if (act.mark.kind === "o") n.page = "def";
      else if (act.mark.kind === "v") { winRally(); endRally(true, "atkPoint"); n.page = "serve"; }
      else { loseRally(); endRally(false, "atkMiss"); n.page = "recv"; }
    }
  }
  n.winner = setWinner(n.us, n.them);
  if (n.winner) n.page = "done";
  return n;
}

export const SCENES = [
  { id: "serve", label: "發球" },
  { id: "recv", label: "接發" },
  { id: "d3", label: "副攻攻擊", ball: true }, // DEF_MAP.d3 = L（對方從我方左側來）
  { id: "d2", label: "中間攻擊", ball: true },
  { id: "d1", label: "大砲攻擊", ball: true },
];
export const ZONE_NAME = { 1: "右後・先發球", 2: "右前", 3: "中前", 4: "左前", 5: "左後", 6: "中後" };

/* ============================================================
   PART 3 — UI
   ============================================================ */
export const C = {
  paper: "#E7E3D9", dot: "#C6C0B0", court: "#DAB596", courtDeep: "#CDA889",
  line: "#F6F1E8", ink: "#221D17", red: "#C4402B", blue: "#4C9FD4",
  panel: "#FBF9F5", edge: "#D8D2C4", muted: "#7B7365", warn: "#B5552F", green: "#4F8A3F",
  back: "#C9DCE4",
};
export const FONT = '"Noto Sans TC","PingFang TC","Microsoft JhengHei",system-ui,sans-serif';
export const MONO = 'ui-monospace,Menlo,monospace';
export const VB_H = 148;
// 對方進攻點（藍球）在網另一側的位置：左右兩點靠近邊線
export const BALL_X = { L: 0.12, C: 0.5, R: 0.88 };
export const toPx = (x) => x * 100;
export const toPy = (y) => 30 + y * 100;
export const STORAGE_KEY = "volley-squad-v1";
export const STORAGE_V = 18; // 每次改變存檔結構就 +1，並在 MIGRATIONS 補一步

/* ---- 存檔位置 ----------------------------------------------------------
   Claude 內建環境有 window.storage（每位使用者各自一份，預設 shared=false）。
   自行部署成網站時沒有這個 API，退回瀏覽器的 localStorage（每台裝置一份）。
   兩種情況都是「各存各的」，不同使用者不會互相覆蓋。
   ---------------------------------------------------------------------- */
const hostStore = () => (typeof window !== "undefined" && window.storage) || null;
const store = {
  async get(key) {
    const h = hostStore();
    if (h) return h.get(key, false); // false＝個人資料，非共用
    const v = window.localStorage.getItem(key);
    return v == null ? null : { key, value: v };
  },
  async set(key, value) {
    const h = hostStore();
    if (h) return h.set(key, value, false);
    window.localStorage.setItem(key, value);
    return { key, value };
  },
  async remove(key) {
    const h = hostStore();
    if (h) return h.delete(key, false);
    window.localStorage.removeItem(key);
    return { key, deleted: true };
  },
};

/* ---- 存檔升級 ----------------------------------------------------------
   MIGRATIONS[n] 把「第 n 版」轉成「第 n+1 版」，只處理那一步的差異。
   舊存檔沒有 v 欄位（v1–v4 期間結構變過數次且無法區分），
   由 fromLegacy() 一次正規化到目前結構。
   新增結構改動時：STORAGE_V += 1，並在此加上 MIGRATIONS[舊版號]。
   ---------------------------------------------------------------------- */
export const MIGRATIONS = {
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
  // 下次改結構時照這個形狀往下加：
  // 18: (d) => ({ ...d, 新欄位: 預設值 }),
};

// 只收正規點位，順手丟掉早期版本殘留的鍵（例如已廢除的 FA）
export function normalizeAnchors(raw) {
  const out = {
    recv: { R5: {}, R4: {}, R3: {} },
    move: { R5: {}, R4: {}, R3: {} },
    def: {},
  };
  ["recv", "move"].forEach((grp) => {
    const rawGrp = (raw && raw[grp]) || {};
    const flat = !!rawGrp.P2; // 舊格式：recv 直接是 {P2,P3,P4}
    ["R5", "R4", "R3"].forEach((m) => {
      out[grp][m] = {};
      ["P1", "P2", "P3", "P4", "P5", "P6"].forEach((k) => {
        const base = DEFAULT_ANCHORS[grp][m][k];
        const src = (flat ? rawGrp[k] : (rawGrp[m] || {})[k]) || {};
        out[grp][m][k] = {};
        Object.keys(base).forEach((pt) => { out[grp][m][k][pt] = src[pt] || base[pt]; });
      });
    });
  });
  /* 防守：以模式為第一層，每個模式只存它用得到的套別。
     來源依序找 ① 現在的結構 def[模式][套別] ② 舊的共用結構 def[套別]
     （所以 v17 以前的座標會自動複製給每個用到它的模式）③ 更早的扁平結構 def[方向]。
     每個點都複製成新陣列，各模式之間不會共用同一個 array。 */
  const rawDef = (raw && raw.def) || {};
  const flat = !!(rawDef.L && rawDef.L.FL); // 最早期：def 直接是 {L,C,R}
  MODE_KEYS.forEach((m) => {
    out.def[m] = {};
    MODE_VARIANTS[m].forEach((v) => {
      out.def[m][v] = {};
      ["L", "C", "R"].forEach((k) => {
        const base = DEFAULT_ANCHORS.def[m][v][k];
        const src = ((rawDef[m] || {})[v] || {})[k]
          || (flat ? rawDef[k] : (rawDef[v] || {})[k])
          || {};
        out.def[m][v][k] = {};
        Object.keys(base).forEach((pt) => { out.def[m][v][k][pt] = [...(src[pt] || base[pt])]; });
      });
    });
  });
  return out;
}

// 無版本號的舊存檔 → 目前結構
export function fromLegacy(d) {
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
  return d.v > STORAGE_V ? null : d;
}

function Court({ spots, ball, size = 96, fluid, svgRef, onDown, labels, flag, byRole, marks, onCourtTap, dimSlots, ink, onInk, rowColor = true }) {
  const toCourt = (ev, el) => {
    const r = el.getBoundingClientRect();
    return [(ev.clientX - r.left) / r.width, (((ev.clientY - r.top) / r.height) * VB_H - 30) / 100];
  };
  const tap = (ev) => {
    if (!onCourtTap) return;
    const r = ev.currentTarget.getBoundingClientRect();
    const nx = (ev.clientX - r.left) / r.width;
    const ny = (((ev.clientY - r.top) / r.height) * VB_H - 30) / 100;
    onCourtTap(nx, ny);
  };
  const r = size > 150 ? 7 : 9;
  return (
    <svg ref={svgRef} viewBox={`0 0 100 ${VB_H}`} width={fluid ? undefined : size} height={fluid ? undefined : (size * VB_H) / 100}
      onClick={onCourtTap ? tap : undefined}
      onPointerDown={onInk ? (ev) => {
        ev.preventDefault();
        if (ev.currentTarget.setPointerCapture) ev.currentTarget.setPointerCapture(ev.pointerId);
        onInk("start", toCourt(ev, ev.currentTarget));
      } : undefined}
      onPointerMove={onInk ? (ev) => onInk("move", toCourt(ev, ev.currentTarget)) : undefined}
      onPointerUp={onInk ? () => onInk("end") : undefined}
      onPointerCancel={onInk ? () => onInk("end") : undefined}
      style={{
        display: "block", width: fluid ? "100%" : undefined, height: fluid ? "auto" : undefined,
        touchAction: onDown || onInk ? "none" : "auto",
        cursor: onCourtTap || onInk ? "crosshair" : "default",
      }}>
      <rect x="0" y="0" width="100" height="130" rx="4" fill={C.court} />
      <rect x="0" y="0" width="100" height="30" fill={C.courtDeep} opacity="0.45" />
      <line x1="0" y1="30" x2="100" y2="30" stroke={C.line} strokeWidth="1.6" />
      <line x1="0" y1="63" x2="100" y2="63" stroke={C.line} strokeWidth="0.9" opacity="0.8" />
      <rect x="1" y="1" width="98" height="128" rx="3" fill="none" stroke={flag ? C.warn : C.line}
        strokeWidth={flag ? 2.2 : 0.9} opacity={flag ? 1 : 0.7} />
      {ball && <circle cx={toPx(BALL_X[ball])} cy="14" r="4.5" fill={C.blue} />}
      {ink && ink.length > 1 && (
        <polyline fill="none" stroke={C.ink} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
          opacity="0.75" points={ink.map((q) => `${toPx(q[0])},${toPy(q[1])}`).join(" ")} />
      )}
      {marks && marks.map((m, i) => {
        const cx = toPx(m.x), cy = toPy(m.y);
        const col = m.kind === "x" ? C.red : m.kind === "v" ? C.green : C.blue;
        return (
          <g key={`mk${i}`} stroke={col} strokeWidth="1.8" fill="none" strokeLinecap="round">
            {m.kind === "o" && <circle cx={cx} cy={cy} r="6" />}
            {m.kind === "x" && <><line x1={cx - 5} y1={cy - 5} x2={cx + 5} y2={cy + 5} />
              <line x1={cx + 5} y1={cy - 5} x2={cx - 5} y2={cy + 5} /></>}
            {m.kind === "v" && <path d={`M${cx - 5} ${cy} L${cx - 1} ${cy + 4} L${cx + 6} ${cy - 5}`} />}
          </g>
        );
      })}
      {spots.map((s, i) => {
        const isFrontSetter = s.e && s.e.role === "舉球" && FRONT.includes(s.pos);
        const label = labels
          ? (s.label || s.key)
          : byRole ? (s.lib ? "L" : s.tag || ROLE_ABBR[s.e.role] || "？")
            // 名字模式：沒指定球員的格子退而顯示位置簡寫（圈圈裝不下長字）
            : s.lib ? (s.libName || "L") : s.e.name || s.tag || ROLE_ABBR[s.e.role] || "？";
        const ghost = !labels && !byRole && !!(s.e && s.e.placeholder); // 還沒指定的人：淡色
        const dimmed = dimSlots && s.slot && dimSlots.includes(s.slot);
        return (
          <g key={s.key || (s.e && s.e.id) || i}
            opacity={dimmed ? 0.3 : 1}
            onPointerDown={onDown ? (ev) => onDown(ev, s.key != null ? s.key : s.pos) : undefined}
            style={{ cursor: onDown ? "grab" : "default" }}>
            <circle cx={toPx(s.xy[0])} cy={toPy(s.xy[1])} r={labels ? r + 1 : r}
              fill={s.lib ? C.ink : labels ? C.panel : rowColor && BACK.includes(s.pos) ? C.back : C.court}
              stroke={isFrontSetter ? C.red : labels ? C.ink : "none"} strokeWidth="1.4" />
            <text x={toPx(s.xy[0])} y={toPy(s.xy[1]) + 3.4} textAnchor="middle"
              fontSize={labels ? (String(label).length > 1 ? 6.5 : 8) : String(label).length > 1 ? 8 : 10}
              fontFamily={s.lib ? MONO : FONT}
              fontWeight={s.lib ? 800 : 600} fill={s.lib ? C.paper : ghost ? C.muted : C.ink}>
              {label}
            </text>
          </g>
        );
      })}
    </svg>
  );
}

/* ---- 球場式名單編輯器 ---- */
const ZONES = [
  { p: 4, x: 21, y: 22 }, { p: 3, x: 50, y: 22 }, { p: 2, x: 79, y: 22 },
  { p: 5, x: 21, y: 62 }, { p: 6, x: 50, y: 62 }, { p: 1, x: 79, y: 62 },
];

function CourtEditor({ zoneEntry, selZone, onTap, onSwap, zoneRole }) {
  const wrapRef = useRef(null);
  const dragRef = useRef(null);
  const [dragFrom, setDragFrom] = useState(null);
  const [dropOn, setDropOn] = useState(null);

  // 指標落在哪一個號位上（同一套 ZONES 座標，取最近且在半徑內的）
  const zoneAt = (cx, cy) => {
    const r = wrapRef.current && wrapRef.current.getBoundingClientRect();
    if (!r) return null;
    const px = ((cx - r.left) / r.width) * 100;
    const py = ((cy - r.top) / r.height) * 96;
    let best = null, bestD = Infinity;
    ZONES.forEach((z) => {
      const d = (px - z.x) ** 2 + (py - z.y) ** 2;
      if (d < bestD) { bestD = d; best = z.p; }
    });
    return bestD <= 13 * 13 ? best : null;
  };
  const downZone = (ev, p) => {
    ev.stopPropagation();
    dragRef.current = { zone: p, x0: ev.clientX, y0: ev.clientY, moved: false };
    if (ev.currentTarget.setPointerCapture) ev.currentTarget.setPointerCapture(ev.pointerId);
  };
  const moveZone = (ev) => {
    const d = dragRef.current;
    if (!d) return;
    if (!d.moved && Math.hypot(ev.clientX - d.x0, ev.clientY - d.y0) < 8) return; // 手抖不算拖曳
    if (!d.moved) { d.moved = true; setDragFrom(d.zone); }
    setDropOn(zoneAt(ev.clientX, ev.clientY));
  };
  const upZone = (ev) => {
    const d = dragRef.current;
    dragRef.current = null;
    setDragFrom(null);
    setDropOn(null);
    if (!d) return;
    if (!d.moved) { onTap(selZone === d.zone ? null : d.zone); return; } // 純點擊
    const t = zoneAt(ev.clientX, ev.clientY);
    if (t && t !== d.zone) onSwap(d.zone, t);
  };

  const arrow = (x1, y1, x2, y2) => {
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const ax = x2 - 2.6 * Math.cos(ang), ay = y2 - 2.6 * Math.sin(ang);
    const l = (a) => [x2 - 3.4 * Math.cos(ang - a), y2 - 3.4 * Math.sin(ang - a)];
    const [p1x, p1y] = l(0.45), [p2x, p2y] = l(-0.45);
    return (
      <g stroke={C.muted} strokeWidth="0.9" fill={C.muted} opacity="0.85">
        <line x1={x1} y1={y1} x2={ax} y2={ay} />
        <polygon points={`${x2},${y2} ${p1x},${p1y} ${p2x},${p2y}`} stroke="none" />
      </g>
    );
  };
  return (
    <div ref={wrapRef} style={{ position: "relative", width: "100%", maxWidth: 340, margin: "10px auto 0", aspectRatio: "100/96" }}>
      <svg viewBox="0 0 100 96" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
        <rect x="5" y="8" width="90" height="72" rx="2.5" fill={C.court} opacity="0.55" />
        <line x1="2" y1="8" x2="98" y2="8" stroke={C.ink} strokeWidth="1.6" />
        <text x="3" y="5.6" fontSize="4" fontFamily={FONT} fill={C.muted}>網</text>
        <line x1="5" y1="34" x2="95" y2="34" stroke={C.line} strokeWidth="0.8" />
        <rect x="5" y="8" width="90" height="72" rx="2.5" fill="none" stroke={C.line} strokeWidth="1" />
        <line x1="5" y1="80" x2="5" y2="94" stroke={C.muted} strokeWidth="0.7" strokeDasharray="2 2" />
        <line x1="95" y1="80" x2="95" y2="94" stroke={C.muted} strokeWidth="0.7" strokeDasharray="2 2" />
        {arrow(30, 22, 41, 22)}
        {arrow(59, 22, 70, 22)}
        {arrow(79, 31, 79, 53)}
        {arrow(70, 62, 59, 62)}
        {arrow(41, 62, 30, 62)}
        {arrow(21, 53, 21, 31)}
        <text x="50" y="44" fontSize="4.2" fontFamily={FONT} fill={C.muted} textAnchor="middle">
          （順時針輪轉）
        </text>
        <path d="M 84 70 Q 90 78 88 90" fill="none" stroke={C.warn} strokeWidth="0.9" strokeDasharray="2.2 2" />
        <polygon points="88,93 86.6,89.6 89.7,89.9" fill={C.warn} />
        <text x="80" y="93.5" fontSize="4.2" fontFamily={FONT} fill={C.warn} textAnchor="end">發球</text>
      </svg>
      {ZONES.map((z) => {
        const e = zoneEntry(z.p);
        const selected = selZone === z.p;
        const isFrontSetter = e && e.role === "舉球" && [2, 3, 4].includes(z.p);
        return (
          <button key={z.p}
            onPointerDown={(ev) => downZone(ev, z.p)}
            onPointerMove={moveZone}
            onPointerUp={upZone}
            onPointerCancel={upZone}
            onClick={(ev) => ev.stopPropagation()}
            style={{
              position: "absolute", left: `${z.x}%`, top: `${(z.y / 96) * 100}%`,
              transform: `translate(-50%,-50%) scale(${dropOn === z.p && dragFrom !== z.p ? 1.12 : 1})`,
              width: "21.5%", aspectRatio: "1", touchAction: "none",
              borderRadius: "50%", cursor: dragFrom ? "grabbing" : "grab",
              opacity: dragFrom === z.p ? 0.45 : 1,
              background: selected ? C.ink : C.panel,
              color: selected ? C.paper : C.ink,
              border: `2px solid ${dropOn === z.p && dragFrom !== z.p ? C.blue : isFrontSetter ? C.red : selected ? C.ink : C.edge}`,
              boxShadow: "0 1px 3px rgba(34,29,23,0.18)",
              display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
              padding: 0, fontFamily: FONT, lineHeight: 1.15,
              transition: "transform 90ms, opacity 90ms",
            }}>
            <span style={{
              position: "absolute", top: "-6%", left: "-6%", width: 18, height: 18, borderRadius: "50%",
              background: C.ink, color: C.paper, fontSize: 10.5, fontFamily: MONO, fontWeight: 700,
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>{z.p}</span>
            {e && e.libero && (
              <span style={{
                position: "absolute", top: "-6%", right: "-6%", width: 18, height: 18, borderRadius: "50%",
                background: C.ink, color: C.paper, fontSize: 10.5, fontFamily: MONO, fontWeight: 800,
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>L</span>
            )}
            <span style={{ fontSize: 16, fontWeight: 800, opacity: e ? 1 : 0.35 }}>
              {e ? e.name || "？" : "＋"}
            </span>
            <span style={{ fontSize: 9.5, opacity: e ? 0.72 : 0.5 }}>
              {e ? e.role || "未定" : zoneRole(z.p) || ""}
            </span>
          </button>
        );
      })}
    </div>
  );
}

export const EMPTY_COURT = [null, null, null, null, null, null];
// 一鍵套用的位置順序，依號位 1→6（對角自動成立：1↔4、2↔5、3↔6）
// 某套接發（舉球站 sp 號位）在該模式下，每個號位是誰的位置
export const recvZoneLabels = (mode, sp) => {
  const seq = PRESETS[mode];
  if (!seq) return null;
  for (let r = 0; r < 6; r++) {
    if (seq[(sp - 1 + r) % 6] !== "舉球") continue;
    const out = {};
    // 簡寫看的是「這一輪實際打什麼」：砲中背(雙)的舉球輪到前排時顯示「背」
    for (let p = 1; p <= 6; p++) {
      out[p] = ROLE_ABBR[effRole({ role: seq[(p - 1 + r) % 6] }, p, mode)] || String(p);
    }
    return out;
  }
  return null;
};

export const PRESETS = {
  "砲中(雙)": ["舉球", "大砲", "攔中", "舉球", "大砲", "攔中"],
  "砲背(雙)": ["舉球", "副攻", "大砲", "舉球", "副攻", "大砲"],
  // 砲中背(雙)：兩位舉球輪到前排時當副攻打（見 effRole），所以舉球永遠只在後排
  [MODE_B2]: ["舉球", "大砲", "攔中", "舉球", "大砲", "攔中"],
  // 單舉：全隊只有一位舉球，有三輪舉球會在後排
  單舉: ["舉球", "大砲", "攔中", "副攻", "大砲", "攔中"],
};
// 三套防守定點的名稱（前排三點的排法）
export const DEF_VAR_NAME = { M: "砲中", A: "砲背", B: "砲中背" };
// 每個模式的接發要編哪些號位（舉球會站到的位置）；防守看 MODE_VARIANTS
export const MODE_RECV_POS = {
  "砲中(雙)": [2, 3, 4],
  "砲背(雙)": [2, 3, 4],
  [MODE_B2]: [1, 5, 6],          // 舉球永遠在後排
  單舉: [1, 2, 3, 4, 5, 6],      // 六輪各站一個號位
};
// 定點頁那一排按鈕的 key（切模式時用來判斷目前這一套還在不在）
export const anchorSetKeys = (mode, rm) => [
  ...(MODE_RECV_POS[mode] || [2, 3, 4]).map((q) => `recv.${rm}.P${q}`),
  ...(MODE_VARIANTS[mode] || ["M"]).flatMap((v) => ["L", "C", "R"].map((d) => `def.${mode}.${v}.${d}`)),
];
const uid = (p) => p + Math.random().toString(36).slice(2, 8);
const newTeam = (name) => ({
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

export default function RotationBoard() {
  const [teams, setTeams] = useState(DEFAULT_TEAMS);
  const [activeId, setActiveId] = useState(null);
  const [newName, setNewName] = useState("");
  const [renaming, setRenaming] = useState(null);
  const [renameSet, setRenameSet] = useState(null);
  const [bulk, setBulk] = useState("");

  const [tab, setTab] = useState("setup");
  const [selZone, setSelZone] = useState(null);
  const [rosterOpen, setRosterOpen] = useState(true);
  const [saveState, setSaveState] = useState("");
  const [zoom, setZoom] = useState(null);
  const [pngUrl, setPngUrl] = useState(null);
  const [pngBusy, setPngBusy] = useState(false);
  const [showRole, setShowRole] = useState(false);
  const [match, setMatch] = useState(null);
  const [sets, setSets] = useState([]);
  const [mView, setMView] = useState("live");
  // 戰報範圍：空陣列＝全部已存場次；-1 代表記錄中的這一局；其餘是 sets 的索引
  const [picked, setPicked] = useState([]);
  const togglePick = (v) => setPicked((P) => (P.includes(v) ? P.filter((x) => x !== v) : [...P, v]));
  const [dropSrc, setDropSrc] = useState("def");
  const [matchName, setMatchName] = useState("");
  const [openCause, setOpenCause] = useState(null);
  const [openRally, setOpenRally] = useState(null);
  const [openBlame, setOpenBlame] = useState(null);
  const [openAtk, setOpenAtk] = useState(false);
  const [openAtkWho, setOpenAtkWho] = useState(null);
  const [swapSel, setSwapSel] = useState(null);
  const [blockBy, setBlockBy] = useState(null);
  const [bFlash, setBFlash] = useState(null);
  const [hist, setHist] = useState([]);
  const [ink, setInk] = useState(null);         // { dir, pts } 目前這一筆
  const [pending, setPending] = useState(null); // 已辨識、正在顯示確認的記號
  const [note, setNote] = useState("");

  const [editKey, setEditKey] = useState("recv.R5.P2");
  const [anchorMode, setAnchorMode] = useState(null); // 定點頁在編哪一組定點（不影響 team.mode）
  const [drag, setDrag] = useState(null);
  const [zDrag, setZDrag] = useState(null);
  const zRef = useRef(null);
  const svgRef = useRef(null);

  // 目前團隊的名單／場上陣容；setRoster / setCourt 只改到這一隊
  const team = teams.find((t) => t.id === activeId) || null;
  const roster = team ? team.roster : [];
  const court = team ? team.court : EMPTY_COURT;
  const patchTeam = (fn) => setTeams((T) => T.map((t) => (t.id === activeId ? fn(t) : t)));
  const pri = (team && team.pri) || {};
  // 隊伍模式：引擎要靠它判斷砲中背(雙)的舉球這一輪算副攻還是舉球
  const teamMode = (team && team.mode) || null;
  // 位置對號位的偏移量：只有沒指定球員的格子會用到（見 fillSlots）
  const slotRot = (team && team.slotRot) || 0;
  const backMode = (team && team.backMode) || "def";
  const setBackMode = (m) => patchTeam((t) => ({ ...t, backMode: m }));
  // 定點與接發人數每隊一份；結構不完整（例如還沒升級的存檔）就用預設補齊，畫面不會壞
  const anchors = anchorsOf(team);
  // 個別微調：{ "輪次:情境:號位": [x,y] }，只蓋掉那一格
  const tweaks = (team && team.tweaks) || {};
  // 自由球員本人（全隊一位）；沒指定時圖上仍顯示 L，記號記成「自由球員」
  const liberoId = (team && team.liberoId) || null;
  const liberoEntry = liberoId ? roster.find((e) => e.id === liberoId) : null;
  const liberoName = liberoEntry ? liberoEntry.name || "？" : null;
  const setLiberoId = (id) => patchTeam((t) => ({ ...t, liberoId: id || null }));
  const tweakKey = (r, scene, pos) => `${r}:${scene}:${pos}`;
  const form = (lu, r, scene, weServe, ovBack) => {
    const f = formation(lu, r, scene, anchors, recvMode, pri, backMode, weServe, ovBack, teamMode);
    if (!f.ok) return f;
    const tags = roleTagsAt(lu, r, teamMode);
    return {
      ...f,
      spots: f.spots.map((s) => {
        const t = tweaks[tweakKey(r, scene, s.pos)];
        const s2 = t ? { ...s, xy: t } : s;
        const s3 = s2.e ? { ...s2, tag: tags[s2.e.id] || "？" } : s2;
        return s3.lib ? { ...s3, libName: liberoName, libId: liberoId } : s3;
      }),
    };
  };
  const setTweak = (r, scene, pos, xy) =>
    patchTeam((t) => ({ ...t, tweaks: { ...(t.tweaks || {}), [tweakKey(r, scene, pos)]: xy } }));
  const clearTweaks = (r, scene) =>
    patchTeam((t) => {
      const next = { ...(t.tweaks || {}) };
      [1, 2, 3, 4, 5, 6].forEach((q) => delete next[tweakKey(r, scene, q)]);
      return { ...t, tweaks: next };
    });
  const hasTweak = (r, scene) => [1, 2, 3, 4, 5, 6].some((q) => tweaks[tweakKey(r, scene, q)]);
  const recvMode = (team && team.recvMode) || "R5";
  const setAnchors = (u) =>
    patchTeam((t) => {
      const cur = anchorsOf(t);
      return { ...t, anchors: typeof u === "function" ? u(cur) : u };
    });
  const setRecvMode = (m) => patchTeam((t) => ({ ...t, recvMode: m }));
  // 把另一隊的定點整包複製過來
  const copyAnchorsFrom = (srcId) => {
    const src = teams.find((t) => t.id === srcId);
    if (!src) return;
    const a = anchorsOf(src);
    patchTeam((t) => ({ ...t, anchors: JSON.parse(JSON.stringify(a)), recvMode: src.recvMode || "R5" }));
  };
  const setPri = (r, slot, id) =>
    patchTeam((t) => {
      const next = { ...(t.pri || {}) };
      const key = `${r}:${slot}`;
      if (next[key] === id) delete next[key]; else next[key] = id;
      return { ...t, pri: next };
    });
  const setRoster = (u) => patchTeam((t) => ({ ...t, roster: typeof u === "function" ? u(t.roster) : u }));
  const setCourt = (u) => patchTeam((t) => ({ ...t, court: typeof u === "function" ? u(t.court) : u }));

  const addTeam = () => {
    const n = newName.trim();
    if (!n) return;
    const t = newTeam(n);
    setTeams((T) => [...T, t]);
    setActiveId(t.id);
    setNewName("");
    setTab("setup");
  };
  const renameTeam = (id, name) => setTeams((T) => T.map((t) => (t.id === id ? { ...t, name } : t)));
  const removeTeam = (id) => {
    setTeams((T) => T.filter((t) => t.id !== id));
    if (activeId === id) setActiveId(null);
  };
  const readyRef = useRef(false); // 初始載入完成前不啟動自動儲存，避免用預設值蓋掉存檔

  /* ---- 儲存／載入（跨工作階段保存） ---- */
  useEffect(() => {
    (async () => {
      try {
        const res = await store.get(STORAGE_KEY);
        if (res && res.value) {
          const d = upgradeSave(res.value);
          if (!d) { readyRef.current = false; return; } // 存檔比程式新，保持原狀不覆寫
          if (Array.isArray(d.teams)) setTeams(d.teams);
          if (d.activeId) setActiveId(d.activeId);
          if (d.match) setMatch(d.match);
          if (Array.isArray(d.sets)) setSets(d.sets);
        }
      } catch { /* 尚未儲存過，用預設值 */ }
      readyRef.current = true;
    })();
  }, []);
  // 自動儲存：任何變動後約 1 秒寫入（拖完點不必再按儲存）
  useEffect(() => {
    if (!readyRef.current) return;
    const t = setTimeout(() => {
      try {
        store.set(STORAGE_KEY, JSON.stringify({ v: STORAGE_V, teams, activeId, match, sets })).catch(() => {});
      } catch { /* 儲存失敗不影響操作 */ }
    }, 900);
    return () => clearTimeout(t);
  }, [teams, activeId, match, sets]);
  const save = async () => {
    setSaveState("saving");
    try {
      const r = await store.set(STORAGE_KEY, JSON.stringify({ v: STORAGE_V, teams, activeId, match, sets }));
      setSaveState(r ? "saved" : "error");
    } catch { setSaveState("error"); }
    setTimeout(() => setSaveState(""), 1800);
  };
  const clearSaved = async () => {
    try { await store.remove(STORAGE_KEY); } catch { /* 沒有存檔 */ }
    setTeams(DEFAULT_TEAMS); setActiveId(null);
  };

  const byId = useMemo(() => Object.fromEntries(roster.map((e) => [e.id, e])), [roster]);
  // 場上六格：沒指定球員的格子由模式補上佔位球員（見 fillSlots）
  const lineup = useMemo(() => fillSlots(court.map((id) => byId[id]), teamMode, slotRot), [court, byId, teamMode, slotRot]);
  const mySetCount = useMemo(() => sets.filter((x) => x.teamId === activeId).length, [sets, activeId]);
  // 全圖左欄／輸出 PNG 的位置簡寫：那一輪算一次
  const tagOf = (lu, r, e) => (e ? roleTagsAt(lu, r, teamMode)[e.id] || "？" : "？");
  // 六個號位都取得到位置（有球員或模式排得出來）就算可以輪轉
  const lineupReady = lineup.length === 6 && lineup.every(Boolean);
  const zoneEntry = (p) => byId[court[p - 1]];
  const zoneOf = (id) => court.indexOf(id) + 1; // 0 = 板凳

  const issues = useMemo(() => {
    const out = [];
    for (let r = 0; r < 6; r++) {
      const fm = form(lineup, r, "recv");
      if (!fm.ok) continue;
      const bad = checkLegal(fm.spots);
      if (bad.length) out.push(`第 ${r + 1} 輪接發：${bad[0]}`);
    }
    return out;
  }, [lineup, anchors, recvMode, teamMode]);

  const clashes = backConflicts(lineup, backMode, teamMode); // 六輪 × 三人，直接算就好

  /* ---- 比賽追蹤 ---- */
  const mLineup = useMemo(
    () => (match ? match.court.map((id) => byId[id]) : []),
    [match, byId]
  );
  const mReady = mLineup.length === 6 && mLineup.every(Boolean);
  const mForm = (scene) => (mReady ? form(mLineup, match.rot, scene, match.serving, match.ovBack) : { ok: false, reason: "名單有異動" });
  const server = mReady ? occupancy(mLineup, match.rot)[1] : null;

  const startMatch = (weServe) => {
    setHist([]);
    setMatch({
      name: matchName.trim() || new Date().toLocaleDateString("zh-TW"),
      startedAt: Date.now(),
      court: [...court], us: 0, them: 0, rot: 0, serving: weServe, serveCount: 0,
      serverId: null, page: weServe ? "serve" : "recv", marks: [], rallies: [], winner: null,
    });
  };
  const act = (a) => {
    setHist((H) => [...H.slice(-40), { m: match, label: labelOf(a) }]);
    const stamped = { ...a, at: Date.now() };
    setMatch((m) => applyAction(m, stamped));
    setInk(null);
  };
  const undoAll = () => { setInk(null); setPending(null); setNote(""); setBFlash(null); };
  // 結束時把這一局收進清單，統計才看得到歷史
  const finishMatch = () => {
    undoAll();
    if (match && match.rallies.length) {
      setSets((S) => [...S.slice(-29), {
        at: Date.now(), teamId: activeId, teamName: team ? team.name : "",
        name: match.name || "", us: match.us, them: match.them, rallies: match.rallies,
        startedAt: match.startedAt || null, endedAt: Date.now(),
        names: Object.fromEntries(roster.map((e) => [e.id, e.name || "？"])),
      }]);
    }
    setMatch(null);
    setHist([]);
  };
  const undo = () => {
    if (!hist.length) return;
    const last = hist[hist.length - 1];
    setMatch(last.m);
    setHist((H) => H.slice(0, -1));
  };
  const clearInk = () => setInk(null);
  const ralliesDone = match ? match.rallies.length : 0;
  useEffect(() => { setBlockBy(null); }, [ralliesDone]); // 換下一球就重選攔網球員
  // 攔網按鈕：先把「按到什麼」顯示出來，過一下才真的送出
  useEffect(() => {
    if (!bFlash) return;
    const t = setTimeout(() => { act(bFlash.a); setBFlash(null); }, 420);
    return () => clearTimeout(t);
  }, [bFlash]);
  // 送出前先讓記號停留一下，使用者才看得到自己畫的被認成什麼
  useEffect(() => {
    if (!pending) return;
    const t = setTimeout(() => {
      // 攔網手勢會自己帶動作（touch／得分），其餘就是把記號送出去
      act(pending.act || { page: pending.page, mark: pending.mark });
      setPending(null);
    }, 420);
    return () => clearTimeout(t);
  }, [pending]);
  useEffect(() => {
    if (!note) return;
    const t = setTimeout(() => setNote(""), 1400);
    return () => clearTimeout(t);
  }, [note]);
  // 落點換算成「座標＋最近的球員」
  const markAt = (spots, x, y, kind, dir) => {
    let best = null, bd = Infinity;
    spots.forEach((s) => {
      const d = Math.hypot(s.xy[0] - x, s.xy[1] - y);
      if (d < bd) { bd = d; best = s; }
    });
    // 該格是自由球員替上場的話，記在自由身上，不能算給被替下的人
    const pid = best ? (best.lib ? (best.libId || "__libero") : best.e.id) : null;
    return { kind, x, y, dir: dir || null, src: match ? match.page : null, playerId: pid, dist: +bd.toFixed(3) };
  };

  const setMember = (id, patch) =>
    setRoster((R) => R.map((e) => (e.id === id ? { ...e, ...patch } : e)));
  const addMember = () => {
    if (roster.length >= 20) return;
    setRoster((R) => [...R, { id: uid("m"), name: "", role: "" }]);
  };
  // 一次貼上多個名字（空白、逗號、頓號、換行都能分隔）
  const addBulk = () => {
    const names = bulk.split(/[\s,、，\n]+/).filter(Boolean);
    if (!names.length) return;
    setRoster((R) => [
      ...R,
      ...names.slice(0, 20 - R.length).map((n) => ({ id: uid("m"), name: n, role: "" })),
    ]);
    setBulk("");
  };
  const removeMember = (id) => {
    if (zoneOf(id)) return;
    setRoster((R) => R.filter((e) => e.id !== id));
  };
  // 拖曳交換兩個號位（含空位）
  const swapZones = (a, b) =>
    setCourtSynced((cur) => {
      const n = [...cur];
      [n[a - 1], n[b - 1]] = [n[b - 1], n[a - 1]];
      return n;
    });
  const assign = (p, id) =>
    setCourtSynced((cur) => {
      const n = [...cur];
      if (id === null) { n[p - 1] = null; return n; } // 清空此位
      const from = n.indexOf(id);
      if (from >= 0) n[from] = n[p - 1]; // 已在場上＝兩人互換
      n[p - 1] = id;
      return n;
    });
  // 套用模式：場上六格依號位填好位置，名字清空等待重填（板凳球員不動）
  // 按模式：只清空場上陣容，隊員名單原封不動；之後填進哪個號位就套用該號位的位置
  const applyPreset = (key) =>
    patchTeam((t) => ({ ...t, mode: key, court: [...EMPTY_COURT], slotRot: 0 }));
  const zoneRole = (p) => (
    (teamMode && PRESETS[teamMode]) ? slotRoleAt(PRESETS[teamMode], p - 1, slotRot) : null);
  // 改動場上陣容時，若有模式就把位置同步成該號位應有的角色
  const setCourtSynced = (fn) =>
    patchTeam((t) => {
      const nextCourt = fn(t.court);
      const seq = t.mode && PRESETS[t.mode];
      if (!seq) return { ...t, court: nextCourt };
      const roster = t.roster.map((e) => {
        const z = nextCourt.indexOf(e.id);
        // 位置要跟「這一格現在顯示的位置」一致，所以同樣要算上偏移量
        return z >= 0 ? { ...e, role: slotRoleAt(seq, z, t.slotRot) } : e;
      });
      return { ...t, court: nextCourt, roster };
    });
  /* 輪轉：場上的人往前挪一格（1→6→5→4→3→2→1），
     沒有指定球員的格子沒有東西可挪，靠 slotRot 帶著位置一起轉。
     court 本身仍然只存球員 id 或 null，不會被塞進虛擬球員。 */
  const rotateOne = () => patchTeam((t) => ({
    ...t,
    court: [...t.court.slice(1), t.court[0]],
    slotRot: ((t.slotRot || 0) + 1) % 6,
  }));
  const rotateBack = () => patchTeam((t) => ({
    ...t,
    court: [t.court[5], ...t.court.slice(0, 5)],
    slotRot: ((t.slotRot || 0) + 5) % 6,
  }));
  // 規則寫在人身上；再點一次同一格＝取消
  const clearAllPins = () =>
    setRoster((R) => R.map((e) => (e.libero || e.back ? { ...e, libero: false, back: null } : e)));
  const switchRecvMode = (m) => {
    setRecvMode(m);
    setEditKey((k) => (k.startsWith("recv.") ? k.replace(/^recv\.(R3|R4|R5)\./, `recv.${m}.`) : k));
  };
  // 把這位球員目前的後排設定，一次套用到所有同位置的人
  const applyBackToRole = (role, k) =>
    setRoster((R) => R.map((e) => (e.role === role ? { ...e, back: k } : e)));
  /* ---- 輸出 PNG --------------------------------------------------------
     直接用 Canvas 2D 逐格重畫整張輪轉表，不經過 SVG→圖片那條路——
     那條路在轉檔時載不到網頁字型，中文會變成方框。Canvas 的 fillText
     走瀏覽器自己的字型堆疊，中文正常。
     產生後顯示在彈窗裡：桌機按下載，手機長按圖片即可存到相簿。
     -------------------------------------------------------------------- */
  const exportPng = () => {
    setPngBusy(true);
    setTimeout(() => {
      try {
        const S = 2.6; // 解析度倍率
        const PAD = 18, LABEL_W = 92, CW = 100, CH = 148, GAP = 26, ROWGAP = 10, HEAD = 52;
        const W = PAD * 2 + LABEL_W + CW * SCENES.length + GAP;
        const H = PAD * 2 + HEAD + (CH + ROWGAP) * 6;
        const cv = document.createElement("canvas");
        cv.width = Math.round(W * S);
        cv.height = Math.round(H * S);
        const ctx = cv.getContext("2d");
        ctx.scale(S, S);
        ctx.fillStyle = C.paper;
        ctx.fillRect(0, 0, W, H);
        ctx.textBaseline = "alphabetic";

        const rr = (x, y, w, h, r) => {
          ctx.beginPath();
          if (ctx.roundRect) ctx.roundRect(x, y, w, h, r);
          else ctx.rect(x, y, w, h);
        };
        const txt = (str, x, y, o = {}) => {
          const { size = 10, weight = 600, color = C.ink, align = "center" } = o;
          ctx.font = `${weight} ${size}px ${FONT}`;
          ctx.fillStyle = color;
          ctx.textAlign = align;
          ctx.fillText(str, x, y);
        };
        const hline = (x1, y, x2, color, w, alpha = 1) => {
          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.strokeStyle = color;
          ctx.lineWidth = w;
          ctx.beginPath();
          ctx.moveTo(x1, y);
          ctx.lineTo(x2, y);
          ctx.stroke();
          ctx.restore();
        };

        const drawCourt = (ox, oy, spots, ball, flag, rowColor) => {
          ctx.fillStyle = C.court;
          rr(ox, oy, CW, 130, 4);
          ctx.fill();
          ctx.save();
          ctx.globalAlpha = 0.45;
          ctx.fillStyle = C.courtDeep;
          ctx.fillRect(ox, oy, CW, 30);
          ctx.restore();
          hline(ox, oy + 30, ox + CW, C.line, 1.6);
          hline(ox, oy + 63, ox + CW, C.line, 0.9, 0.8);
          ctx.save();
          ctx.globalAlpha = flag ? 1 : 0.7;
          ctx.strokeStyle = flag ? C.warn : C.line;
          ctx.lineWidth = flag ? 2.2 : 0.9;
          rr(ox + 1, oy + 1, CW - 2, 128, 3);
          ctx.stroke();
          ctx.restore();
          if (ball) {
            ctx.fillStyle = C.blue;
            ctx.beginPath();
            ctx.arc(ox + BALL_X[ball] * 100, oy + 14, 4.5, 0, Math.PI * 2);
            ctx.fill();
          }
          spots.forEach((sp) => {
            const cx = ox + sp.xy[0] * 100;
            const cy = oy + 30 + sp.xy[1] * 100;
            const frontSetter = sp.e.role === "舉球" && FRONT.includes(sp.pos);
            ctx.beginPath();
            ctx.arc(cx, cy, 9, 0, Math.PI * 2);
            ctx.fillStyle = sp.lib ? C.ink : rowColor && BACK.includes(sp.pos) ? C.back : C.court;
            ctx.fill();
            if (frontSetter) {
              ctx.strokeStyle = C.red;
              ctx.lineWidth = 1.4;
              ctx.stroke();
            }
            const ghost = !showRole && !!(sp.e && sp.e.placeholder);
            const lab = showRole
              ? (sp.lib ? "L" : sp.tag || ROLE_ABBR[sp.e.role] || "？")
              : sp.lib ? (sp.libName || "L") : sp.e.name || sp.tag || ROLE_ABBR[sp.e.role] || "？";
            txt(lab, cx, cy + 3.4, {
              size: String(lab).length > 1 ? 8 : 10,
              weight: sp.lib ? 800 : 600, color: sp.lib ? C.paper : ghost ? C.muted : C.ink,
            });
          });
        };

        const colX = (i) => PAD + LABEL_W + CW * i + (i >= 2 ? GAP : 0);

        txt("排球輪轉表", PAD, PAD + 15, { size: 15, weight: 800, align: "left" });
        const gy = PAD + HEAD - 20;
        txt("發球權", colX(0) + CW, gy, { size: 9.5, color: C.muted });
        txt("對方進攻", colX(2) + CW * 1.5, gy, { size: 9.5, color: C.muted });
        hline(colX(0), gy + 4, colX(0) + CW * 2, C.edge, 1);
        hline(colX(2), gy + 4, colX(2) + CW * 3, C.edge, 1);
        SCENES.forEach((sc, i) => {
          const lb = sc.id === "recv" ? `接發（${RECV_N[recvMode] || "5"}人）` : sc.label;
          txt(lb, colX(i) + CW / 2, PAD + HEAD - 4, { size: 10.5, weight: 700, color: C.muted });
        });

        for (let r = 0; r < 6; r++) {
          const oy = PAD + HEAD + (CH + ROWGAP) * r;
          txt(`R${r + 1}`, PAD, oy + 12, { size: 11, weight: 700, color: C.muted, align: "left" });
          const occ = occupancy(lineup, r);
          [...FRONT, ...BACK].forEach((pz, n) => {
            const e = occ[pz];
            const lb = e ? (showRole || !e.name ? tagOf(lineup, r, e) : e.name) : "？";
            txt(lb, PAD + 14 + (n % 3) * 26, oy + 32 + Math.floor(n / 3) * 20,
              { size: String(lb).length > 1 ? 12 : 14, weight: 800, color: e && e.placeholder && !showRole ? C.muted : C.ink });
          });
          SCENES.forEach((sc, i) => {
            const fm = form(lineup, r, sc.id);
            const ox = colX(i);
            if (!fm.ok) {
              ctx.save();
              ctx.strokeStyle = C.warn;
              ctx.setLineDash([3, 3]);
              ctx.lineWidth = 1.5;
              rr(ox + 2, oy, CW - 4, 130, 6);
              ctx.stroke();
              ctx.restore();
              txt("無法解析", ox + CW / 2, oy + 62, { size: 10, color: C.warn });
              txt(fm.reason, ox + CW / 2, oy + 76, { size: 10, color: C.warn });
              return;
            }
            drawCourt(ox, oy, fm.spots, sc.ball && DEF_MAP[sc.id], false, sc.id !== "serve");
          });
        }

        setPngUrl(cv.toDataURL("image/png"));
      } catch {
        setPngUrl("error");
      }
      setPngBusy(false);
    }, 30);
  };
  // 場上同位置（恰好兩人）的配對，供一鍵互換
  // 場上同位置（恰好兩格）的配對，供一鍵互換。沒指定球員的格子也算，
  // 但兩格都沒人時互換看不出差別，所以至少要有一個真人才列出來
  const sameRolePairs = useMemo(() => {
    const byRole = {};
    lineup.forEach((e, i) => {
      if (!e || !e.role) return;
      (byRole[e.role] = byRole[e.role] || []).push(i);
    });
    return ROLE_LIST
      .filter((r) => (byRole[r] || []).length === 2 && byRole[r].some((i) => lineup[i] && !lineup[i].placeholder))
      .map((r) => ({ role: r, idx: byRole[r] }));
  }, [lineup]);
  const swapSame = (idx) =>
    setCourt((cur) => {
      const n = [...cur];
      [n[idx[0]], n[idx[1]]] = [n[idx[1]], n[idx[0]]];
      return n;
    });

  // 單舉有三輪舉球在後排，六個號位都要能編；其餘模式舉球一定在前排，只有 P2/P3/P4
  /* 定點頁的模式：只決定「要編哪一組定點」，不會動到 team.mode／court／roster。
     預設跟著隊伍模式；隊伍還沒選模式就用第一個 */
  const aMode = (anchorMode && PRESETS[anchorMode]) ? anchorMode
    : (teamMode && PRESETS[teamMode]) ? teamMode : MODE_KEYS[0];
  const switchAnchorMode = (m) => {
    setAnchorMode(m);
    const keys = anchorSetKeys(m, recvMode);
    setEditKey((k) => (keys.includes(k) ? k : keys[0])); // 這一套在新模式沒有就跳回第一套
  };
  const RECV_POS = MODE_RECV_POS[aMode] || [2, 3, 4];
  const DEF_LABEL = [["L", "副攻攻擊"], ["C", "中間攻擊"], ["R", "大砲攻擊"]];
  const EDIT_SETS = [
    ...RECV_POS.map((q) => ({
      key: `recv.${recvMode}.P${q}`,
      label: `舉球在${q}號位`,
      get: (A) => (A.recv[recvMode] || A.recv.R5)["P" + q],
      ball: null,
      grp: "接發",
    })),
    // 防守的 key 帶模式（def.<模式>.<套別>.<方向>），拖動時才會寫到該模式自己那一份
    ...(MODE_VARIANTS[aMode] || ["M"]).flatMap((v, i, vs) =>
      DEF_LABEL.map(([d, lb]) => ({
        key: `def.${aMode}.${v}.${d}`,
        label: lb,
        get: (A) => defAnchors(A, aMode, v)[d],
        ball: d,
        // 只有一套就叫「防守」，兩套以上才標是哪一套（單舉）
        grp: vs.length > 1 ? `防守(${DEF_VAR_NAME[v]})` : "防守",
      }))),
  ];
  // 依 grp 分排（接發一排、每套防守各一排），排的數量會隨模式改變
  const EDIT_ROWS = EDIT_SETS.reduce((rows, st) => {
    const row = rows.find(([g]) => g === st.grp);
    if (row) row[1].push(st); else rows.push([st.grp, [st]]);
    return rows;
  }, []);
  const cur = EDIT_SETS.find((s) => s.key === editKey) || EDIT_SETS[0];
  const curKey = cur.key; // editKey 可能過期，實際生效的是這個
  const curSet = cur.get(anchors) || {};
  // 前排三點的名稱隨防守套數而不同：
  // 砲中 砲／中／舉・砲背 砲／舉／背・砲中背 砲／中／背
  const defVar = curKey.startsWith("def.") ? curKey.split(".")[2] : null; // def.<模式>.<套別>.<方向>
  const ANCHOR_LABEL = {
    FL: "砲", FC: defVar === "A" ? "舉" : "中", FR: defVar === "M" ? "舉" : "背",
    BL: "後排", BC: "後排", BR: "後排",
  };
  const isRecv = curKey.startsWith("recv");
  const VALID_KEYS = isRecv
    ? ["1", "2", "3", "4", "5", "6"]
    : ["FL", "FC", "FR", "BL", "BC", "BR"];
  // 接發的點顯示位置（舉／砲／中／背）而不是號位數字，依定點頁選到的模式算
  const recvLab = isRecv ? recvZoneLabels(aMode, Number(curKey.slice(-1))) : null;
  const editSpots = VALID_KEYS.filter((k) => curSet[k]).map((k) => ({
    key: k, label: (recvLab && recvLab[k]) || ANCHOR_LABEL[k] || k, xy: curSet[k],
  }));
  const moveAnchor = (k, xy) =>
    setAnchors((A) => {
      const next = JSON.parse(JSON.stringify(A));
      let node = next;
      curKey.split(".").forEach((seg) => { node = node[seg]; });
      node[k] = xy;
      return next;
    });
  const onPointerMove = (e) => {
    if (!drag || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * VB_H;
    moveAnchor(drag, [
      Math.max(0.04, Math.min(0.96, x / 100)),
      Math.max(-0.2, Math.min(1.15, (y - 30) / 100)),
    ]);
  };

  const btn = {
    fontFamily: FONT, fontSize: 12, padding: "6px 10px", borderRadius: 8,
    border: `1px solid ${C.edge}`, background: C.panel, color: C.ink, cursor: "pointer",
  };
  const card = { background: C.panel, border: `1px solid ${C.edge}`, borderRadius: 12, padding: 12 };
  const SHEET_GAP = 26;
  const groupHead = {
    fontSize: 10, color: C.muted, textAlign: "center", letterSpacing: "0.12em",
    borderBottom: `1px solid ${C.edge}`, paddingBottom: 3,
  };

  const selEntry = selZone ? zoneEntry(selZone) : null;
  const selOpen = !!selZone;

  return (
    <div onClick={() => setSelZone(null)}
      style={{
        fontFamily: FONT, color: C.ink, minHeight: "100%", padding: 14,
        background: `radial-gradient(${C.dot} 1px, transparent 1px) 0 0/14px 14px, ${C.paper}`,
      }}>
      <style>{`
        .print-title { display: none; }
        @media print {
          .no-print { display: none !important; }
          .print-title { display: block !important; }
          .sheet-row { break-inside: avoid; }
        }
      `}</style>
      <div className="flex items-baseline justify-between mb-2 no-print">
        <div>
          <div style={{ fontSize: 19, fontWeight: 800 }}>排球輪轉板</div>
          <div style={{ fontSize: 11, color: C.muted }}>
            {team ? team.name : "尚未選擇團隊"}
          </div>
        </div>
        {team && (
          <div className="flex gap-1 flex-wrap justify-end">
            <button onClick={() => { setActiveId(null); setSelZone(null); }} style={btn}>切換團隊</button>
            {[["setup", "① 名單"], ["match", "② 比賽"], ["sheet", "③ 全圖"], ["anchor", "④ 定點"]].map(([k, l]) => (
              <button key={k} onClick={() => setTab(k)}
                style={{ ...btn, background: tab === k ? C.ink : C.panel, color: tab === k ? C.paper : C.ink }}>
                {l}
              </button>
            ))}
          </div>
        )}
      </div>

      {/* 團隊選擇：沒有選定團隊時就只有這一頁 */}
      {!team && (
        <div style={card}>
          <div style={{ fontSize: 14, fontWeight: 800, borderBottom: `2px solid ${C.ink}`, display: "inline-block", paddingBottom: 2 }}>
            選擇團隊
          </div>
          <div style={{ fontSize: 11, color: C.muted, marginTop: 6, marginBottom: 10 }}>
            每個團隊有自己的隊員名單與輪轉順序；定點與後排防守位置全部團隊共用。點兩下團隊名稱可改名。
          </div>

          {teams.length === 0 && (
            <div style={{
              fontSize: 12, color: C.muted, padding: "14px 10px", marginBottom: 10,
              border: `1px dashed ${C.edge}`, borderRadius: 8, textAlign: "center",
            }}>
              還沒有任何團隊，先在下面建立一個
            </div>
          )}

          {teams.map((t) => (
            <div key={t.id} className="flex items-center gap-2 mb-1"
              style={{ padding: "8px 10px", border: `1px solid ${C.edge}`, borderRadius: 8, background: "#fff" }}>
              <div style={{ flex: 1, minWidth: 0 }}>
                {renaming === t.id ? (
                  <input value={t.name} autoFocus
                    onChange={(ev) => renameTeam(t.id, ev.target.value)}
                    onBlur={() => setRenaming(null)}
                    onKeyDown={(ev) => (ev.key === "Enter" || ev.key === "Escape") && setRenaming(null)}
                    placeholder="團隊名稱"
                    style={{
                      width: "100%", fontFamily: FONT, fontSize: 14, fontWeight: 800, color: C.ink,
                      padding: "1px 3px", marginLeft: -4, borderRadius: 5,
                      border: `1px solid ${C.ink}`, background: "#fff",
                    }} />
                ) : (
                  <div onDoubleClick={() => setRenaming(t.id)}
                    style={{ fontSize: 14, fontWeight: 800, cursor: "text" }}>
                    {t.name || "未命名"}
                  </div>
                )}
                <div style={{ fontSize: 11, color: C.muted, marginTop: 2 }}>
                  {t.roster.length} 名隊員・場上 {t.court.filter(Boolean).length}/6
                </div>
              </div>
              <button onClick={() => { setActiveId(t.id); setTab("setup"); setSelZone(null); }}
                style={{ ...btn, background: C.ink, color: C.paper, fontWeight: 700 }}>
                進入
              </button>
              <button onClick={() => removeTeam(t.id)} style={{ ...btn, color: C.warn }}>刪</button>
            </div>
          ))}

          <div className="flex gap-1 mt-3">
            <input value={newName} onChange={(e) => setNewName(e.target.value)}
              onKeyDown={(e) => e.key === "Enter" && addTeam()}
              placeholder="團隊名稱"
              style={{
                flex: 1, fontFamily: FONT, fontSize: 13, padding: "8px 10px",
                borderRadius: 8, border: `1px solid ${C.edge}`, background: "#fff", color: C.ink,
              }} />
            <button onClick={addTeam} disabled={!newName.trim()}
              style={{ ...btn, fontWeight: 700, opacity: newName.trim() ? 1 : 0.4 }}>
              ＋ 建立團隊
            </button>
          </div>
        </div>
      )}

      {team && issues.length > 0 && (
        <div className="no-print" style={{ ...card, borderColor: C.warn, marginBottom: 8, padding: 9 }}>
          <div style={{ fontSize: 12, color: C.warn, fontWeight: 700 }}>
            位置錯誤 {issues.length} 處
          </div>
          <div style={{ fontSize: 11, color: C.muted, marginTop: 3, lineHeight: 1.8 }}>
            {issues.slice(0, 3).map((t) => <div key={t}>{t}</div>)}
            <div style={{ marginTop: 3 }}>
              判定只看<b>發球員擊球那一瞬間</b>；球一離手就可以自由跑位。
            </div>
          </div>
        </div>
      )}

      {/* ① 名單 */}
      {team && tab === "setup" && (
        <div style={card}>
          <div style={{ fontSize: 14, fontWeight: 800, borderBottom: `2px solid ${C.ink}`, display: "inline-block", paddingBottom: 2 }}>
            輪轉順序
          </div>
          <span style={{ fontSize: 11, color: C.muted, marginLeft: 8 }}>點一下編輯，拖曳可互換位置</span>

          <CourtEditor zoneEntry={zoneEntry} selZone={selZone} onTap={setSelZone} onSwap={swapZones} zoneRole={zoneRole} />

          {selOpen && (
            <div onClick={(ev) => ev.stopPropagation()}
              style={{
                marginTop: 10, padding: 10, borderRadius: 10,
                border: `1.5px solid ${C.ink}`, background: "#fff",
              }}>
              <div className="flex items-center justify-between mb-2">
                <div style={{ fontWeight: 800, fontSize: 13 }}>
                  {selZone}號位
                  <span style={{ fontSize: 11, color: C.muted, fontWeight: 400, marginLeft: 6 }}>
                    {ZONE_NAME[selZone]}・{selEntry ? selEntry.name || "？" : "空位"}
                  </span>
                </div>
                <button onClick={() => setSelZone(null)} style={{ ...btn, padding: "3px 8px" }}>收合</button>
              </div>

              <div style={{ fontSize: 11, color: C.muted, marginBottom: 4 }}>球員</div>
              <div className="flex gap-1 flex-wrap mb-2">
                {roster.length === 0 && (
                  <span style={{ fontSize: 11, color: C.muted }}>下方「隊員名單」還沒有人，先新增隊員</span>
                )}
                {roster.map((e) => {
                  const z = zoneOf(e.id);
                  const isHere = selEntry && e.id === selEntry.id;
                  return (
                    <button key={e.id} onClick={() => !isHere && assign(selZone, e.id)}
                      style={{
                        ...btn, padding: "5px 9px",
                        background: isHere ? C.ink : C.panel,
                        color: isHere ? C.paper : C.ink,
                        opacity: e.name ? 1 : 0.5,
                      }}>
                      {e.name || "？"}
                      {z > 0 && !isHere && (
                        <span style={{ fontSize: 9, fontFamily: MONO, marginLeft: 4, opacity: 0.65 }}>{z}號</span>
                      )}
                    </button>
                  );
                })}
                {selEntry && (
                  <button onClick={() => assign(selZone, null)}
                    style={{ ...btn, padding: "5px 9px", color: C.warn }}>清空此位</button>
                )}
              </div>

              {selEntry && (<>
              <div style={{ fontSize: 11, color: C.muted, marginBottom: 4 }}>位置</div>
              <div className="flex gap-1 flex-wrap mb-2">
                {ROLE_LIST.map((r) => (
                  <button key={r} onClick={() => setMember(selEntry.id, { role: r })}
                    style={{
                      ...btn, padding: "5px 9px",
                      background: selEntry.role === r ? (r === "舉球" ? C.red : C.ink) : C.panel,
                      color: selEntry.role === r ? "#fff" : C.ink,
                    }}>
                    {r}
                  </button>
                ))}
              </div>

              {backMode === "custom" && (
                <>
                  <div style={{ fontSize: 11, color: C.muted, marginBottom: 4 }}>
                    後排防守位置<span style={{ marginLeft: 4 }}>（輪到後排時固定守哪一格）</span>
                  </div>
                  <div className="flex gap-1 flex-wrap mb-1">
                    {[[null, "不指定"], ["L", "守左"], ["C", "守中"], ["R", "守右"]].map(([k, l]) => {
                      const on = (selEntry.back || null) === k;
                      return (
                        <button key={l} onClick={() => setMember(selEntry.id, { back: k })}
                          style={{
                            ...btn, padding: "6px 11px", fontWeight: on ? 700 : 400,
                            background: on ? C.blue : C.panel, color: on ? "#fff" : C.ink,
                          }}>
                          {l}
                        </button>
                      );
                    })}
                  </div>
                  <div className="flex gap-1 flex-wrap items-center mb-2">
                    {selEntry.role && (
                      <button onClick={() => applyBackToRole(selEntry.role, selEntry.back || null)}
                        style={{ ...btn, padding: "5px 9px", fontSize: 11 }}>
                        套用到所有{selEntry.role}
                      </button>
                    )}
                    {roster.some((e) => e.libero || e.back) && (
                      <button onClick={clearAllPins}
                        style={{ ...btn, padding: "5px 9px", fontSize: 11, marginLeft: "auto", color: C.warn }}>
                        全部清除
                      </button>
                    )}
                  </div>
                </>
              )}
              <div className="flex gap-1 flex-wrap items-center">
                <button onClick={() => setMember(selEntry.id, { libero: !selEntry.libero })}
                  style={{
                    ...btn, padding: "5px 9px", fontSize: 11,
                    background: selEntry.libero ? C.ink : C.panel,
                    color: selEntry.libero ? C.paper : C.ink,
                  }}>
                  替自由 L
                </button>
                <span style={{ fontSize: 10.5, color: C.muted }}>
                  該員輪到後排時由自由球員替上（輪到發球時仍由本人發球）
                </span>
              </div>
              </>)}
            </div>
          )}

          <div className="flex items-center gap-1 flex-wrap mt-3">
            <span style={{ fontSize: 11, color: C.muted }}>模式：</span>
            {Object.keys(PRESETS).map((k) => (
              <button key={k} onClick={() => applyPreset(k)}
                style={{
                  ...btn,
                  background: team.mode === k ? C.ink : C.panel,
                  color: team.mode === k ? C.paper : C.ink,
                }}>
                {k}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-1 flex-wrap mt-2">
            <span style={{ fontSize: 11, color: C.muted }}>後排防守：</span>
            {[["def", "預設"], ["none", "不指定"], ["custom", "特"]].map(([k, l]) => (
              <button key={k} onClick={() => setBackMode(k)}
                style={{
                  ...btn,
                  background: backMode === k ? C.ink : C.panel,
                  color: backMode === k ? C.paper : C.ink,
                }}>
                {l}
              </button>
            ))}
          </div>
          <div style={{ fontSize: 10.5, color: C.muted, marginTop: 4, lineHeight: 1.8 }}>
            {backMode === "def" && backRuleText(teamMode)}
            {backMode === "none" && "全部依基本輪轉順序：5號位→左、6號位→中、1號位→右"}
            {backMode === "custom" && "點場上球員逐一指定；沒指定的人依基本輪轉順序遞補"}
          </div>

          <div className="flex items-center gap-1 flex-wrap mt-2">
            <span style={{ fontSize: 11, color: C.muted }}>自由球員：</span>
            <select value={liberoId || ""} onChange={(e) => setLiberoId(e.target.value)}
              style={{
                fontFamily: FONT, fontSize: 12, padding: "5px 6px", borderRadius: 8,
                border: `1px solid ${liberoId ? C.ink : C.edge}`, background: C.panel, color: C.ink,
              }}>
              <option value="">未指定（圖上顯示 L）</option>
              {roster.map((e) => (
                <option key={e.id} value={e.id}>{e.name || "？"}</option>
              ))}
            </select>
          </div>

          {clashes.length > 0 && (
            <div style={{ borderTop: `1px solid ${C.edge}`, marginTop: 12, paddingTop: 10 }}>
              <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 2 }}>同一格有兩人想守</div>
              <div style={{ fontSize: 11, color: C.muted, marginBottom: 6 }}>
                點名字指定那一輪誰優先，另一人會依基本輪轉順序遞補
              </div>
              {clashes.map((c) => {
                const key = `${c.r}:${c.slot}`;
                const win = pri[key];
                return (
                  <div key={key} className="flex items-center gap-1 flex-wrap mb-1">
                    <span style={{ fontFamily: MONO, fontSize: 11, color: C.muted, width: 26 }}>R{c.r + 1}</span>
                    <span style={{ fontSize: 12, fontWeight: 700, width: 40 }}>{PIN_NAME[c.slot]}</span>
                    {c.players.map((e) => (
                      // 還沒指定球員的格子沒有個人設定可調，顯示位置簡寫但不能點
                      <button key={e.id} onClick={e.placeholder ? undefined : () => setPri(c.r, c.slot, e.id)}
                        disabled={!!e.placeholder}
                        style={{
                          ...btn, padding: "4px 10px", fontWeight: 700,
                          background: win === e.id ? C.blue : C.panel,
                          color: e.placeholder ? C.muted : win === e.id ? "#fff" : C.ink,
                        }}>
                        {e.name || ROLE_ABBR[e.role] || "？"}
                      </button>
                    ))}
                    {!win && <span style={{ fontSize: 10.5, color: C.muted }}>未指定＝先輪到的先取</span>}
                  </div>
                );
              })}
            </div>
          )}

          {sameRolePairs.length > 0 && (
            <div className="flex items-center gap-1 flex-wrap mt-3">
              <span style={{ fontSize: 11, color: C.muted }}>同位置互換：</span>
              {sameRolePairs.map((p) => (
                <button key={p.role} onClick={() => swapSame(p.idx)} style={btn}>
                  {p.role}
                </button>
              ))}
            </div>
          )}
          <div className="flex gap-2 mt-2 flex-wrap">
            {/* 六個號位都排得出位置（有人或有模式）就能轉，不必每一格都指定球員 */}
            <button onClick={rotateOne} disabled={!lineupReady}
              style={{ ...btn, opacity: lineupReady ? 1 : 0.4 }}>整隊輪轉一格</button>
            <button onClick={rotateBack} disabled={!lineupReady}
              style={{ ...btn, opacity: lineupReady ? 1 : 0.4 }}>逆轉一格</button>
            <button onClick={() => setTab("sheet")}
              style={{ ...btn, background: C.ink, color: C.paper, fontWeight: 700 }}>
              產生輪轉 →
            </button>
          </div>

          {/* 隊員名單（可收合、可儲存） */}
          <div style={{ borderTop: `1px solid ${C.edge}`, marginTop: 12, paddingTop: 10 }}>
            <div className="flex items-center justify-between mb-2">
              <div style={{ fontSize: 13, fontWeight: 800 }}>
                隊員名單
                <span style={{ fontSize: 11, color: C.muted, fontFamily: MONO, fontWeight: 400, marginLeft: 6 }}>
                  {roster.length}/20
                </span>
              </div>
              <div className="flex gap-1">
                <button onClick={save} style={{ ...btn, padding: "4px 9px" }}>
                  {saveState === "saving" ? "儲存中…" : saveState === "saved" ? "已儲存 ✓" : saveState === "error" ? "儲存失敗" : "儲存"}
                </button>
                <button onClick={() => setRosterOpen((o) => !o)} style={{ ...btn, padding: "4px 9px" }}>
                  {rosterOpen ? "收起 ▴" : "展開 ▾"}
                </button>
              </div>
            </div>
            {rosterOpen && (
              <>
                {roster.map((e) => {
                  const z = zoneOf(e.id);
                  return (
                    <div key={e.id} className="flex items-center gap-1 mb-1">
                      <input value={e.name} onChange={(ev) => setMember(e.id, { name: ev.target.value })}
                        placeholder="名字"
                        style={{
                          flex: 1, fontFamily: FONT, fontSize: 13, fontWeight: 700,
                          padding: "6px 10px", borderRadius: 8, border: `1px solid ${C.edge}`, background: "#fff", color: C.ink,
                        }} />
                      {z === 0 && (
                        <button onClick={() => removeMember(e.id)} style={{ ...btn, padding: "4px 8px", color: C.warn }}>刪</button>
                      )}
                    </div>
                  );
                })}
                <div className="flex gap-1 mt-2">
                  <input value={bulk} onChange={(ev) => setBulk(ev.target.value)}
                    onKeyDown={(ev) => ev.key === "Enter" && addBulk()}
                    placeholder="一次貼多個名字，空白或逗號分隔"
                    style={{
                      flex: 1, fontFamily: FONT, fontSize: 13, padding: "6px 10px",
                      borderRadius: 8, border: `1px solid ${C.edge}`, background: "#fff", color: C.ink,
                    }} />
                  <button onClick={addBulk} disabled={roster.length >= 20 || !bulk.trim()}
                    style={{ ...btn, opacity: roster.length >= 20 || !bulk.trim() ? 0.4 : 1 }}>
                    批次新增
                  </button>
                </div>
                <div className="flex items-center justify-between mt-1">
                  <button onClick={addMember} disabled={roster.length >= 20}
                    style={{ ...btn, opacity: roster.length >= 20 ? 0.4 : 1 }}>
                    ＋ 新增隊員
                  </button>
                  <button onClick={clearSaved} style={{ ...btn, border: "none", background: "none", color: C.muted, fontSize: 11 }}>
                    清除儲存並還原預設
                  </button>
                </div>
              </>
            )}
          </div>
        </div>
      )}

      {/* ② 比賽 */}
      {team && tab === "match" && (
        <div>
          <div className="flex gap-1 mb-2">
            {[["live", "記錄"], ["report", "戰報"]].map(([k, l]) => (
              <button key={k} onClick={() => setMView(k)}
                style={{ ...btn, background: mView === k ? C.ink : C.panel, color: mView === k ? C.paper : C.ink }}>
                {l}{k === "report" && mySetCount > 0 ? ` (${mySetCount})` : ""}
              </button>
            ))}
          </div>

          {mView === "live" && !match && (
            <div style={card}>
              <div style={{ fontSize: 14, fontWeight: 800, marginBottom: 6 }}>開始記錄</div>
              <div style={{ fontSize: 11, color: C.muted, marginBottom: 10, lineHeight: 1.8 }}>
                一局 25 分，24 平之後要領先 2 分。輪轉由程式自動處理——只有在我方接發時得分才會轉一格。
              </div>
              {court.some((id) => !id) ? (
                <div style={{ fontSize: 12, color: C.warn, lineHeight: 1.8 }}>
                  比賽記錄需要指定球員。只想看輪轉的話，到③全圖就可以。
                </div>
              ) : (
                <>
                  <input value={matchName} onChange={(e) => setMatchName(e.target.value)}
                    placeholder="比賽名稱（不填就用今天日期）"
                    style={{
                      width: "100%", fontFamily: FONT, fontSize: 13, padding: "8px 10px", marginBottom: 8,
                      borderRadius: 8, border: `1px solid ${C.edge}`, background: "#fff", color: C.ink,
                    }} />
                  <div className="flex gap-2">
                    <button onClick={() => startMatch(true)} style={{ ...btn, background: C.ink, color: C.paper, fontWeight: 700 }}>先發球</button>
                    <button onClick={() => startMatch(false)} style={{ ...btn, fontWeight: 700 }}>先接發球</button>
                  </div>
                </>
              )}
            </div>
          )}

          {mView === "live" && match && (
            <div style={card}>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-baseline gap-2">
                  <span style={{ fontSize: 26, fontWeight: 800, fontFamily: MONO }}>
                    {match.us}<span style={{ color: C.muted, margin: "0 4px" }}>:</span>{match.them}
                  </span>
                  <span style={{ fontSize: 11, color: C.muted }}>
                    {match.name ? match.name + "・" : ""}R{match.rot + 1}・{match.serving ? "我方發球" : "對方發球"}
                  </span>
                  {match.serving && (
                    <span style={{
                      fontSize: 11, fontWeight: 700, color: C.paper, background: C.ink,
                      borderRadius: 6, padding: "2px 7px",
                    }}>
                      連續發球 {match.serveCount}
                    </span>
                  )}
                </div>
                <div className="flex gap-1">
                  <button onClick={() => { setInk(null); setPending(null); setBFlash(null); undo(); }}
                    disabled={!hist.length}
                    style={{ ...btn, padding: "4px 9px", opacity: hist.length ? 1 : 0.4 }}>
                    ← {hist.length ? hist[hist.length - 1].label : "上一步"}
                  </button>
                  <button onClick={() => { undoAll(); setHist([]); setMatch(null); }}
                    style={{ ...btn, padding: "4px 9px" }}>重新開始</button>
                  <button onClick={finishMatch}
                    style={{ ...btn, padding: "4px 9px", color: C.warn }}>結束並存檔</button>
                </div>
              </div>

              {!mReady && (
                <div style={{ fontSize: 12, color: C.warn }}>名單有異動，這場記錄無法繼續。請按「結束」重開一場。</div>
              )}

              {mReady && match.page === "done" && (
                <div>
                  <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 4 }}>
                    {match.winner === "us" ? "我方獲勝" : "對方獲勝"}
                  </div>
                  <div style={{ fontSize: 12, color: C.muted, lineHeight: 1.9 }}>
                    共 {match.rallies.length} 球。按「結束」回到名單頁重排陣容，再開下一局。
                  </div>
                </div>
              )}

              {mReady && match.page !== "done" && (
                <div className="flex items-baseline gap-2" style={{ marginBottom: 8 }}>
                  <span style={{ fontSize: 24, fontWeight: 800, letterSpacing: "0.05em" }}>
                    {{ serve: "發球", def: "防守", atk: "攻擊", recv: "接發" }[match.page]}
                  </span>
                  <span style={{ fontSize: 11.5, color: C.muted }}>
                    {{
                      serve: "選這一球的發球結果",
                      def: "對方進攻，在圖上畫記號",
                      atk: "我方進攻，畫在該攻擊手身上",
                      recv: "對方發球，在圖上畫記號",
                    }[match.page]}
                  </span>
                </div>
              )}

              {mReady && match.page === "serve" && (() => {
                const fm = mForm("serve");
                return (
                  <div>
                    <div style={{ fontSize: 13, marginBottom: 6 }}>
                      發球員：<b>{server ? server.name || "？" : "？"}</b>
                      <span style={{ fontSize: 11, color: C.muted, marginLeft: 8 }}>本輪已發 {match.serveCount} 球</span>
                    </div>
                    <div style={{ maxWidth: 300, margin: "0 auto" }}>
                      {fm.ok ? <Court spots={fm.spots} fluid rowColor={false} /> : <div style={{ fontSize: 12, color: C.warn }}>{fm.reason}</div>}
                    </div>
                    <div className="flex gap-2 mt-3">
                      <button onClick={() => act({ page: "serve", kind: "in", serverId: server.id })}
                        style={{ ...btn, flex: 1, fontSize: 15, fontWeight: 800, padding: "12px 0", background: C.green, color: "#fff", border: `2px solid ${C.green}` }}>成功</button>
                      <button onClick={() => act({ page: "serve", kind: "miss", serverId: server.id })}
                        style={{ ...btn, flex: 1, fontSize: 15, fontWeight: 800, padding: "12px 0", color: C.red, border: `2px solid ${C.red}` }}>失誤</button>
                    </div>
                  </div>
                );
              })()}

              {mReady && (match.page === "def" || match.page === "recv" || match.page === "atk") && (() => {
                const isDef = match.page === "def";
                const isAtk = match.page === "atk";
                const kinds = isAtk
                  ? [["o", "過網", C.blue], ["v", "得分", C.green], ["x", "失誤", C.red]]
                  : [["o", "接起", C.blue], ["x", "失誤", C.red]];
                const KIND_NAME = { o: isAtk ? "過網" : "接起", x: "失誤", v: "得分" };
                const KIND_COLOR = { o: C.blue, x: C.red, v: C.green };
                // 這一筆有沒有碰到網線：只看整筆最高的那個點，畫在網附近但沒碰到就不算攔網
                const inNet = (k) => (
                  isDef && !!k && k.pts.length > 1
                  && Math.min(...k.pts.map((q) => q[1])) <= NET_TOUCH_INK);
                /* 認出來的手勢會不會送出：
                   攻擊頁 圈／勾／斜線 都收；
                   碰到網線 圈＝攔網 touch、勾＝攔網得分，斜線交給下面的按鈕指定；
                   其餘（沒碰到網線的防守、接發頁）維持原本行為，勾當成沒認出來 */
                const willCommit = (g, k) => !!g && (isAtk ? true : inNet(k) ? g !== "x" : g !== "v");
                const commit = (kind) => {
                  if (!ink || ink.pts.length < 2 || pending) return;
                  const xs = ink.pts.map((q) => q[0]), ys = ink.pts.map((q) => q[1]);
                  const cx = xs.reduce((a, b) => a + b, 0) / xs.length;
                  const cy = ys.reduce((a, b) => a + b, 0) / ys.length;
                  const fm = mForm(isAtk ? "atk" : isDef ? (ink.dir === "L" ? "d3" : ink.dir === "C" ? "d2" : "d1") : "recv");
                  if (!fm.ok) { clearInk(); return; }
                  // 碰到網線的記號＝攔網：記到離墨跡最近的「前排」那位，後排不算
                  if (inNet(ink)) {
                    if (kind === "x") return; // 斜線碰到網線沒有對應動作，墨跡留著讓使用者按按鈕
                    const front = fm.spots.filter((q) => FRONT_SLOTS.includes(q.slot));
                    const bmk = markAt(front.length ? front : fm.spots, cx, cy, kind, ink.dir);
                    clearInk();
                    setPending({
                      page: "def",
                      mark: bmk,
                      label: kind === "o" ? "攔網 touch" : "攔網得分",
                      // 找不到前排就不猜是誰；欄位與按鈕按出來的完全一樣
                      act: { page: "def", kind: kind === "o" ? "touch" : "blockPoint", by: front.length ? bmk.playerId : null },
                    });
                    return;
                  }
                  const mk = markAt(fm.spots, cx, cy, kind, ink.dir);
                  if (isAtk && mk.dist > 0.16) { clearInk(); setNote("記號要畫在球員身上"); return; }
                  clearInk();
                  setPending({ page: match.page, mark: mk });
                };
                const inkHandler = (dir) => (phase, pt) => {
                  if (phase === "start") setInk({ dir, pts: [pt] });
                  else if (phase === "move") setInk((k) => (k && k.dir === dir ? { ...k, pts: [...k.pts, pt] } : k));
                  else if (ink && ink.pts.length > 1) {
                    const g = recognize(ink.pts);
                    if (willCommit(g, ink)) commit(g);
                  }
                };
                const dirs = [["L", "副攻"], ["C", "中間"], ["R", "大砲"]];
                const raw = ink ? recognize(ink.pts) : null;
                const guess = willCommit(raw, ink) ? raw : null;
                return (
                  <div>
                    {(() => {
                      const base = mForm(isDef ? "d2" : "atk");
                      if (!base.ok) return null;
                      const back = ["BL", "BC", "BR"].map((k) => base.spots.find((s) => s.slot === k)).filter(Boolean);
                      if (back.length !== 3) return null;
                      const swapTo = (id) => {
                        if (!swapSel) { setSwapSel(id); return; }
                        if (swapSel === id) { setSwapSel(null); return; }
                        const ids = back.map((b) => b.e.id);
                        const i = ids.indexOf(swapSel), j = ids.indexOf(id);
                        if (i >= 0 && j >= 0) { [ids[i], ids[j]] = [ids[j], ids[i]]; act({ kind: "swapback", ovBack: ids }); }
                        setSwapSel(null);
                      };
                      return (
                        <div className="flex items-center gap-1 flex-wrap" style={{ marginBottom: 6 }}>
                          <span style={{ fontSize: 11, color: C.muted }}>
                            後排
                            <span style={{ marginLeft: 4 }}>
                              （{match.serving ? `${server ? server.name || "？" : "？"} 發球，整個回合留在場上` : "對方發球"}）
                            </span>
                            ：
                          </span>
                          {back.map((b, i) => {
                            const on = swapSel === b.e.id;
                            return (
                              <button key={b.e.id} onClick={() => swapTo(b.e.id)}
                                style={{
                                  ...btn, padding: "5px 9px", fontSize: 11.5, fontWeight: 700,
                                  background: on ? C.blue : C.panel, color: on ? "#fff" : C.ink,
                                }}>
                                <span style={{ fontSize: 10, opacity: 0.7, marginRight: 3 }}>{["左", "中", "右"][i]}</span>
                                {b.lib ? `${b.libName || "L"}（替${b.e.name || "？"}）` : b.e.name || "？"}
                              </button>
                            );
                          })}
                          {match.ovBack && (
                            <button onClick={() => { setSwapSel(null); act({ kind: "swapback", ovBack: null }); }}
                              style={{ ...btn, padding: "5px 8px", fontSize: 10.5, color: C.muted }}>復原</button>
                          )}
                          <span style={{ fontSize: 10, color: C.muted }}>
                            {swapSel ? "再點另一位就互換" : "點兩位可互換（只影響這一球）"}
                          </span>
                        </div>
                      );
                    })()}
                    {isDef ? (
                      <div className="flex gap-1" style={{ alignItems: "flex-start" }}>
                        {dirs.map(([d, l]) => {
                          const fm = mForm(d === "L" ? "d3" : d === "C" ? "d2" : "d1");
                          return (
                            <div key={d} style={{ flex: "1 1 0", minWidth: 0 }}>
                              <div style={{ fontSize: 10.5, color: C.muted, textAlign: "center", marginBottom: 2 }}>{l}</div>
                              {fm.ok ? (
                                <Court spots={fm.spots} fluid ball={d}
                                  marks={pending && pending.mark.dir === d ? [pending.mark] : null}
                                  ink={ink && ink.dir === d ? ink.pts : null}
                                  onInk={pending ? null : inkHandler(d)} />
                              ) : <div style={{ fontSize: 10, color: C.warn }}>{fm.reason}</div>}
                            </div>
                          );
                        })}
                      </div>
                    ) : (() => {
                      const fm = mForm(isAtk ? "atk" : "recv");
                      return (
                        <div style={{ maxWidth: 320, margin: "0 auto" }}>
                          {fm.ok ? (
                            <Court spots={fm.spots} fluid dimSlots={isAtk ? ["BL", "BR"] : null}
                              marks={pending ? [pending.mark] : null}
                              ink={ink ? ink.pts : null}
                              onInk={pending ? null : inkHandler(null)} />
                          ) : <div style={{ fontSize: 12, color: C.warn }}>{fm.reason}</div>}
                        </div>
                      );
                    })()}

                    <div style={{ minHeight: 26, marginTop: 6 }}>
                      {pending && (
                        <span style={{
                          fontSize: 16, fontWeight: 800, color: "#fff",
                          background: KIND_COLOR[pending.mark.kind], borderRadius: 8, padding: "3px 12px",
                        }}>
                          {pending.mark.kind === "o" ? "○" : pending.mark.kind === "x" ? "✕" : "✓"} {pending.label || KIND_NAME[pending.mark.kind]}
                        </span>
                      )}
                      {!pending && note && (
                        <span style={{ fontSize: 12.5, color: C.warn, fontWeight: 700 }}>{note}</span>
                      )}
                      {!pending && !note && ink && !guess && (
                        <span style={{ fontSize: 12.5, color: C.warn, fontWeight: 700 }}>
                          看不出畫的是什麼，按下面的按鈕指定
                        </span>
                      )}
                    </div>
                    {isDef && (() => {
                      const base = mForm("d2");
                      const front = base.ok
                        ? FRONT_SLOTS.map((k) => base.spots.find((q) => q.slot === k)).filter(Boolean)
                        : [];
                      // 三個攻擊方向裡，只要有一套把他放到網線上，就是攔網球員
                      const netIds = new Set();
                      ["d3", "d2", "d1"].forEach((sc) => {
                        const f = mForm(sc);
                        if (!f.ok) return;
                        f.spots.forEach((q) => {
                          if (FRONT_SLOTS.includes(q.slot) && q.xy[1] <= NET_TOUCH) netIds.add(q.e.id);
                        });
                      });
                      const fire = (kind, label, col) => {
                        if (bFlash) return;
                        clearInk();
                        setBFlash({ a: { page: "def", kind, by: blockBy }, label, col });
                      };
                      // touch 與得分改成用畫的（圈到網子），這裡只留三種失分
                      const lose = (label, kind) => (
                        <button key={kind} onClick={() => fire(kind, label, C.red)} disabled={!!bFlash}
                          style={{
                            ...btn, flex: 1, minWidth: 0, padding: "13px 0", fontSize: 13, fontWeight: 800,
                            background: C.red, color: "#fff", border: `2px solid ${C.red}`,
                          }}>
                          {label}
                        </button>
                      );
                      if (!base.ok) return null;
                      return (
                        <div style={{
                          marginTop: 10, padding: 8, borderRadius: 10,
                          border: `1.5px solid ${C.edge}`, background: C.paper,
                        }}>
                          <div className="flex items-center gap-1 flex-wrap" style={{ marginBottom: 6 }}>
                            <span style={{ fontSize: 12.5, fontWeight: 800, marginRight: 2 }}>攔網</span>
                            <span style={{ fontSize: 11, color: blockBy ? C.muted : C.warn, marginRight: 2 }}>
                              {blockBy ? "誰攔的" : "先點誰攔的"}
                            </span>
                            {front.map((f) => {
                              const on = blockBy === f.e.id;
                              // 沒有人被放到網線上時就不淡化，免得整排都變灰
                              const isBlocker = netIds.size === 0 || netIds.has(f.e.id);
                              return (
                                <button key={f.e.id} onClick={() => setBlockBy(on ? null : f.e.id)}
                                  style={{
                                    ...btn, padding: "6px 12px", fontSize: 13, fontWeight: 800,
                                    background: on ? C.ink : C.panel, color: on ? C.paper : C.ink,
                                    border: `2px solid ${on ? C.ink : C.edge}`,
                                    opacity: isBlocker ? 1 : 0.4,
                                  }}>
                                  {f.e.name || "？"}
                                </button>
                              );
                            })}
                            {bFlash ? (
                              <span style={{
                                marginLeft: "auto", fontSize: 12, fontWeight: 800, color: "#fff",
                                background: bFlash.col, borderRadius: 7, padding: "3px 10px",
                              }}>
                                已記錄 {bFlash.label}
                              </span>
                            ) : match.touched > 0 && (
                              <span style={{ fontSize: 10.5, color: C.blue, fontWeight: 700, marginLeft: "auto" }}>
                                已攔到 {match.touched} 次
                              </span>
                            )}
                          </div>
                          <div className="flex gap-1" style={{ alignItems: "stretch" }}>
                            {lose("touch out", "blockOut")}
                            {lose("觸網", "netTouch")}
                            {lose("越界", "overLine")}
                          </div>
                          <div style={{ fontSize: 10.5, color: C.muted, marginTop: 5, lineHeight: 1.8 }}>
                            <b>攔到球</b>用畫的：筆畫<b>圈到網子</b>就算攔網——畫圈＝touch（球還在場上，留在這一頁繼續畫）、
                            打勾＝得分，都會算給離記號最近的前排球員。沒碰到網子的圈還是接起、斜線還是防守失誤。
                            上面這三顆是<b>攔網失分</b>：先點誰攔的，再按按鈕。
                          </div>
                        </div>
                      );
                    })()}
                    <div className="flex gap-2" style={{ marginTop: 10 }}>
                      {kinds.map(([k, l, col]) => (
                        <button key={k} onClick={() => commit(k)} disabled={!ink || !!pending}
                          style={{
                            ...btn, flex: 1, padding: "12px 0", fontSize: 15, fontWeight: 800,
                            background: C.panel, color: col, border: `2px solid ${col}`,
                            opacity: ink && !pending ? 1 : 0.35,
                          }}>
                          {k === "o" ? "○" : k === "x" ? "✕" : "✓"} {l}
                        </button>
                      ))}
                      {isDef && match.serving && match.marks.length === 0 && (
                        <button onClick={() => { clearInk(); act({ page: "def", kind: "ace" }); }}
                          style={{ ...btn, flex: 1, padding: "12px 0", fontSize: 15, fontWeight: 800, background: C.ink, color: C.paper }}>
                          Ace
                        </button>
                      )}
                      {!isDef && !isAtk && (
                        <button onClick={() => { clearInk(); act({ page: "recv", kind: "oppmiss" }); }}
                          style={{ ...btn, flex: 1, padding: "12px 0", fontSize: 15, fontWeight: 800, background: C.green, color: "#fff", border: `2px solid ${C.green}` }}>
                          對方發球失誤
                        </button>
                      )}
                      {isDef && (
                        <button onClick={() => { clearInk(); act({ page: "def", kind: "oppmiss" }); }}
                          style={{ ...btn, flex: 1, padding: "12px 0", fontSize: 15, fontWeight: 800, background: C.green, color: "#fff", border: `2px solid ${C.green}` }}>
                          對方失誤
                        </button>
                      )}
                      {(
                        <button onClick={() => { clearInk(); act({ page: match.page, skip: true }); }}
                          style={{ ...btn, flex: 1, padding: "12px 0", fontSize: 15, fontWeight: 700, color: C.muted }}>
                          跳過
                        </button>
                      )}
                    </div>
                    <div style={{ fontSize: 10.5, color: C.muted, marginTop: 6, lineHeight: 1.9 }}>
                      直接在球場上畫：<b style={{ color: C.blue }}>畫圈</b>＝接起／過網、
                      <b style={{ color: C.red }}>畫一條斜線</b>＝失誤{isAtk && <>、<b style={{ color: C.green }}>畫勾</b>＝得分</>}。
                      {isDef && " 畫在三張圖的哪一張，等於記下對方的攻擊方向。"}
                      {isAtk && " 記號要畫在球員身上；「跳過」＝球過網了但不記是誰打的。"}
                      {!isDef && !isAtk && " 「跳過」＝接發和攻擊都不記，直接跳到防守，並計入攻擊跳過。"}
                    </div>
                  </div>
                );
              })()}
            </div>
          )}
        </div>
      )}

      {team && tab === "match" && mView === "report" && (() => {
        const mine = sets.map((x, i) => ({ ...x, _i: i })).filter((x) => x.teamId === activeId);
        const live = match && match.rallies.length
          ? [{ _i: -1, name: match.name, us: match.us, them: match.them, rallies: match.rallies,
               names: null, startedAt: match.startedAt || null }] : [];
        const pool = [...live, ...mine];
        const use = picked.length ? pool.filter((x) => picked.includes(x._i)) : mine;
        const multi = use.length > 1;
        // 帶上該場的起始時間，逐球回顧才算得出「第幾分幾秒」
        const rallies = use.flatMap((x) =>
          x.rallies.map((ra, j) => ({
            ...ra, _base: x.startedAt || null, _set: x._i, _ri: j,
            _name: x.name || (x.at ? new Date(x.at).toLocaleDateString("zh-TW") : "記錄中"),
          })));
        const assignBlock = (setIdx, ri, pid) => {
          if (setIdx === -1) {
            setMatch((mm) => ({ ...mm, rallies: mm.rallies.map((ra, i) => (i === ri ? { ...ra, blockBy: pid } : ra)) }));
          } else {
            setSets((S) => S.map((x, i) => (i === setIdx
              ? { ...x, rallies: x.rallies.map((ra, j) => (j === ri ? { ...ra, blockBy: pid } : ra)) } : x)));
          }
        };
        const st = statsOf(rallies);
        const atk = attackOf(rallies);
        const nameOf = (id) => {
          if (!id) return "未記錄";
          if (id === "__libero") return "自由球員";
          if (byId[id]) return byId[id].name || "？";
          const src = use.find((x) => x.names && x.names[id]);
          return src ? src.names[id] : "已離隊";
        };
        const bar = (v, max, col) => (
          <div style={{ flex: 1, height: 9, background: C.paper, borderRadius: 5, overflow: "hidden" }}>
            <div style={{ width: `${max ? (v / max) * 100 : 0}%`, height: "100%", background: col }} />
          </div>
        );
        const pct = (x, y) => (y ? Math.round((x / y) * 100) + "%" : "—");
        const winMax = Math.max(1, ...WIN_ENDS.map((k) => st.causes[k] || 0));
        const loseMax = Math.max(1, ...LOSE_ENDS.map((k) => st.causes[k] || 0));
        const full = lineup.length === 6 && lineup.every(Boolean);
        const formFor = (sc) => (full ? form(lineup, 0, sc) : { ok: false });

        const causeRow = (k, col, denom) => {
          const open = openCause === k;
          return (
            <div key={k}>
              <div className="flex items-center gap-2" style={{ marginBottom: 3, cursor: "pointer" }}
                onClick={() => setOpenCause(open ? null : k)}>
                <span style={{ fontSize: 11.5, width: 64 }}>{END_LABEL[k]}</span>
                {bar(st.causes[k] || 0, k === "ace" || k === "oppMiss" || k === "atkPoint" ? winMax : loseMax, col)}
                <span style={{ fontFamily: MONO, fontSize: 11, width: 46, textAlign: "right" }}>
                  {st.causes[k] || 0}（{pct(st.causes[k] || 0, denom)}）
                </span>
              </div>
              {open && (
                <div style={{ margin: "2px 0 6px 66px", fontSize: 11, lineHeight: 1.9 }}>
                  {blameOf(rallies, k).length === 0 ? (
                    <span style={{ color: C.muted }}>沒有紀錄</span>
                  ) : blameOf(rallies, k).map(([id, list]) => {
                    const bk = k + "/" + id;
                    const bOpen = openBlame === bk;
                    const label = id === "__opp" ? "對方（不算我方球員）"
                      : id === "__none" ? "沒記到是誰（按了跳過）" : nameOf(id);
                    return (
                      <div key={id}>
                        <span onClick={() => setOpenBlame(bOpen ? null : bk)}
                          style={{ cursor: "pointer", color: bOpen ? C.ink : C.muted, fontWeight: bOpen ? 700 : 400 }}>
                          {label}
                          <span style={{ fontFamily: MONO, marginLeft: 6 }}>{list.length}</span>
                          <span style={{ marginLeft: 4, opacity: 0.6 }}>{bOpen ? "▾" : "▸"}</span>
                        </span>
                        {bOpen && (
                          <div style={{ margin: "0 0 4px 12px", color: C.muted, fontSize: 10.5 }}>
                            {list.map((o) => (
                              <div key={o.i} style={{ marginBottom: NO_BLAME.includes(k) && id === "__none" ? 5 : 0 }}>
                                <span style={{ fontFamily: MONO }}>
                                  {o.us}:{o.them}　R{o.rot + 1}
                                  {o.at && o.base ? `　${clock(o.at - o.base)}` : ""}
                                </span>
                                {NO_BLAME.includes(k) && id === "__none" && (
                                  <span className="flex gap-1 flex-wrap" style={{ marginTop: 2 }}>
                                    <span style={{ fontSize: 10, alignSelf: "center" }}>補記：</span>
                                    {court.filter(Boolean).map((pidv) => (
                                      <button key={pidv} onClick={() => assignBlock(o.setIdx, o.ri, pidv)}
                                        style={{ ...btn, padding: "2px 7px", fontSize: 10.5 }}>
                                        {byId[pidv] ? byId[pidv].name || "？" : "？"}
                                      </button>
                                    ))}
                                  </span>
                                )}
                              </div>
                            ))}
                          </div>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          );
        };

        return (
          <div>
            <div className="flex gap-1 mb-2 flex-wrap items-center">
              <button onClick={() => togglePick(-1)} disabled={!live.length}
                style={{ ...btn, fontSize: 11, padding: "5px 9px", opacity: live.length ? 1 : 0.4,
                  background: picked.includes(-1) ? C.ink : C.panel, color: picked.includes(-1) ? C.paper : C.ink }}>
                記錄中
              </button>
              <button onClick={() => setPicked([])}
                style={{ ...btn, fontSize: 11, padding: "5px 9px",
                  background: picked.length ? C.panel : C.ink, color: picked.length ? C.ink : C.paper }}>
                全部 {mine.length} 場
              </button>
              <span style={{ fontSize: 11, color: C.muted, marginLeft: 4 }}>
                {picked.length
                  ? `已選 ${use.length} 場：${use.map((x) => x.name || "未命名").join("、")}`
                  : "下方可複選要合併的場次"}
              </span>
            </div>

            {mine.length > 0 && (
              <div style={{ ...card, marginBottom: 8, padding: 10 }}>
                <div style={{ fontSize: 12, fontWeight: 800, marginBottom: 2 }}>已存場次</div>
                <div style={{ fontSize: 10.5, color: C.muted, marginBottom: 4 }}>
                  點一下勾選（可複選，合併計算），點兩下改名
                </div>
                {mine.slice().reverse().map((x) => (
                  <div key={x._i} className="flex items-center gap-2" style={{ padding: "3px 0", borderTop: `1px solid ${C.edge}` }}>
                    {renameSet === x._i ? (
                      <input autoFocus value={x.name || ""}
                        onChange={(ev) => setSets((S) => S.map((y, i) => (i === x._i ? { ...y, name: ev.target.value } : y)))}
                        onBlur={() => setRenameSet(null)}
                        onKeyDown={(ev) => (ev.key === "Enter" || ev.key === "Escape") && setRenameSet(null)}
                        placeholder="比賽名稱"
                        style={{
                          flex: 1, fontFamily: FONT, fontSize: 12, fontWeight: 700, padding: "5px 8px",
                          borderRadius: 8, border: `1px solid ${C.ink}`, background: "#fff", color: C.ink,
                        }} />
                    ) : (
                      <button onClick={() => togglePick(x._i)}
                        onDoubleClick={() => setRenameSet(x._i)}
                        style={{
                          ...btn, flex: 1, textAlign: "left", padding: "4px 8px", fontSize: 11.5,
                          background: picked.includes(x._i) ? C.ink : C.panel,
                          color: picked.includes(x._i) ? C.paper : C.ink,
                        }}>
                        <span style={{ marginRight: 5, opacity: 0.8 }}>{picked.includes(x._i) ? "☑" : "☐"}</span>
                        {x.name || new Date(x.at).toLocaleDateString("zh-TW")}
                        <span style={{ fontFamily: MONO, marginLeft: 8, opacity: 0.75 }}>{x.us}:{x.them}</span>
                        {x.startedAt && x.endedAt && (
                          <span style={{ fontFamily: MONO, marginLeft: 8, opacity: 0.6 }}>{clock(x.endedAt - x.startedAt)}</span>
                        )}
                      </button>
                    )}
                    <button onClick={() => {
                        setSets((S) => S.filter((_, i) => i !== x._i));
                        setPicked([]); // 索引會位移，直接回到全部
                      }}
                      style={{ ...btn, padding: "4px 8px", fontSize: 11, color: C.warn }}>刪</button>
                  </div>
                ))}
              </div>
            )}

            {rallies.length === 0 ? (
              <div style={{ ...card, fontSize: 12, color: C.muted }}>
                這個範圍還沒有資料。記完一局後按「結束並存檔」。
              </div>
            ) : (
              <>
                <div style={{ ...card, marginBottom: 8 }}>
                  <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 2 }}>
                    得分／失分怎麼來的
                    <span style={{ fontSize: 11, color: C.muted, fontWeight: 400, marginLeft: 6 }}>
                      共 {st.total} 球・{st.us} 得 {st.them} 失
                    </span>
                  </div>
                  <div style={{ fontSize: 10.5, color: C.muted, marginBottom: 6 }}>點任一列看是誰</div>
                  {WIN_ENDS.map((k) => causeRow(k, C.green, st.us))}
                  <div className="flex items-center gap-2" style={{ marginTop: 4, fontSize: 11.5, color: C.muted }}>
                    <span style={{ width: 64 }}>攔網觸球</span>
                    <span style={{ flex: 1 }} />
                    <span style={{ fontFamily: MONO, width: 46, textAlign: "right" }}>{st.touches}</span>
                  </div>
                  <div style={{ height: 6 }} />
                  {LOSE_ENDS.map((k) => causeRow(k, C.red, st.them))}
                </div>

                <div style={{ ...card, marginBottom: 8 }}>
                  <div className="flex items-center justify-between" style={{ cursor: "pointer" }}
                    onClick={() => setOpenAtk((v) => !v)}>
                    <div style={{ fontSize: 13, fontWeight: 800 }}>攻擊表現</div>
                    <span style={{ fontSize: 11, color: C.muted }}>{openAtk ? "收合 ▾" : "看每個人 ▸"}</span>
                  </div>
                  <div className="flex items-baseline gap-3" style={{ marginTop: 4 }}>
                    <span style={{ fontSize: 22, fontWeight: 800, fontFamily: MONO }}>
                      {atk.point}<span style={{ fontSize: 14, color: C.muted }}>/{atk.total}</span>
                    </span>
                    <span style={{ fontSize: 15, fontWeight: 800, color: C.green }}>
                      得分率 {atk.rate === null ? "—" : atk.rate + "%"}
                    </span>
                  </div>
                  <div style={{ fontSize: 11, color: C.muted, marginTop: 4, lineHeight: 1.8 }}>
                    得分 {atk.point}・過網未得分 {atk.over}・失誤 {atk.miss}
                    <br />
                    按跳過沒記的 <b style={{ color: atk.skipRate > 30 ? C.warn : C.muted }}>
                      {atk.skipped}/{atk.all}
                    </b>
                    （{atk.skipRate === null ? "—" : atk.skipRate + "%"}）
                    {atk.skipRate > 30 && "，比例偏高，上面的得分率參考性會下降"}
                  </div>

                  {openAtk && (
                    <div style={{ marginTop: 8 }}>
                      <div className="flex" style={{ fontSize: 10.5, color: C.muted, paddingBottom: 2 }}>
                        <span style={{ flex: 1 }}>球員</span>
                        <span style={{ width: 54, textAlign: "right" }}>得分/出手</span>
                        <span style={{ width: 46, textAlign: "right" }}>得分率</span>
                        <span style={{ width: 66, textAlign: "right" }}>過網/失誤</span>
                      </div>
                      {attackByPlayer(rallies).length === 0 && (
                        <div style={{ fontSize: 11, color: C.muted }}>還沒有畫過攻擊記號</div>
                      )}
                      {attackByPlayer(rallies).map((a) => {
                        const on = openAtkWho === a.id;
                        return (
                          <div key={a.id} style={{ borderTop: `1px solid ${C.edge}` }}>
                            <div className="flex items-center" style={{ padding: "4px 0", cursor: "pointer", fontSize: 11.5 }}
                              onClick={() => setOpenAtkWho(on ? null : a.id)}>
                              <span style={{ flex: 1, fontWeight: 700 }}>
                                {a.id === "__none" ? "沒記到是誰" : nameOf(a.id)}
                                <span style={{ marginLeft: 4, color: C.muted, fontWeight: 400 }}>{on ? "▾" : "▸"}</span>
                              </span>
                              <span style={{ width: 54, textAlign: "right", fontFamily: MONO }}>{a.point}/{a.total}</span>
                              <span style={{ width: 46, textAlign: "right", fontFamily: MONO, fontWeight: 800, color: C.green }}>
                                {a.rate === null ? "—" : a.rate + "%"}
                              </span>
                              <span style={{ width: 66, textAlign: "right", fontFamily: MONO, color: C.muted }}>
                                {a.over}/{a.miss}
                              </span>
                            </div>
                            {on && (
                              <div style={{ padding: "0 0 6px 10px", fontFamily: MONO, fontSize: 10.5, color: C.muted, lineHeight: 1.9 }}>
                                {a.list.map((o, i) => (
                                  <div key={i}>
                                    <span style={{ color: o.kind === "v" ? C.green : o.kind === "x" ? C.red : C.blue, fontWeight: 800 }}>
                                      {o.kind === "v" ? "得分" : o.kind === "x" ? "失誤" : "過網"}
                                    </span>
                                    　{o.us}:{o.them}　R{o.rot + 1}
                                    {o.at && o.base ? `　${clock(o.at - o.base)}` : ""}
                                  </div>
                                ))}
                              </div>
                            )}
                          </div>
                        );
                      })}
                      <div style={{ fontSize: 10.5, color: C.muted, marginTop: 4 }}>
                        比分是那一球結束後的比分；時間是從開始記錄算起。
                      </div>
                    </div>
                  )}
                </div>

                <div style={{ ...card, marginBottom: 8 }}>
                  <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 2 }}>每一輪的表現</div>
                  <div style={{ fontSize: 10.5, color: C.muted, marginBottom: 6, lineHeight: 1.8 }}>
                    這一輪打了幾球、贏了幾球。<b>我方發球</b>是我們發球開始的球（贏＝續發）；
                    <b>對方發球</b>是對方發球開始的球（贏＝搶回發球權）。球數少於 8 不看比率。
                  </div>
                  <div className="flex" style={{ fontSize: 10.5, color: C.muted, marginBottom: 2 }}>
                    <span style={{ width: 34 }} /><span style={{ flex: 1 }}>我方發球</span><span style={{ flex: 1 }}>對方發球</span>
                  </div>
                  {st.byRot.map((r, i) => {
                    const cell = (o) => (
                      <span style={{ flex: 1, fontSize: 11.5 }}>
                        {o.n === 0 ? <span style={{ color: C.muted }}>沒打到</span> : o.n < 8 ? (
                          <span style={{ color: C.muted }}>贏 {o.w} / {o.n} 球</span>
                        ) : (
                          <><b>{pct(o.w, o.n)}</b> <span style={{ color: C.muted }}>贏 {o.w} / {o.n} 球</span></>
                        )}
                      </span>
                    );
                    return (
                      <div key={i} className="flex items-center" style={{ padding: "3px 0", borderTop: `1px solid ${C.edge}` }}>
                        <span style={{ width: 34, fontFamily: MONO, fontSize: 11, color: C.muted }}>R{i + 1}</span>
                        {cell(r.srv)}{cell(r.rcv)}
                      </div>
                    );
                  })}
                </div>

                <div style={{ ...card, marginBottom: 8 }}>
                  <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 6 }}>對方攻擊方向</div>
                  {[["L", "副攻"], ["C", "中間"], ["R", "大砲"]].map(([k, l]) => (
                    <div key={k} className="flex items-center gap-2" style={{ marginBottom: 3 }}>
                      <span style={{ fontSize: 11.5, width: 64 }}>{l}</span>
                      {bar(st.dir[k].dug, Math.max(1, st.dir.L.n, st.dir.C.n, st.dir.R.n), C.blue)}
                      <span style={{ fontFamily: MONO, fontSize: 11, width: 74, textAlign: "right" }}>
                        接起 {st.dir[k].dug}/{st.dir[k].n}
                      </span>
                    </div>
                  ))}
                </div>

                <div style={{ ...card, marginBottom: 8 }}>
                  <div className="flex items-center justify-between mb-2">
                    <div style={{ fontSize: 13, fontWeight: 800 }}>落點圖</div>
                    <div className="flex gap-1">
                      {["recv", "def"].map((k) => (
                        <button key={k} onClick={() => setDropSrc(k)}
                          style={{
                            ...btn, fontSize: 11, padding: "4px 9px",
                            background: dropSrc === k ? C.ink : C.panel, color: dropSrc === k ? C.paper : C.ink,
                          }}>
                          {SRC_LABEL[k]}
                        </button>
                      ))}
                    </div>
                  </div>
                  {dropSrc === "def" ? (
                    <div className="flex gap-1" style={{ alignItems: "flex-start" }}>
                      {[["L", "副攻", "d3"], ["C", "中間", "d2"], ["R", "大砲", "d1"]].map(([d, l, sc]) => {
                        const fm = formFor(sc);
                        const mk = rallies.flatMap((ra) => (ra.marks || []).filter((q) => q.src === "def" && q.dir === d));
                        return (
                          <div key={d} style={{ flex: "1 1 0", minWidth: 0 }}>
                            <div style={{ fontSize: 10.5, color: C.muted, textAlign: "center", marginBottom: 2 }}>
                              {l}<span style={{ fontFamily: MONO, marginLeft: 3 }}>{mk.length}</span>
                            </div>
                            {fm.ok ? <Court spots={fm.spots} fluid ball={d} marks={mk} />
                              : <div style={{ fontSize: 10, color: C.warn }}>名單未滿</div>}
                          </div>
                        );
                      })}
                    </div>
                  ) : (() => {
                    const fm = formFor("recv");
                    const mk = rallies.flatMap((ra) => (ra.marks || []).filter((q) => q.src === "recv"));
                    return (
                      <div style={{ maxWidth: 300, margin: "0 auto" }}>
                        {fm.ok ? <Court spots={fm.spots} fluid marks={mk} />
                          : <div style={{ fontSize: 12, color: C.warn }}>還有格子沒排位置：到①名單按一個模式，或把人排進場上。</div>}
                        <div style={{ fontSize: 10.5, color: C.muted, marginTop: 4, textAlign: "center" }}>
                          共 {mk.length} 個記號
                        </div>
                      </div>
                    );
                  })()}
                  <div style={{ fontSize: 10.5, color: C.muted, marginTop: 6 }}>
                    藍圈＝接起、紅叉＝失誤。底下的人名只是參考站位，不代表當時實際陣容。
                  </div>
                </div>

                <div style={card}>
                  <div style={{ fontSize: 13, fontWeight: 800, marginBottom: 2 }}>逐球回顧</div>
                  <div style={{ fontSize: 10.5, color: C.muted, marginBottom: 6 }}>點任一球，把那一球畫的記號調出來</div>
                  <div style={{ maxHeight: 320, overflowY: "auto" }}>
                    {st.trend.map((t, i) => {
                      const ra = rallies[i];
                      const open = openRally === i;
                      return (
                        <div key={i} style={{ borderTop: i ? `1px solid ${C.edge}` : "none" }}>
                          <div className="flex items-center gap-2"
                            style={{ fontSize: 11.5, padding: "3px 0", cursor: "pointer" }}
                            onClick={() => setOpenRally(open ? null : i)}>
                            {multi && (
                              <span style={{ width: 58, color: C.muted, fontSize: 10, overflow: "hidden", whiteSpace: "nowrap" }}>
                                {ra._name}
                              </span>
                            )}
                            <span style={{ fontFamily: MONO, width: 46, color: C.muted }}>{t.us}:{t.them}</span>
                            <span style={{ fontFamily: MONO, width: 40, color: C.muted }}>
                              {ra.at && ra._base ? clock(ra.at - ra._base) : "—"}
                            </span>
                            <span style={{ fontFamily: MONO, width: 24, color: C.muted }}>R{t.rot + 1}</span>
                            <span style={{ width: 52, color: C.muted }}>{t.serving ? "我方發" : "對方發"}</span>
                            <span style={{ color: WIN_ENDS.includes(t.end) ? C.green : C.red, fontWeight: 700 }}>
                              {END_LABEL[t.end] || "—"}
                            </span>
                            <span style={{ marginLeft: "auto", fontSize: 10, color: C.muted }}>
                              {(ra.marks || []).length ? `${ra.marks.length} 記號` : "無記號"}
                            </span>
                          </div>
                          {open && (ra.marks || []).length > 0 && (
                            <div className="flex gap-1 flex-wrap" style={{ padding: "4px 0 8px" }}>
                              {["recv", "def", "atk"].map((srcK) => {
                                const mk = ra.marks.filter((q) => q.src === srcK);
                                if (!mk.length) return null;
                                const sc = srcK === "def"
                                  ? (mk[0].dir === "L" ? "d3" : mk[0].dir === "C" ? "d2" : "d1")
                                  : srcK;
                                const fm = formFor(sc);
                                return (
                                  <div key={srcK} style={{ width: 130 }}>
                                    <div style={{ fontSize: 10, color: C.muted, textAlign: "center" }}>
                                      {SRC_LABEL[srcK]}
                                      {srcK === "def" && mk[0].dir ? `・${{ L: "副攻", C: "中間", R: "大砲" }[mk[0].dir]}` : ""}
                                    </div>
                                    {fm.ok && <Court spots={fm.spots} fluid marks={mk} ball={srcK === "def" ? mk[0].dir : null} />}
                                  </div>
                                );
                              })}
                            </div>
                          )}
                          {open && !(ra.marks || []).length && (
                            <div style={{ fontSize: 10.5, color: C.muted, padding: "2px 0 6px" }}>這一球沒有畫記號</div>
                          )}
                        </div>
                      );
                    })}
                  </div>
                </div>
              </>
            )}
          </div>
        );
      })()}

      {/* ② 全圖 */}
      {team && tab === "sheet" && (
        <>
        <div className="flex items-center gap-1 mb-2 no-print">
          <span style={{ fontSize: 11, color: C.muted }}>顯示：</span>
          {[["名字", false], ["位置", true]].map(([l, v]) => (
            <button key={l} onClick={() => setShowRole(v)}
              style={{ ...btn, background: showRole === v ? C.ink : C.panel, color: showRole === v ? C.paper : C.ink }}>
              {l}
            </button>
          ))}
        </div>
        <div style={{ overflowX: "auto", WebkitOverflowScrolling: "touch" }}>
          <div className="print-title" style={{ fontSize: 16, fontWeight: 800, marginBottom: 6 }}>排球輪轉表</div>
          <div style={{ minWidth: 632 }}>
            <div className="flex" style={{ paddingLeft: 92, marginBottom: 2 }}>
              <div style={{ width: 200, ...groupHead }}>發球權</div>
              <div style={{ width: 300, marginLeft: SHEET_GAP, ...groupHead }}>對方進攻</div>
            </div>
            <div className="flex" style={{ paddingLeft: 92 }}>
              {SCENES.map((s, i) => (
                <div key={s.id} style={{
                  width: 100, marginLeft: i === 2 ? SHEET_GAP : 0,
                  fontSize: 11, fontWeight: 700, color: C.muted, textAlign: "center",
                }}>
                  {s.id === "recv" ? `接發（${RECV_N[recvMode] || "5"}人）` : s.label}
                </div>
              ))}
            </div>
            {[0, 1, 2, 3, 4, 5].map((r) => (
              <div key={r} className="flex items-center sheet-row" style={{ marginBottom: 6 }}>
                <div style={{ width: 92, flexShrink: 0, paddingRight: 6 }}>
                  <div style={{ fontFamily: MONO, fontSize: 11, fontWeight: 700, color: C.muted }}>R{r + 1}</div>
                  <div className="flex flex-wrap" style={{ marginTop: 2 }}>
                    {[...FRONT, ...BACK].map((p) => {
                      const e = occupancy(lineup, r)[p];
                      const txt = e ? (showRole || !e.name ? tagOf(lineup, r, e) : e.name) : "？";
                      return (
                        <span key={p} style={{
                          width: "33.3%", fontSize: String(txt).length > 1 ? 12 : 14, fontWeight: 800,
                          lineHeight: 1.45, textAlign: "center",
                          color: e && e.placeholder && !showRole ? C.muted : C.ink,
                        }}>
                          {txt}
                        </span>
                      );
                    })}
                  </div>
                </div>
                {SCENES.map((s, i) => {
                  const gap = i === 2 ? SHEET_GAP : 0;
                  const fm = form(lineup, r, s.id);
                  if (!fm.ok)
                    return (
                      <div key={s.id} style={{ width: 100, marginLeft: gap, padding: "0 2px" }}>
                        <div style={{
                          height: 142, border: `1.5px dashed ${C.warn}`, borderRadius: 6,
                          display: "flex", alignItems: "center", justifyContent: "center",
                          fontSize: 10, color: C.warn, textAlign: "center", padding: 4, lineHeight: 1.5,
                        }}>
                          無法解析<br />{fm.reason}
                        </div>
                      </div>
                    );
                  const viol = s.id === "recv" ? checkLegal(fm.spots) : [];
                  return (
                    <button key={s.id} onClick={() => setZoom({ r, scene: s })}
                      style={{ width: 100, marginLeft: gap, background: "none", border: "none", padding: "0 2px" }}>
                      <div style={{ position: "relative" }}>
                        <Court spots={fm.spots} byRole={showRole} ball={s.ball && DEF_MAP[s.id]} size={96}
                          flag={viol.length > 0} rowColor={s.id !== "serve"} />
                        {hasTweak(r, s.id) && (
                          <span style={{
                            position: "absolute", top: 3, right: 5, fontSize: 9, fontWeight: 800,
                            color: C.paper, background: C.blue, borderRadius: 4, padding: "0 4px",
                          }}>調</span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>
            ))}
          </div>
          <div className="no-print" style={{ marginTop: 8 }}>
            <div style={{ fontSize: 11, color: C.muted, marginBottom: 6 }}>
              <span style={{ display: "inline-flex", alignItems: "center", gap: 4, marginRight: 10 }}>
              <span style={{ width: 11, height: 11, borderRadius: "50%", background: C.back, display: "inline-block" }} />＝後排
            </span>
            紅框＝接發在擊球瞬間有位置錯誤。點小圖放大看細節。
            </div>
            <button onClick={exportPng} disabled={pngBusy}
              style={{ ...btn, background: C.ink, color: C.paper, fontWeight: 700, opacity: pngBusy ? 0.5 : 1 }}>
              {pngBusy ? "產生中…" : "輸出圖片"}
            </button>
          </div>
        </div>
        </>
      )}

      {/* 定點 */}
      {team && tab === "anchor" && (
        <div style={card}>
          <div className="flex items-baseline gap-2 flex-wrap" style={{ marginBottom: 6 }}>
            <span style={{ fontSize: 16, fontWeight: 800 }}>{team.name || "未命名"}</span>
            <span style={{ fontSize: 11, color: C.muted }}>的定點</span>
            {teams.length > 1 && (
              <select value="" onChange={(e) => { if (e.target.value) copyAnchorsFrom(e.target.value); }}
                style={{
                  marginLeft: "auto", fontFamily: FONT, fontSize: 11, padding: "5px 6px",
                  borderRadius: 8, border: `1px solid ${C.edge}`, background: C.panel, color: C.ink,
                }}>
                <option value="">複製其他隊的定點…</option>
                {teams.filter((t) => t.id !== team.id).map((t) => (
                  <option key={t.id} value={t.id}>{t.name || "未命名"}</option>
                ))}
              </select>
            )}
          </div>
          <div style={{ fontSize: 12, color: C.muted, marginBottom: 8 }}>
            拖動任一個點，全部輪轉同步更新，並自動儲存。這些定點<b>只屬於這一隊</b>，改動不影響其他隊伍。
          </div>
          {/* 第一行：要編哪一組定點。純篩選，不會動到 team.mode、場上陣容與名單 */}
          <div className="flex items-center gap-1 mb-2 flex-wrap">
            <span style={{ fontSize: 11, color: C.muted, width: 72, flexShrink: 0, whiteSpace: "nowrap" }}>模式</span>
            {MODE_KEYS.map((m) => (
              <button key={m} onClick={() => switchAnchorMode(m)}
                style={{ ...btn, fontSize: 11, padding: "5px 8px", background: aMode === m ? C.ink : C.panel, color: aMode === m ? C.paper : C.ink }}>
                {m}
              </button>
            ))}
            <span style={{ fontSize: 10.5, color: C.muted, marginLeft: 4 }}>只是挑要編哪一套，不會改到隊伍設定</span>
          </div>
          {/* 第二行：接發人數（全圖也跟著換） */}
          <div className="flex items-center gap-1 mb-2 flex-wrap">
            <span style={{ fontSize: 11, color: C.muted, width: 72, flexShrink: 0, whiteSpace: "nowrap" }}>人數</span>
            {[["R3", "3人接發"], ["R4", "4人接發"], ["R5", "5人接發"]].map(([m, l]) => (
              <button key={m} onClick={() => switchRecvMode(m)}
                style={{ ...btn, fontSize: 11, padding: "5px 8px", background: recvMode === m ? C.ink : C.panel, color: recvMode === m ? C.paper : C.ink }}>
                {l}
              </button>
            ))}
            <span style={{ fontSize: 10.5, color: C.muted, marginLeft: 4 }}>全圖也會跟著換</span>
          </div>
          {/* 第三行起：這個模式真正會用到的接發與防守套別 */}
          {EDIT_ROWS.map(([g, sets]) => (
            <div key={g} className="flex items-center gap-1 mb-2 flex-wrap">
              <span style={{ fontSize: 11, color: C.muted, width: 72, flexShrink: 0, whiteSpace: "nowrap" }}>{g}</span>
              {sets.map((s) => (
                <button key={s.key} onClick={() => setEditKey(s.key)}
                  style={{ ...btn, fontSize: 11, padding: "5px 8px", background: curKey === s.key ? C.ink : C.panel, color: curKey === s.key ? C.paper : C.ink }}>
                  {s.label}
                </button>
              ))}
            </div>
          ))}
          <div style={{ display: "flex", gap: 16, alignItems: "flex-start", flexWrap: "wrap", justifyContent: "center" }}>
            <div className="flex justify-center" onPointerMove={onPointerMove}
              onPointerUp={() => setDrag(null)} onPointerLeave={() => setDrag(null)}>
              <Court spots={editSpots} labels ball={cur.ball} size={260}
                svgRef={svgRef} onDown={(e, k) => { e.preventDefault(); setDrag(k); }} />
            </div>
            {/* 輪轉排序：跟著目前選到的那一套走（recvLab 就是 recvZoneLabels 的結果）。
                純參考，不能點也不能拖；桌機在球場右邊，手機靠 flexWrap 掉到球場下面 */}
            <div style={{
              minWidth: 190, background: C.paper, border: `1px solid ${C.edge}`,
              borderRadius: 10, padding: 12,
            }}>
              <div style={{ fontSize: 12, fontWeight: 800 }}>輪轉排序</div>
              <div style={{ fontSize: 10.5, color: C.muted, marginTop: 2, marginBottom: 8 }}>
                {/* 接發那幾套跟著上面選到的模式，防守那幾套只標自己的套別 */}
                {aMode}・{DEF_VAR_NAME[defVar] ? `${DEF_VAR_NAME[defVar]}・` : ""}{cur.label}
              </div>
              {recvLab ? (
                <>
                  {[["前排", FRONT], ["後排", BACK]].map(([lab, zs]) => (
                    <div key={lab} className="flex items-start" style={{ marginBottom: 6 }}>
                      <span style={{ fontSize: 10, color: C.muted, width: 28, flexShrink: 0, paddingTop: 13 }}>{lab}</span>
                      {zs.map((z) => (
                        <span key={z} style={{ width: 40, textAlign: "center" }}>
                          <span style={{ display: "block", fontFamily: MONO, fontSize: 9.5, color: C.muted }}>{z}號</span>
                          <span style={{ display: "block", fontSize: 16, fontWeight: 800, lineHeight: 1.2 }}>{recvLab[z]}</span>
                        </span>
                      ))}
                    </div>
                  ))}
                  <div style={{ fontSize: 10, color: C.muted, marginTop: 2 }}>左到右為場上由左至右</div>
                </>
              ) : (
                <div style={{ fontSize: 10.5, color: C.muted, lineHeight: 1.7 }}>
                  防守套別不對應特定輪次
                </div>
              )}
            </div>
          </div>
          <div style={{ fontSize: 11, color: C.muted, marginTop: 8, lineHeight: 1.7 }}>
            上面「模式」只是挑要編哪一組定點，第三、四行就是該模式真正用得到的套別。
            接發每種人數各一套；4人接發把不接的那兩位拖到網前即可，
            <b>3人接發目前只排開舉球與副攻，還剩 4 人在接</b>，第三個不接發的人請自行拖走。
            防守前排三點：砲中＝砲・中・<b>舉</b>；砲背＝砲・<b>舉</b>・背；砲中背＝砲・中・背（由左至右）；
            後排點按照基本輪轉順序，除非適用特殊規則。
            前排的點只要碰到網線就算那一套的攔網球員。
          </div>
          <div className="flex gap-2 mt-2">
            <button onClick={() => setAnchors(JSON.parse(JSON.stringify(DEFAULT_ANCHORS)))} style={btn}>
              還原預設（只影響這一隊）
            </button>
          </div>
          <pre style={{
            fontFamily: MONO, fontSize: 9.5, background: C.paper, border: `1px solid ${C.edge}`,
            borderRadius: 8, padding: 8, marginTop: 10, maxHeight: 150, overflow: "auto", lineHeight: 1.5,
          }}>{JSON.stringify(anchors, null, 1)}</pre>
        </div>
      )}

      {/* 輸出圖片 */}
      {pngUrl && (
        <div onClick={() => setPngUrl(null)} className="fixed inset-0 flex items-center justify-center no-print"
          style={{ background: "rgba(34,29,23,0.78)", zIndex: 60, padding: 16 }}>
          <div style={{ ...card, padding: 12, maxWidth: "94vw", maxHeight: "92vh", overflow: "auto" }}
            onClick={(e) => e.stopPropagation()}>
            {pngUrl === "error" ? (
              <div style={{ fontSize: 13, color: C.warn }}>圖片產生失敗，請重試一次。</div>
            ) : (
              <>
                <div className="flex items-center justify-between mb-2 gap-2">
                  <div style={{ fontSize: 12, color: C.muted }}>
                    手機長按圖片即可存到相簿，或直接分享到群組
                  </div>
                  <div className="flex gap-1">
                    <a href={pngUrl} download="排球輪轉表.png"
                      style={{ ...btn, background: C.ink, color: C.paper, fontWeight: 700, textDecoration: "none" }}>
                      下載
                    </a>
                    <button onClick={() => setPngUrl(null)} style={btn}>關閉</button>
                  </div>
                </div>
                <img src={pngUrl} alt="輪轉表"
                  style={{ display: "block", width: "100%", maxWidth: 900, border: `1px solid ${C.edge}`, borderRadius: 6 }} />
              </>
            )}
          </div>
        </div>
      )}

      {/* 放大 */}
      {zoom && (() => {
        const fm = form(lineup, zoom.r, zoom.scene.id);
        const viol = fm.ok && zoom.scene.id === "recv" ? checkLegal(fm.spots) : [];
        return (
          <div onClick={() => setZoom(null)} className="fixed inset-0 flex items-center justify-center"
            style={{ background: "rgba(34,29,23,0.72)", zIndex: 50, padding: 20 }}>
            <div style={{ ...card, padding: 16 }} onClick={(e) => e.stopPropagation()}>
              <div className="flex justify-between items-baseline mb-2">
                <div style={{ fontWeight: 700 }}>
                  {zoom.scene.label}
                  <span style={{ fontFamily: MONO, fontSize: 12, color: C.muted, marginLeft: 8 }}>R{zoom.r + 1}</span>
                </div>
                <button onClick={() => setZoom(null)} style={btn}>關閉</button>
              </div>
              {fm.ok && (
                <div onPointerMove={(ev) => {
                    if (!zDrag || !zRef.current) return;
                    const rect = zRef.current.getBoundingClientRect();
                    const x = ((ev.clientX - rect.left) / rect.width);
                    const y = ((((ev.clientY - rect.top) / rect.height) * VB_H) - 30) / 100;
                    setTweak(zoom.r, zoom.scene.id, zDrag, [
                      +Math.max(0.04, Math.min(0.96, x)).toFixed(3),
                      +Math.max(-0.2, Math.min(1.15, y)).toFixed(3),
                    ]);
                  }}
                  onPointerUp={() => setZDrag(null)} onPointerLeave={() => setZDrag(null)}>
                  <Court spots={fm.spots} byRole={showRole} svgRef={zRef}
                    ball={zoom.scene.ball && DEF_MAP[zoom.scene.id]} size={250} flag={viol.length > 0}
                    rowColor={zoom.scene.id !== "serve"}
                    onDown={(ev, k) => { ev.preventDefault(); setZDrag(k); }} />
                </div>
              )}
              {viol.length > 0 && (
                <div style={{ fontSize: 11, color: C.warn, marginTop: 8, lineHeight: 1.7 }}>
                  位置錯誤：{viol.join("；")}
                </div>
              )}
              <div className="flex items-center gap-2" style={{ marginTop: 6 }}>
                <span style={{ fontSize: 11, color: C.muted }}>
                  拖動球員可微調這一格的站位，只影響這一輪這一張圖
                </span>
                {hasTweak(zoom.r, zoom.scene.id) && (
                  <button onClick={() => clearTweaks(zoom.r, zoom.scene.id)}
                    style={{ ...btn, padding: "3px 8px", fontSize: 11, marginLeft: "auto", color: C.warn }}>
                    還原這張
                  </button>
                )}
              </div>
              <div style={{ fontSize: 11, color: C.muted, marginTop: 4 }}>
                紅圈＝前排舉球　深色底＝自由球員
              </div>
            </div>
          </div>
        );
      })()}
    </div>
  );
}
