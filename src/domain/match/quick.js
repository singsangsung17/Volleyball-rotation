import { applyAction, inRally, replay, END_LABEL } from "./match.js";
import { idsOf, shiftSubs } from "./court.js";

export const TEAM = "__team";

export const QUICK = {
  usKill: { won: true, label: "我們打下的", ask: "誰打下的？" },
  oppMiss: { won: true, label: "撿到", ask: null },
  usUnsure: { won: true, label: "不知道怎麼得的", ask: null },
  usGift: { won: false, label: "我們能改", ask: "誰失誤？" },
  themKill: { won: false, label: "難球", ask: "在誰那裡丟的？" },
  themUnsure: { won: false, label: "不知道怎麼丟的", ask: null },
};
export const QUICK_WIN = ["usKill", "oppMiss", "usUnsure"];
export const QUICK_LOSE = ["themKill", "usGift", "themUnsure"];

const GROUP_OF = {
  usKill: "usKill", ace: "usKill", atkPoint: "usKill", blockPoint: "usKill",
  oppMiss: "oppMiss",
  usGift: "usGift", serveMiss: "usGift", atkMiss: "usGift", netTouch: "usGift", overLine: "usGift",
  themKill: "themKill", recvMiss: "themKill", defMiss: "themKill", blockOut: "themKill", blockMiss: "themKill",
};
export const groupOf = (ra) => GROUP_OF[ra.end] || (ra.won ? "usUnsure" : "themUnsure");

export const whoOf = (ra) => {
  if (ra.who) return ra.who;
  if (["ace", "serveMiss"].includes(ra.end)) return ra.serverId || null;
  if (["blockPoint", "blockOut", "blockMiss", "netTouch", "overLine"].includes(ra.end)) return ra.blockBy || null;
  if (["atkPoint", "atkMiss", "recvMiss", "defMiss"].includes(ra.end)) {
    const mk = (ra.marks || []).slice(-1)[0];
    return (mk && mk.playerId) || null;
  }
  return null;
};

export const recordQuick = (m, end, serverId, at = Date.now()) => applyAction(m, { page: "quick", kind: end, won: QUICK[end].won, serverId, at });

export const HOW = { serve: "發球", recv: "接發", atk: "攻擊", set: "舉球", blk: "攔網觸網", call: "沒喊到" };
const HOW_ASK = { recv: "接發失誤，是誰？", atk: "攻擊失誤，是誰？", set: "舉球失誤，是誰？", blk: "攔網觸網，是誰？", call: "沒喊到，是誰？" };
export const howChoices = (ra) => Object.entries(HOW).filter(([k]) => k !== (ra.serving ? "recv" : "serve"));
export const askOf = (ra) => HOW_ASK[ra.how] || QUICK[ra.end].ask;
export const fixedFirst = (ra) => ra.how === "serve" || ra.how === "recv";

const settle = (ra) => {
  if (!fixedFirst(ra)) return ra;
  if ((ra.how === "serve") !== !!ra.serving) return { ...ra, how: "none" };
  if (ra.how === "recv" && ra.who === undefined) return ra;
  const next = { ...ra, first: "miss" };
  delete next.firstBy;
  if (ra.how === "serve") next.who = ra.serverId || null;
  else if (ra.who && ra.who !== TEAM) next.firstBy = ra.who;
  return next;
};
const patchLast = (m, patch) => ({
  ...m, rallies: m.rallies.map((ra, i) => (i === m.rallies.length - 1 ? settle({ ...ra, ...patch }) : ra)),
});
export const nameLast = (m, who) => patchLast(m, { who });
export const howLast = (m, how) => patchLast(m, { how });

export const SERVE_FIRST = { ace: "直接得分", good: "破壞一傳", plain: "沒破壞", miss: "發球失誤" };
export const RECEIVE_FIRST = { good: "到位", plain: "不到位", miss: "沒接起來" };
export const firstChoices = (ra) => {
  const words = ra.serving ? SERVE_FIRST : RECEIVE_FIRST;
  const later = ["atk", "set", "blk"].includes(ra.how) || (ra.serving && ra.how === "call");
  const byServer = !ra.serving || !ra.who || ra.who === ra.serverId;
  return Object.keys(words)
    .filter((k) => (k !== "ace" || (ra.won && byServer))
      && (k !== "miss" || (!ra.won && !later && byServer && !(ra.serving && ra.end === "themKill")))).map((k) => [k, words[k]]);
};
export const markFirst = (m, first, firstBy = null) => ({
  ...m, rallies: m.rallies.map((ra, i) => (i === m.rallies.length - 1 ? { ...ra, first, ...(firstBy ? { firstBy } : {}) } : ra)),
});

