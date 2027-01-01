import { groupOf } from "./quick.js";
import { RECENT, eventsOf } from "./trend.js";

const LESS = 0.25;
const EVEN = 0.5;
const SAME = 0.15;
export const WORTH_BALLS = 100;
export const LOST_LABEL = { gift: "打球送分", receive: "接發沒接起來", serve: "發球失誤", hard: "難球", unsure: "不知道怎麼丟的" };
export const WORTH_LABEL = { receive: "接發", gift: "打球少送分", serve: "發球少失誤" };

const lostBy = (ra) => {
  if (ra.end === "serveMiss" || (ra.serving && ra.first === "miss")) return "serve";
  if (ra.end === "recvMiss" || (!ra.serving && ra.first === "miss")) return "receive";
  return { usGift: "gift", themKill: "hard" }[groupOf(ra)] || "unsure";
};

export const recentOf = (sets, games) => {
  const events = eventsOf(sets, games).map((e) => ({ ...e, sets: e.sets.filter((x) => (x.rallies || []).length) })).filter((e) => e.sets.length).slice(-RECENT);
  const played = events.flatMap((e) => e.sets);
  return { times: events.length, sets: played, balls: played.reduce((n, x) => n + x.rallies.length, 0) };
};

export const lostOf = (sets) => {
  const lost = sets.flatMap((x) => x.rallies || []).filter((ra) => !ra.won).map(lostBy);
  const per = (n) => (sets.length ? n / sets.length : 0);
  const count = (key) => lost.filter((k) => k === key).length;
  const rows = ["gift", "receive", "serve"].map((key) => ({ key, per: per(count(key)) })).sort((a, b) => b.per - a.per);
  return {
    all: per(lost.length), trained: rows.reduce((n, r) => n + r.per, 0),
    rows: [...rows, ...["hard", "unsure"].map((key) => ({ key, per: per(count(key)) })).filter((r) => r.per)],
  };
};

export const worthOf = (sets, odds) => {
  const balls = sets.reduce((n, x) => n + (x.rallies || []).length, 0);
  if (balls < WORTH_BALLS) return { enough: false, balls, rows: [], top: [] };
  const lost = Object.fromEntries(lostOf(sets).rows.map((r) => [r.key, r.per]));
  const quick = sets.filter((x) => x.input === "quick");
  const first = (serving, key) => (quick.length ? quick.flatMap((x) => x.rallies || []).filter((ra) => ra.serving === serving && ra.first === key).length / quick.length : 0);
  const [broke, plain] = [first(true, "good"), first(true, "plain")];
  const served = broke + plain ? (broke * odds.broke + plain * odds.plain) / (broke + plain) : odds.plain;
  const gain = {
    receive: lost.receive * odds.rough + first(false, "plain") * Math.max(0, odds.neat - odds.rough),
    gift: lost.gift * EVEN,
    serve: lost.serve * served,
  };
  const rows = Object.keys(gain).map((key) => ({ key, gain: LESS * gain[key] })).sort((a, b) => b.gain - a.gain);
  return { enough: true, balls, rows, top: rows.filter((r) => r.gain > 0 && rows[0].gain - r.gain < SAME).map((r) => r.key) };
};

export const drillFirst = ({ rows }) => (rows.find((r) => r.key !== "gift" && r.gain > 0) || {}).key || null;
