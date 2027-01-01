import { applyAction, replay } from "./match.js";
import { groupOf, firstChoices, whoOf, SERVE_FIRST, RECEIVE_FIRST } from "./quick.js";

const keys = (o) => Object.entries(o);
export const PARTS = {
  recv: { label: "接發", tip: "對方發球時記誰接、接得怎麼樣；我們發球時記對方的一傳。", kinds: keys(RECEIVE_FIRST), serve: keys(SERVE_FIRST) },
  atk: { label: "攻擊", tip: "每一次攻擊都記：打下、過網沒得分、失誤。", kinds: [["v", "打下"], ["o", "過網"], ["x", "失誤"]] },
  blk: { label: "攔網", tip: "碰到球才記：攔下得分、碰到、失誤。", kinds: [["v", "攔下得分"], ["o", "碰到"], ["x", "失誤"]] },
};
const ENDS = { ace: true, miss: false, v: true, x: false };

export const isPart = (x) => x.input === "part";
const nextWon = (m) => (m.follow ? m.follow[m.rallies.length] : undefined);
export const partDone = (m) => !!m.winner || (!!m.follow && m.rallies.length >= m.follow.length);
export const choicesOf = (m) => {
  const won = nextWon(m);
  return (m.part === "recv" && m.serving ? PARTS.recv.serve : PARTS[m.part].kinds).filter(([k]) => won === undefined || !(k in ENDS) || ENDS[k] === won);
};
export const noteLabel = (part, n) => ((n.serve ? PARTS.recv.serve : PARTS[part].kinds).find(([k]) => k === n.kind) || [])[1] || "";

export const endBall = (m, won, serverId = null, at = Date.now()) => {
  const next = applyAction(m, { page: "quick", kind: won ? "usUnsure" : "themUnsure", won, serverId, at });
  const last = next.rallies.length - 1;
  return { ...next, notes: [], rallies: next.rallies.map((ra, i) => (i === last ? { ...ra, notes: m.notes || [] } : ra)) };
};

export const followed = nextWon;
export const noteBall = (m, note, serverId = null, at = Date.now()) => {
  const next = { ...m, notes: m.part === "recv" ? [note] : [...(m.notes || []), note] };
  return note.kind in ENDS ? endBall(next, ENDS[note.kind], serverId, at) : next;
};

export const stepBackPart = (m, serverAt) => {
  if ((m.notes || []).length) return { label: "剛剛按的", run: () => ({ ...m, notes: m.notes.slice(0, -1) }) };
  if (!m.follow && (m.subs || []).some((s) => s.at === m.rallies.length)) return { label: "換人", run: () => ({ ...m, subs: m.subs.slice(0, -1) }) };
  const last = m.rallies[m.rallies.length - 1];
  if (!last) return null;
  return { label: "上一球", run: () => ({ ...replay(m, m.rallies.slice(0, -1), serverAt), notes: (last.notes || []).filter((n) => !(n.kind in ENDS)) }) };
};

const score = (balls) => { const us = balls.filter((b) => b.won).length; return { us, them: balls.length - us }; };
export const savePart = (m) => {
  const balls = m.rallies.map((ra) => ({ won: ra.won, at: ra.at || null, list: ra.notes || [] }));
  return { input: "part", part: m.part, ...(m.follow ? { follow: m.follow } : {}), serving: m.rallies.length ? m.rallies[0].serving : m.serving, balls, rallies: [], ...score(balls) };
};
export const patchBalls = (x, balls) => ({ ...x, balls, ...score(balls) });

export const openPart = (x, serverAt) => ({
  ...replay({
    name: x.name, gameId: x.gameId, setNo: x.setNo, input: "part", part: x.part, ...(x.follow ? { follow: x.follow } : {}), target: x.target, teamId: x.teamId, startedAt: x.startedAt,
    ...(x.video ? { video: x.video } : {}), court: x.court, setters: x.setters, ...(x.subs ? { subs: x.subs } : {}), ...(x.libs ? { libs: x.libs, liberoId: x.liberoId } : {}),
    ...(x.squad ? { squad: x.squad, practice: x.practice, worn: x.worn } : {}), ...(x.vs ? { vs: x.vs, round: x.round } : {}), serving: x.serving,
  }, x.balls.map((b) => ({ rot: 0, serving: null, serverId: null, serveCount: 0, marks: [], won: b.won, end: b.won ? "usUnsure" : "themUnsure", at: b.at, touched: 0, touchers: [], blockBy: null, atkSkip: 0, notes: b.list })), serverAt, x.serving),
  notes: [],
});