export const needsName = (ra) => ra.who === undefined && !!QUICK[ra.end] && !!QUICK[ra.end].ask;

export const turnText = (m, server) => {
  const last = m.rallies[m.rallies.length - 1];
  const who = last.won ? "我們得分" : "對方得分";
  if (m.winner) return `${who}，這一局打完了`;
  if (!last.won) return last.serving ? `${who}，換對方發球` : `${who}，對方繼續發球`;
  return last.serving ? `${who}，${server}繼續發球` : `${who}，轉一格，換${server}發球`;
};

export const waitingFor = (ra) => {
  if (!ra) return null;
  if (needsName(ra)) return ra.end === "usGift" && ra.how === undefined ? "how" : "who";
  return ra.first === undefined ? "first" : null;
};

const rebuild = (m, rallies, serverAt, weServe) => {
  const out = replay(m, rallies, serverAt, weServe);
  if (m.input !== "quick") return out;
  return {
    ...out, rallies: out.rallies.map((was, i) => {
      const ra = settle(was);
      if (ra.first === undefined || ra.first === "none") return ra;
      if (rallies[i].serving === ra.serving && firstChoices(ra).some(([k]) => k === ra.first)) return ra;
      const next = { ...ra, first: "none" };
      delete next.firstBy;
      return next;
    }),
  };
};

export const changeRally = (m, i, patch, serverAt) => rebuild(m, m.rallies.map((ra, j) => {
  if (j !== i) return ra;
  if (!patch.end) {
    const next = { ...ra, ...patch };
    if (!next.firstBy) delete next.firstBy;
    return next;
  }
  const next = { ...ra, end: patch.end, won: QUICK[patch.end].won, marks: [], touched: 0, touchers: [], blockBy: null, atkSkip: 0 };
  delete next.how;
  if (!QUICK[patch.end].ask) delete next.who;
  else next.who = ra.who && !(ra.who === TEAM && patch.end !== "usGift") ? ra.who : null;
  return next;
}), serverAt);

export const starRally = (rallies, i) => rallies.map((ra, j) => {
  if (j !== i) return ra;
  const next = { ...ra, star: true };
  if (ra.star) delete next.star;
  return next;
});
export const keepStars = (back, now) => ({
  ...back, rallies: back.rallies.map((ra, i) => {
    const same = now.rallies[i];
    return same && same.at === ra.at && same.end === ra.end && !same.star !== !ra.star ? starRally([ra], 0)[0] : ra;
  }),
});

export const dropRally = (m, i, serverAt) => rebuild(shiftSubs(m, i, -1), m.rallies.filter((_, j) => j !== i), serverAt);

export const addRally = (m, i, end, serverAt) => {
  const near = m.rallies[i - 1] || m.rallies[i] || {};
  const extra = near.clip ? { clip: near.clip, sec: near.sec } : {};
  const ra = {
    rot: 0, serving: null, serverId: null, serveCount: 0, marks: [], won: QUICK[end].won, end, at: near.at || null,
    touched: 0, touchers: [], blockBy: null, atkSkip: 0, ...(m.input === "quick" ? { first: "none" } : {}), ...(QUICK[end].ask ? { who: null } : {}), ...extra,
  };
  return rebuild(shiftSubs(m, i, 1), [...m.rallies.slice(0, i), ra, ...m.rallies.slice(i)], serverAt);
};

export const flipServe = (m, serverAt) => rebuild(m, m.rallies, serverAt, !(m.rallies.length ? m.rallies[0].serving : m.serving));

export const stepBack = (m, serverAt) => {
  if (!m || (!m.rallies.length && !inRally(m) && !(m.subs || []).length)) return null;
  if (inRally(m)) return { label: "這一球", run: () => replay(m, m.rallies, serverAt) };
  if (m.subs && m.subs.some((s) => s.at === m.rallies.length)) return { label: "換人", run: () => ({ ...m, subs: m.subs.slice(0, -1) }) };
  const at = m.rallies.length - 1;
  const last = m.rallies[at];
  const without = (key) => ({ ...m, rallies: m.rallies.map((ra, i) => (i === at ? Object.fromEntries(Object.entries(ra).filter(([k]) => !key.includes(k))) : ra)) });
  if (m.input === "quick" && last.how === "serve") return { label: "發球失誤", run: () => without(["how", "who", "first", "firstBy"]) };
  if (m.input === "quick" && last.how === "recv" && last.who !== undefined) return { label: "點名字", run: () => without(["who", "first", "firstBy"]) };
  if (m.input === "quick" && last.first !== undefined) return { label: "第一球", run: () => without(["first", "firstBy"]) };
  if (m.input === "quick" && last.who !== undefined) return { label: "點名字", run: () => without(["who"]) };
  if (m.input === "quick" && last.how !== undefined) return { label: "怎麼失誤的", run: () => without(["how"]) };
  return { label: m.input === "quick" && QUICK[last.end] ? QUICK[last.end].label : END_LABEL[last.end] || "上一球", run: () => replay(m, m.rallies.slice(0, -1), serverAt) };
};

