/* ============================================================
   比賽追蹤：純狀態轉移，與畫面無關
   一局 25 分，24 平之後要領先 2 分。
   輪轉只在 side-out 發生：我方在「沒有發球權」的狀態下得分才轉一格。
   ============================================================ */

export const END_LABEL = {
  ace: "Ace", oppMiss: "對方失誤", atkPoint: "攻擊得分", blockPoint: "攔網得分",
  serveMiss: "發球失誤", recvMiss: "接發失誤", defMiss: "防守失誤", atkMiss: "攻擊失誤",
  usKill: "我們打下的", usUnsure: "不知道怎麼得的", usGift: "我們能改", themKill: "難球", themUnsure: "不知道怎麼丟的",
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

const SET_TARGET = 25;
const setWinner = (us, them, target = SET_TARGET) => {
  const done = (a, b) => a >= target && a - b >= 2;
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

  if (act.page === "quick") {
    if (m.serving) n.serveCount = m.serveCount + 1;
    n.serverId = m.serving ? act.serverId || null : null;
    if (act.won) winRally(); else loseRally();
    endRally(act.won, act.kind);
    n.page = "quick";
  } else if (act.page === "serve") {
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
  n.winner = setWinner(n.us, n.them, m.target || SET_TARGET);
  if (n.winner) n.page = "done";
  return n;
}

export const inRally = (m) => m.input !== "quick" && ["def", "atk"].includes(m.page);

export const replay = (m, rallies, serverAt, weServe) => {
  const start = weServe === undefined ? (m.rallies.length ? m.rallies[0].serving : m.serving) : weServe;
  let us = 0, them = 0, rot = 0, serving = start, count = 0;
  const done = rallies.map((ra, i) => {
    const same = ra.rot === rot && ra.serving === serving;
    const before = m.input === "quick" || !serving || ra.end === "serveMiss" ? count : count + 1;
    const row = { ...ra, rot, serving, serverId: !serving ? null : (same && ra.serverId) || serverAt(rot, i, m), serveCount: before };
    if (ra.won) {
      us += 1;
      if (serving) count += 1;
      else { rot = (rot + 1) % 6; serving = true; count = 0; }
    } else {
      them += 1;
      serving = false;
      count = 0;
    }
    return row;
  });
  const winner = setWinner(us, them, m.target || SET_TARGET);
  return {
    ...m, us, them, rot, serving, serveCount: count, serverId: null, winner, rallies: done,
    page: winner ? "done" : m.input === "quick" ? "quick" : serving ? "serve" : "recv",
    marks: [], touched: 0, touchers: [], blockBy: null, atkSkip: 0, ovBack: null,
  };
};