const sameSet = (a, b) => a.teamId === b.teamId && a.gameId === b.gameId && a.setNo === b.setNo && (a.squad || 0) === (b.squad || 0);
export const mainOf = (part, counted) => counted.find((x) => !isPart(x) && sameSet(x, part)) || null;

export const matchedBalls = (main, part, balls = part.balls) => {
  if (!main || !main.rallies.length || (part.part === "recv" && main.rallies[0].serving !== part.serving)) return 0;
  let n = 0;
  while (n < balls.length && n < main.rallies.length && balls[n].won === main.rallies[n].won) n += 1;
  return n;
};

export const repairsOf = (main, part) => {
  const n = matchedBalls(main, part);
  if (!main || n >= part.balls.length) return [];
  const { balls } = part;
  const want = main.rallies[n];
  const out = [];
  if (want) {
    out.push({ key: "add", label: `第 ${n + 1} 球漏記了，補上`, balls: [...balls.slice(0, n), { won: want.won, at: null, list: [] }, ...balls.slice(n)] });
    out.push({ key: "flip", label: `第 ${n + 1} 球得分的人按反了，改過來`, balls: balls.map((b, i) => (i === n ? { ...b, won: want.won, list: b.list.filter((x) => !(x.kind in ENDS)) } : b)) });
  }
  out.push({ key: "drop", label: `第 ${n + 1} 球多記了，拿掉`, balls: balls.filter((_, i) => i !== n) });
  return out.map((x) => ({ ...x, upTo: matchedBalls(main, part, x.balls) })).filter((x) => x.upTo > n || !want)
    .sort((a, b) => b.upTo - a.upTo);
};

const firstOf = (ra, n) => {
  if (!n || (ra.first !== undefined && ra.first !== "none") || !!n.serve !== !!ra.serving) return ra;
  if (!firstChoices(ra).some(([k]) => k === n.kind)) return ra;
  return { ...ra, first: n.kind, ...(ra.serving ? {} : { firstBy: n.who }) };
};
const named = (ra, won, end, who) => {
  if (ra.won !== won) return ra;
  const g = groupOf(ra);
  const open = g === (won ? "usUnsure" : "themUnsure");
  if (!open && g !== (won ? "usKill" : "usGift")) return ra;
  const had = whoOf(ra);
  if (had && had !== who) return ra;
  return { ...ra, end: open || end === "blockPoint" ? end : ra.end, who };
};

const fill = (ra, i, by) => {
  const at = (k) => (by[k] && i < by[k].upTo ? by[k].part.balls[i].list : []);
  let next = ra;
  [...at("blk").map((n) => ["blk", n]), ...at("atk").map((n) => ["atk", n])].forEach(([src, n]) => {
    next = { ...next, marks: [...(next.marks || []), { src, kind: n.kind, playerId: n.who }] };
    if (n.kind === "v") next = named(next, true, src === "blk" ? "blockPoint" : "usKill", n.who);
    if (n.kind === "x") next = named(next, false, "usGift", n.who);
  });
  const [r] = at("recv");
  if (r && r.serve && r.kind === "ace") next = named(next, true, "usKill", ra.serverId);
  if (r && r.serve && r.kind === "miss") next = named(next, false, "usGift", ra.serverId);
  return firstOf(next, r);
};

export const bestPart = (sets, x, part) => sets.filter((p) => isPart(p) && p.part === part && sameSet(p, x))
  .sort((a, b) => b.balls.length - a.balls.length || (a.startedAt || 0) - (b.startedAt || 0))[0] || null;

export const joinParts = (sets) => {
  if (!sets.some(isPart)) return sets;
  return sets.map((x) => {
    if (isPart(x)) return { ...x, gameId: null, teamId: null };
    if (x.input !== "quick") return x;
    const by = {};
    Object.keys(PARTS).forEach((k) => {
      const part = bestPart(sets, x, k);
      const upTo = part ? matchedBalls(x, part) : 0;
      if (upTo) by[k] = { part, upTo };
    });
    return Object.keys(by).length ? { ...x, rallies: x.rallies.map((ra, i) => fill(ra, i, by)) } : x;
  });
};

export const tallyOf = (part) => {
  const out = {};
  part.balls.forEach((b) => b.list.forEach((n) => {
    const id = `${n.serve ? "s" : "p"}:${n.who || ""}`;
    const row = (out[id] = out[id] || { id: n.who || null, serve: !!n.serve, n: 0, kinds: {} });
    row.n += 1;
    row.kinds[n.kind] = (row.kinds[n.kind] || 0) + 1;
  }));
  return Object.values(out).sort((a, b) => a.serve - b.serve || b.n - a.n);
};
