import { GROUP, MODE_VARIANTS, MODE_B2, MODE_TURN, ROLE_ABBR, FRONT, BACK } from "../../foundation/constants.js";
import { SERVE_GRID, DEF_MAP, defAnchors } from "../team/anchors.js";
import { PRESETS, slotRoleAt } from "../team/team.js";

/* ============================================================
   PART 2 — 純引擎
   ============================================================ */
/* 砲中背(雙)：兩位舉球都是雙重身份——輪到前排時當副攻打，輪到後排才是舉球。
   名單上他們的位置一律是「舉球」，引擎要看的是「這一輪實際打什麼」，
   所以全檔一律用 effRole(e, pos, mode) 取角色，不要直接讀 e.role。 */
export const effRole = (e, pos, mode) =>
  (!e ? null
    : mode === MODE_TURN ? (pos === 3 ? "舉球" : MODE_TURN)
    : mode === MODE_B2 && e.role === "舉球" && FRONT.includes(pos) ? "副攻"
      : e.role);
// 前排沒有舉球 →「砲中背」；前排有副攻 →「砲背」；其餘 →「砲中」
const frontVariant = (occ, mode) =>
  mode === MODE_TURN ? "A" : !FRONT.some((p) => effRole(occ[p], p, mode) === "舉球") ? "B"
    : FRONT.some((p) => effRole(occ[p], p, mode) === "副攻") ? "A" : "M";
const PIN_SLOT = { L: "BL", C: "BC", R: "BR" };
export const PIN_NAME = { L: "守左", C: "守中", R: "守右" };
// 前排的點只要圓圈碰得到網線（半徑 9／100），就視為那一套的攔網球員
export const NET_TOUCH = 0.09;
// 防守頁畫記號時，筆畫本身要碰到網線（y=0）才算攔網——只看整筆最高的那個點。
// 這是容許的手誤：畫到 y 還差一點點也認。覺得太鬆或太緊就改這個數字
export const NET_TOUCH_INK = 0.02;
export const FRONT_SLOTS = ["FL", "FC", "FR"];
const ATTACK_LINE = 1 / 3;
export const showsReach = (scene) => scene === "recv" || !!DEF_MAP[scene];
export const takesBall = (s) => (s.recv ? s.recv === "pass" && s.xy[1] > ATTACK_LINE : s.xy[1] > NET_TOUCH);

// 後排三格分配，三層優先序：
// ① 個人指定的格子 → ② 依基本輪轉順序遞補
// 同一格若兩人搶，先輪到的人（5→6→1）取得，另一人往下一層遞補；三格必定填滿
/* 後排防守位置有三種模式：
   def    預設   ── 依隊伍模式查 MODE_BACK_ROLE（沒選模式時用 DEFAULT_BACK_ROLE）
   none   不指定 ── 全部依基本輪轉順序
   custom 特     ── 逐人指定，撞格的輪次由使用者用 pri 排除
   pri：{ "輪次:格子": 球員id } */
// 沒選過模式時的後備表（也留著給舊資料裡的「自由」位置）
const DEFAULT_BACK_ROLE = { 大砲: "C", 攔中: "L", 副攻: "L", 舉球: "R", 自由: "L" };
// 「預設」後排守位：每個模式各一張表（位置 → 格子）
const MODE_BACK_ROLE = {
  "砲中(雙)": { 攔中: "L", 大砲: "C", 舉球: "R" },
  "中砲(雙)": { 攔中: "L", 大砲: "C", 舉球: "R" },
  "砲背(雙)": { 副攻: "L", 大砲: "C", 舉球: "R" },
  "砲中背(雙)": { 攔中: "L", 大砲: "C", 舉球: "R" },
  單舉: { 攔中: "L", 大砲: "C", 舉球: "R", 副攻: "R" },
  [MODE_TURN]: {},
};
const backRoleTable = (teamMode) => MODE_BACK_ROLE[teamMode] || DEFAULT_BACK_ROLE;
const LIBERO_BACK = "L"; // 自由球員替上場時守左
const backWant = (e, pos, serve, mode, teamMode) => {
  if (!e || mode === "none") return null;
  if (mode === "custom") return e.back || null;
  if (e.libero && !(serve && pos === 1)) return LIBERO_BACK; // 這一格其實是自由球員
  return backRoleTable(teamMode)[effRole(e, pos, teamMode)] || null;
};