export const reopenSet = (x, serverAt) => replay({
  name: x.name, gameId: x.gameId, setNo: x.setNo, input: x.input, target: x.target, teamId: x.teamId,
  ...(x.video ? { video: x.video } : {}), startedAt: x.startedAt, court: x.court, setters: x.setters,
  ...(x.subs ? { subs: x.subs } : {}), ...(x.libs ? { libs: x.libs, liberoId: x.liberoId } : {}),
  ...(x.squad ? { squad: x.squad, practice: x.practice, worn: x.worn } : {}), ...(x.vs ? { vs: x.vs, round: x.round } : {}), ...(x.split ? { split: true } : {}),
  serving: true, rallies: x.rallies,
}, x.rallies, serverAt);

export const summaryOf = (rallies) => {
  const groups = { usKill: [], oppMiss: [], usUnsure: [], usGift: [], themKill: [], themUnsure: [] };
  const rots = Array.from({ length: 6 }, () => ({ won: 0, lost: 0 }));
  const players = {};
  rallies.forEach((ra, i) => {
    const g = groupOf(ra);
    groups[g].push(i);
    rots[ra.rot][ra.won ? "won" : "lost"] += 1;
    if (!["usKill", "usGift", "themKill"].includes(g)) return;
    const id = whoOf(ra) || "__none";
    players[id] = players[id] || { usKill: [], usGift: [], themKill: [] };
    players[id][g].push(i);
  });
  const us = rallies.filter((ra) => ra.won).length;
  return { groups, rots, players, us, them: rallies.length - us, total: rallies.length };
};

export const playerRecord = (id, sets) => {
  const tally = (list) => {
    const p = summaryOf(list.flatMap((x) => x.rallies || [])).players[id] || { usKill: [], usGift: [], themKill: [] };
    const [kill, gift, lost] = [p.usKill.length, p.usGift.length, p.themKill.length];
    return { sets: list.length, kill, gift, net: kill - gift, lost };
  };
  const mine = sets.filter((x) => idsOf(x).includes(id) || x.liberoId === id || summaryOf(x.rallies || []).players[id]);
  const byGame = [...new Set(mine.map((x) => x.gameId))]
    .map((gameId) => ({ gameId, ...tally(mine.filter((x) => x.gameId === gameId)) }));
  return { total: tally(mine), games: byGame };
};

export const rankPlayers = (roster, sets) => {
  const { players } = summaryOf(sets.flatMap((x) => x.rallies || []));
  const of = (e) => {
    const p = players[e.id];
    return p ? { seen: 1, net: p.usKill.length - p.usGift.length, kill: p.usKill.length } : { seen: 0, net: 0, kill: 0 };
  };
  return roster.map((e) => ({ e, ...of(e) }))
    .sort((a, b) => b.seen - a.seen || b.net - a.net || b.kill - a.kill)
    .map((x) => x.e);
};

export const conclusionOf = (s) => {
  if (!s.total) return "";
  const { usGift, themKill, themUnsure } = s.groups;
  const lost = s.them;
  if (!lost) return "這個範圍沒有失分。";
  const known = lost - themUnsure.length;
  if (known * 2 < lost) return `失 ${lost} 分，超過一半不知道怎麼丟的，還看不出原因。`;
  const main = usGift.length === themKill.length
    ? `我們能改的和難球一樣多，各 ${usGift.length} 分。`
    : usGift.length > themKill.length
      ? `失分最多的是我們能改的：失 ${lost} 分，其中 ${usGift.length} 分是我們能改的。`
      : `失分最多的是難球：失 ${lost} 分，其中 ${themKill.length} 分是難球。`;
  const gap = s.rots.map((r, i) => ({ r: i + 1, d: r.lost - r.won })).sort((a, b) => b.d - a.d)[0];
  return gap.d > 0 ? `${main}第 ${gap.r} 輪輸最多，淨輸 ${gap.d} 分。` : main;
};

