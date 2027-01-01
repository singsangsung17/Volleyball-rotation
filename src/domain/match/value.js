import { groupOf, whoOf } from "./quick.js";
import { courtAt, liberoSlot, playingAt, settersAt } from "./court.js";
import { chanceOf } from "./chance.js";
import { serveOf, receiveOf } from "./skill.js";
import { FRONT } from "../../foundation/constants.js";

const UNKNOWN = -0.3;
const HALF = 0.5;
const SERVES = 3.6;
const FRONT_BALLS = 16;
const KEEP = { ace: 40, err: 40, brk: 100, good: 30, miss: 40, kill: 70, gift: 160, set: 250, even: 20, work: 10, seen: 30 };
const RECEIVES = { 舉球: 2, 大砲: 5, 攔中: 0, 副攻: 0, 自由: 7 };
const COURT_BALLS = { 舉球: 32, 大砲: 32, 攔中: 16, 副攻: 16, 自由: 32 };
const SERVED_OUT = ["ace", "serveMiss", "recvMiss"];

const spotOf = (e) => e.role || e.wish1 || "";
const overAtServe = (ra) => ["ace", "miss"].includes(ra.first) || SERVED_OUT.includes(ra.end);
const pull = (part, total, keep, mean) => (part + keep * mean) / (total + keep);
const mean = (rows, part, total) => {
  const n = rows.reduce((k, r) => k + r[total], 0);
  return n ? rows.reduce((k, r) => k + r[part], 0) / n : 0;
};

const noWork = () => ({ part: 0, total: 0 });

const countOf = (e, sets, workOf) => {
  const s = serveOf(e.id, sets);
  const q = serveOf(e.id, sets.filter((x) => x.input === "quick"));
  const r = receiveOf(e.id, sets);
  const [serve, take] = [workOf(e, "serve"), workOf(e, "receive")];
  return {
    id: e.id, spot: spotOf(e),
    serves: s.ok.total, ace: s.point.part, err: s.ok.total - s.ok.part,
    broke: q.good.part - q.point.part, landed: q.ok.part - q.point.part,
    takes: r.miss.total, miss: r.miss.part, good: r.good.part, rated: r.good.total,
    front: 0, kill: 0, court: 0, gift: 0, set: 0, setWon: 0,
    workServe: serve.part, workServes: serve.total, workTake: take.part, workTakes: take.total,
  };
};

const countRallies = (rows, sets) => {
  const by = Object.fromEntries(rows.map((r) => [r.id, r]));
  const add = (id, key) => { if (by[id]) by[id][key] += 1; };
  sets.forEach((x) => (x.rallies || []).forEach((ra, i) => {
    if (overAtServe(ra)) return;
    const now = courtAt(x, i);
    const on = new Set(playingAt(x, i));
    if (x.liberoId && liberoSlot(x, ra.rot, ra.serving) >= 0) on.add(x.liberoId);
    FRONT.forEach((p) => add(now[(p - 1 + ra.rot) % 6], "front"));
    on.forEach((id) => add(id, "court"));
    const g = groupOf(ra);
    if (g === "usKill" && ra.end !== "blockPoint") add(whoOf(ra), "kill");
    if (g === "usGift") add(whoOf(ra), "gift");
    const setter = x.setters && settersAt(x, i)[ra.rot];
    add(setter, "set");
    if (ra.won) add(setter, "setWon");
  }));
};

const oddsOf = (sets) => {
  const all = sets.filter((x) => x.input === "quick").flatMap((x) => x.rallies || []);
  const won = (serving, first) => {
    const list = all.filter((ra) => ra.serving === serving && ra.first === first);
    return pull(list.filter((ra) => ra.won).length, list.length, KEEP.even, 0.5);
  };
  return { broke: won(true, "good"), plain: won(true, "plain"), neat: won(false, "good"), rough: won(false, "plain") };
};

export const valuesOf = (roster, sets, workOf = noWork) => {
  const rows = roster.map((e) => countOf(e, sets, workOf));
  countRallies(rows, sets);
  const odds = oddsOf(sets);
  const all = (part, total) => mean(rows, part, total);
  const rallyAfterServe = (ace, err, brk) => ace + (1 - ace - err) * (brk * odds.broke + (1 - brk) * odds.plain);
  const team = { ace: all("ace", "serves"), err: all("err", "serves"), brk: all("broke", "landed") };
  const made = rows.map((r) => {
    const peers = rows.filter((x) => x.spot === r.spot);
    const mate = (part, total) => mean(peers, part, total);
    const [ace, err, brk] = [pull(r.ace, r.serves, KEEP.ace, team.ace), pull(r.err, r.serves, KEEP.err, team.err), pull(r.broke, r.landed, KEEP.brk, team.brk)];
    const attack = pull(r.kill, r.front, KEEP.kill, mate("kill", "front")) - mate("kill", "front");
    const gift = pull(r.gift, r.court, KEEP.gift, all("gift", "court")) - all("gift", "court");
    const setting = pull(r.setWon, r.set, KEEP.set, all("setWon", "set")) - all("setWon", "set");
    const good = pull(r.good, r.rated, KEEP.good, mate("good", "rated"));
    const miss = pull(r.miss, r.takes, KEEP.miss, mate("miss", "takes"));
    return {
      ...r, serve: rallyAfterServe(ace, err, brk), receive: good * odds.neat + Math.max(0, 1 - good - miss) * odds.rough, attack, gift, setting,
      rate: { ace, err, brk, good, miss, attack, gift, setting },
    };
  });
  const level = (key, total) => {
    const n = made.reduce((k, r) => k + r[total], 0);
    return n ? made.reduce((k, r) => k + r[key] * r[total], 0) / n : null;
  };
  const [serveMean, receiveMean] = [level("serve", "serves"), level("receive", "takes")];
  const drilled = (part, total, r) => pull(r[part], r[total], KEEP.work, all(part, total)) - all(part, total);
  const by = Object.fromEntries(made.map((r) => [r.id, r]));
  const partsOf = (id, pos) => {
    const r = by[id];
    if (!r) return { serve: 0, receive: 0, attack: 0, gift: 0, setting: 0, unseen: UNKNOWN };
    const fresh = KEEP.seen / (r.court + KEEP.seen);
    const free = pos === "自由";
    return {
      serve: free ? 0 : SERVES * ((r.serves ? r.serve - serveMean : 0) + fresh * drilled("workServe", "workServes", r) * odds.plain),
      receive: (RECEIVES[pos] || 0) * ((r.takes ? r.receive - receiveMean : 0) + fresh * drilled("workTake", "workTakes", r) * (odds.neat - odds.rough)),
      attack: free ? 0 : HALF * FRONT_BALLS * r.attack,
      gift: -HALF * (COURT_BALLS[pos] || 0) * r.gift,
      setting: pos === "舉球" ? FRONT_BALLS * r.setting : 0,
      unseen: fresh * UNKNOWN,
    };
  };
  const blank = { ace: team.ace, err: team.err, brk: team.brk, good: 0, miss: 0, attack: 0, gift: 0, setting: 0 };
  return {
    odds, partsOf,
    chanceOf: (seats) => chanceOf(seats, (id) => (by[id] ? by[id].rate : blank), odds),
    valueOf: (id, pos) => Object.values(partsOf(id, pos)).reduce((n, v) => n + v, 0),
    ballsOf: (id) => (by[id] ? by[id].court : 0),
    seen: (id) => !!by[id] && by[id].court > 0,
  };
};