// 「預設」那段說明文字，跟著模式走（沒選模式就照後備表講）
const SIDE_TEXT = { L: "左邊", C: "中間", R: "右邊" };
export const KEEP_ZONE_TEXT = "後排不換位，站哪裡就守哪裡：5 號位守左邊、6 號位守中間、1 號位守右邊。";
export const backRuleText = (teamMode) => {
  if (teamMode === MODE_TURN) return `${KEEP_ZONE_TEXT}自由球員上場時守${SIDE_TEXT[LIBERO_BACK]}。`;
  const table = backRoleTable(teamMode);
  const list = Object.keys(table).filter((r) => r !== "自由").map((r) => `${r}守${SIDE_TEXT[table[r]]}`);
  return `輪到後排時會自動換位：${list.join("、")}。自由球員上場時守${SIDE_TEXT[LIBERO_BACK]}。`;
};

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
    const occ = oneLibero(occupancy(lineup, r), false);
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
const slotEntry = (pos, role) => ({ id: `slot-${pos}`, name: null, role, placeholder: true });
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

export const setterPos = (occ, mode) =>
  [...FRONT, ...BACK].find((p) => effRole(occ[p], p, mode) === "舉球") ?? null;

// 位置簡寫的編號：同位置有兩人時標 1／2（砲1／砲2）。
// 砲中背(雙)的兩位舉球不編號——他們一前一後，簡寫本來就會是「背」與「舉」
/* 某一輪的位置簡寫（id → 「砲」「砲1」…）。
   砲中背(雙)的舉球在前排是副攻、在後排是舉球，同一個人不同輪次標籤會變，
   所以要逐輪算：先用 effRole 取這一輪每個號位的有效位置，
   再在「同一個有效位置」的人之間編號。編號依 court 順序，六輪都不會跳號；
   一輪裡只有一個人的位置（例如砲中背(雙)的 1 背 1 舉）就不編號。 */
