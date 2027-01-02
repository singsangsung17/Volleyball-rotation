import { summaryOf, groupOf, whoOf } from "./quick.js";
import { courtAt, idsOf, playingAt, settersAt } from "./court.js";

export const REACH_RADIUS = { 1: 11, 2: 22, 3: 27 };
export const LIBERO_STEPS = 2;
const ratio = (part, total) => ({ part, total, pct: total ? Math.round((part / total) * 100) : null });
const NOT_SET = ["ace", "blockPoint"];

const drawn = (sets) => sets.filter((x) => x.input !== "quick").flatMap((x) => x.rallies || []);
const quickFirst = (sets, serving) => sets.filter((x) => x.input === "quick").flatMap((x) => x.rallies || [])
  .filter((ra) => ra.serving === serving && ra.first && ra.first !== "none");
const marksOf = (rallies, src, id) => rallies.flatMap((ra) => (ra.marks || []).filter((m) => m.src === src && m.playerId === id));

export const serveOf = (id, sets) => {
  const mine = drawn(sets).filter((ra) => ra.serving && ra.serverId === id);
  const quick = quickFirst(sets, true).filter((ra) => ra.serverId === id);
  const n = (end, first) => mine.filter((ra) => ra.end === end).length + quick.filter((ra) => ra.first === first).length;
  const total = mine.length + quick.length;
  return {
    ok: ratio(total - n("serveMiss", "miss"), total),
    point: ratio(n("ace", "ace"), total),
    good: ratio(quick.filter((ra) => ["ace", "good"].includes(ra.first)).length, quick.length),
  };
};

export const receiveOf = (id, sets) => {
  const mine = marksOf(drawn(sets), "recv", id);
  const quick = quickFirst(sets, false).filter((ra) => ra.firstBy === id);
  const n = (first) => quick.filter((ra) => ra.first === first).length;
  return {
    good: ratio(n("good"), quick.length),
    miss: ratio(mine.filter((m) => m.kind === "x").length + n("miss"), mine.length + quick.length),
  };
};

const LATE = 3;
export const lateMiss = (id, sets) => {
  const by = {};
  sets.forEach((x) => { const k = x.gameId || `s${x.startedAt || x.at || 0}`; by[k] = [...(by[k] || []), x]; });
  const at = (list) => Math.max(...list.map((x) => x.startedAt || x.at || 0));
  const late = Object.values(by).sort((a, b) => at(b) - at(a)).map((list) => receiveOf(id, list).miss).filter((x) => x.total).slice(0, LATE);
  return { part: late.reduce((n, x) => n + x.part, 0), total: late.reduce((n, x) => n + x.total, 0), games: late.length };
};

export const spikeOf = (id, sets) => {
  const mine = marksOf(sets.flatMap((x) => x.rallies || []), "atk", id);
  const n = (kind) => mine.filter((m) => m.kind === kind).length;
  return { point: ratio(n("v"), mine.length), miss: ratio(n("x"), mine.length) };
};

const killerOf = (ra) =>
  (groupOf(ra) === "usKill" && !NOT_SET.includes(ra.end) && ra.first !== "ace" ? whoOf(ra) : null);

const floors = new WeakMap();
const floorOf = (x) => {
  if (!floors.has(x)) {
    floors.set(x, (x.rallies || []).map((ra, i) => {
      const on = new Set(playingAt(x, i));
      const killer = killerOf(ra);
      if (killer && courtAt(x, i).includes(killer)) on.add(killer);
      return on;
    }));
  }
  return floors.get(x);
};

export const spikeRateOf = (id, sets) => {
  const mine = sets.filter((x) => idsOf(x).includes(id)).flatMap((x) => (x.rallies || []).filter((_, i) => floorOf(x)[i].has(id)));
  return ratio(mine.filter((ra) => killerOf(ra) === id).length, mine.length);
};

const pairs = (sets) => {
  const out = {};
  sets.forEach((x) => (x.rallies || []).forEach((ra, i) => {
    const setter = x.setters && settersAt(x, i)[ra.rot];
    if (!setter) return;
    const o = (out[setter] = out[setter] || { won: 0, kills: 0, total: 0, hitters: {} });
    o.total += 1;
    if (ra.won) o.won += 1;
    const killer = killerOf(ra);
    if (killer && killer !== setter) o.kills += 1;
    [...floorOf(x)[i]].filter((id) => id !== setter).forEach((id) => {
      const h = (o.hitters[id] = o.hitters[id] || { kill: 0, total: 0 });
      h.total += 1;
      if (id === killer) h.kill += 1;
    });
  }));
  return out;
};
const byRate = (a, b) => b.part / b.total - a.part / a.total || b.total - a.total;

export const settingOf = (id, sets) => {
  const all = pairs(sets);
  const own = all[id];
  return {
    team: ratio(own ? own.won : 0, own ? own.total : 0),
    kills: ratio(own ? own.kills : 0, own ? own.total : 0),
    hitters: Object.entries(own ? own.hitters : {}).filter(([, h]) => h.kill)
      .map(([k, h]) => ({ id: k, ...ratio(h.kill, h.total) })).sort(byRate),
    setters: Object.entries(all).filter(([, o]) => o.hitters[id])
      .map(([k, o]) => ({ id: k, ...ratio(o.hitters[id].kill, o.hitters[id].total), team: ratio(o.won, o.total) })).sort(byRate),
  };
};

export const steadyRank = (roster, sets) => {
  const { players } = summaryOf(sets.flatMap((x) => x.rallies || []));
  const played = roster.map((e) => ({
    id: e.id,
    gift: players[e.id] ? players[e.id].usGift.length : 0,
    sets: sets.filter((x) => idsOf(x).includes(e.id) || x.liberoId === e.id || summaryOf(x.rallies || []).players[e.id]).length,
  })).filter((x) => x.sets > 0).sort((a, b) => a.gift - b.gift || b.sets - a.sets);
  return played.map((x) => ({ ...x, rank: played.findIndex((y) => y.gift === x.gift) + 1 }));
};
