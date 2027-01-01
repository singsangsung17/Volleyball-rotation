import { serveOf, receiveOf, spikeRateOf } from "./skill.js";
import { countedSets } from "./game.js";
import { summaryOf } from "./quick.js";
import { idsOf, sameRounds, sameTeam } from "./court.js";

export const ENOUGH = 10;
export const RECENT = 3;
const ratio = (part, total) => ({ part, total, pct: total ? Math.round((part / total) * 100) : null });

export const isTraining = (x, game) => !!x.squad || !!game && game.kind === "練習賽";

export const eventsOf = (sets, games, only = "all") => {
  const byId = new Map(games.map((g) => [g.id, g]));
  const out = new Map();
  countedSets(sets).forEach((x) => {
    const game = byId.get(x.gameId);
    if (!game || (only !== "all" && isTraining(x, game) !== (only === "practice"))) return;
    const e = out.get(game.id) || { id: game.id, name: game.name, date: game.date, sets: [] };
    e.sets.push(x);
    out.set(game.id, e);
  });
  const start = (e) => Math.min(...e.sets.map((x) => x.startedAt || x.at || 0));
  return [...out.values()].sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : start(a) - start(b)));
};

const add = (list) => ratio(list.reduce((n, x) => n + x.part, 0), list.reduce((n, x) => n + x.total, 0));
const everyone = (sets) => {
  const ids = new Set();
  sets.forEach((x) => {
    idsOf(x).forEach((id) => ids.add(id));
    if (x.liberoId) ids.add(x.liberoId);
    (x.rallies || []).forEach((ra) => { [ra.serverId, ra.firstBy, ...(ra.marks || []).map((m) => m.playerId)].forEach((id) => { if (id) ids.add(id); }); });
  });
  return [...ids];
};
const giveaway = (sets) => {
  const { groups } = summaryOf(sets.flatMap((x) => x.rallies || []));
  return ratio(groups.usGift.length, groups.usGift.length + groups.themKill.length + groups.themUnsure.length);
};

export const PERSON_ITEMS = [
  ["serve", "發球成功率", (id, sets) => serveOf(id, sets).ok],
  ["receive", "接發到位率", (id, sets) => receiveOf(id, sets).good],
  ["spike", "打下率", (id, sets) => spikeRateOf(id, sets)],
];
export const TEAM_ITEMS = [
  ["serve", "發球成功率", (sets) => add(everyone(sets).map((id) => serveOf(id, sets).ok))],
  ["receive", "接發到位率", (sets) => add(everyone(sets).map((id) => receiveOf(id, sets).good))],
  ["gift", "失分裡我們能改的", giveaway],
];

const line = (events, calc) => {
  const cut = Math.max(0, events.length - RECENT);
  const now = calc(events.slice(cut).flatMap((e) => e.sets));
  const before = calc(events.slice(0, cut).flatMap((e) => e.sets));
  return {
    now, before, enough: now.total >= ENOUGH && before.total >= ENOUGH,
    dots: events.map((e) => ({ id: e.id, name: e.name, date: e.date, ...calc(e.sets) })).filter((d) => d.total),
  };
};
export const personTrend = (id, events) => PERSON_ITEMS.map(([key, label, calc]) => ({ key, label, ...line(events, (sets) => calc(id, sets)) }));
export const teamTrend = (events) => TEAM_ITEMS.map(([key, label, calc]) => ({ key, label, ...line(events, calc) }));
export const rotationTrend = (events) => {
  const played = events.slice(-RECENT).flatMap((e) => e.sets).filter((x) => (x.rallies || []).length);
  const when = (x) => x.startedAt || x.at || 0;
  const last = played.reduce((a, x) => (!a || when(x) >= when(a) ? x : a), null);
  const same = played.filter((x) => x === last || sameTeam(x, last));
  const rallies = sameRounds(same).flat();
  return { rots: summaryOf(rallies).rots.map((r) => ({ ...r, net: r.won - r.lost })), sets: same.length, balls: rallies.length };
};