export function roleTagsAt(lineup, r, teamMode) {
  const occ = occupancy(lineup, r);
  if (teamMode === MODE_TURN) {
    return Object.fromEntries(lineup.map((e, i) => [e, i]).filter(([e]) => e)
      .map(([e, i]) => [e.id, occ[3] && occ[3].id === e.id ? "舉" : `輪${i + 1}`]));
  }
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

function frontByRole(occ, set, mode) {
  if (mode === MODE_TURN) {
    return { spots: [[4, "FL"], [3, "FC"], [2, "FR"]].map(([pos, slot]) => ({ pos, e: occ[pos], xy: set[slot], slot })) };
  }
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
const liberoIn = (e, pos, keepServer) => !!(e && e.libero) && BACK.includes(pos) && !(keepServer && pos === 1);

const oneLibero = (occ, keepServer) => {
  const [, ...extra] = BACK.filter((p) => liberoIn(occ[p], p, keepServer));
  return extra.reduce((o, p) => ({ ...o, [p]: { ...o[p], libero: false } }), occ);
};
export const liberoClash = (court) => {
  const on = court.map((e, i) => [e, i]).filter(([e]) => e && e.libero);
  for (const [a, i] of on) for (const [b, j] of on) if (j > i && j - i !== 3) return [a, b];
  return null;
};

export const onCourt = (lineup, r, weServe) => {
  const occ = oneLibero(occupancy(lineup, r), weServe);
  return [4, 3, 2, 5, 6, 1].map((pos) => ({ pos, e: occ[pos], lib: liberoIn(occ[pos], pos, weServe) }));
};

// 站位解析：{ok, spots:[{pos, e, xy, lib}]} 或 {ok:false, reason}
export function formation(lineup, r, sceneId, A, recvMode, pri, backMode, weServe, ovBack, teamMode) {
  if (lineup.length !== 6 || lineup.some((e) => !e)) return { ok: false, reason: "有格子還沒排位置" };
  let occ = occupancy(lineup, r);

  if (sceneId === "recv") {
    occ = oneLibero(occ, false);
    // 前排剛好一個舉球就用他的號位；舉球在後排時（單舉、砲中背(雙)）改用全場唯一那位
    const fs = FRONT.filter((p) => effRole(occ[p], p, teamMode) === "舉球");
    const all = [1, 2, 3, 4, 5, 6].filter((p) => effRole(occ[p], p, teamMode) === "舉球");
    const sp = fs.length === 1 ? fs[0] : all.length === 1 ? all[0] : null;
    if (!sp) return { ok: false, reason: fs.length ? `前排舉球 ${fs.length} 人` : `全場舉球 ${all.length} 人` };
    const set = (A.recv[recvMode || "R5"] || A.recv.R5)["P" + sp];
    if (!set) return { ok: false, reason: `沒有「舉球在${sp}號位」的定點` };
    return {
      ok: true,
      spots: [1, 2, 3, 4, 5, 6].map((p) => ({ pos: p, e: occ[p], xy: set[p], lib: liberoIn(occ[p], p, false), recv: p === sp ? "set" : "pass" })),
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
  occ = oneLibero(occ, keepServer);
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
  spots.forEach((s) => { at[s.pos] = s.xy; who[s.pos] = (s.lib && s.libName) || (s.e && (s.e.name || ROLE_ABBR[s.e.role])) || "？"; });
  const bad = [];
  const nm = (p) => `${who[p]}（${p}號位）`;
  const fb = (f, b) => { if (at[f][1] >= at[b][1]) bad.push(`${nm(f)} 站得比 ${nm(b)} 還後面`); };
  fb(4, 5); fb(3, 6); fb(2, 1);
  const lr = (l, r) => { if (at[l][0] >= at[r][0]) bad.push(`${nm(l)} 站得比 ${nm(r)} 還右邊`); };
  lr(4, 3); lr(3, 2); lr(5, 6); lr(6, 1);
  return bad;
}
export const SCENES = [
  { id: "serve", label: "發球" },
  { id: "recv", label: "接發" },
  { id: "d3", label: "副攻攻擊", ball: true }, // DEF_MAP.d3 = L（對方從我方左側來）
  { id: "d2", label: "中間攻擊", ball: true },
  { id: "d1", label: "大砲攻擊", ball: true },
];
// 一鍵套用的位置順序，依號位 1→6（對角自動成立：1↔4、2↔5、3↔6）
// 某套接發（舉球站 sp 號位）在該模式下，每個號位是誰的位置
export const recvZoneLabels = (mode, sp) => {
  if (mode === MODE_TURN) return { 1: "1", 2: "2", 3: "舉", 4: "4", 5: "5", 6: "6" };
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

// 三套防守定點的名稱（前排三點的排法）
export const DEF_VAR_NAME = { M: "砲中", A: "砲背", B: "砲中背" };
// 每個模式的接發要編哪些號位（舉球會站到的位置）；防守看 MODE_VARIANTS
export const MODE_RECV_POS = {
  "砲中(雙)": [2, 3, 4],
  "中砲(雙)": [2, 3, 4],
  "砲背(雙)": [2, 3, 4],
  [MODE_B2]: [1, 5, 6],          // 舉球永遠在後排
  單舉: [1, 2, 3, 4, 5, 6],      // 六輪各站一個號位
  [MODE_TURN]: [3],
};
// 定點頁那一排按鈕的 key（切模式時用來判斷目前這一套還在不在）
export const anchorSetKeys = (mode, rm) => [
  ...(MODE_RECV_POS[mode] || [2, 3, 4]).map((q) => `recv.${rm}.P${q}`),
  ...(MODE_VARIANTS[mode] || ["M"]).flatMap((v) => ["L", "C", "R"].map((d) => `def.${mode}.${v}.${d}`)),
];
