import { groupOf } from "./quick.js";
import { RECENT, eventsOf } from "./trend.js";

const LESS = 0.25;
const EVEN = 0.5;
export const WORTH_BALLS = 100;
const LOST = ["usGift", "themKill", "themUnsure"];
export const WORTH_LABEL = { receive: "接發", serve: "發球", gift: "其他我們能改的" };

const skillOf = (ra) => {
  if (ra.end === "serveMiss" || (ra.serving && ra.first === "miss")) return "serve";
  if (ra.end === "recvMiss" || (!ra.serving && ra.first === "miss")) return "receive";
  return groupOf(ra) === "usGift" ? "gift" : null;
};
const lostIn = (sets) => sets.flatMap((x) => x.rallies || []).filter((ra) => !ra.won);

export const recentOf = (sets, games) => {
  const events = eventsOf(sets, games).map((e) => ({ ...e, sets: e.sets.filter((x) => (x.rallies || []).length) })).filter((e) => e.sets.length).slice(-RECENT);
  const played = events.flatMap((e) => e.sets);
  return { times: events.length, sets: played, balls: played.reduce((n, x) => n + x.rallies.length, 0) };
};

export const lostOf = (sets) => {
  const lost = lostIn(sets);
  const per = (n) => (sets.length ? n / sets.length : 0);
  const rows = LOST.map((key) => ({ key, per: per(lost.filter((ra) => groupOf(ra) === key).length) }));
  return { all: per(lost.length), ours: rows[0].per, rows: rows.filter((r) => r.per || r.key !== "themUnsure") };
};

export const worthOf = (sets, odds) => {
  const balls = sets.reduce((n, x) => n + (x.rallies || []).length, 0);
  if (balls < WORTH_BALLS) return { enough: false, balls, rows: [] };
  const skills = lostIn(sets).map(skillOf);
  const lost = (key) => skills.filter((k) => k === key).length / sets.length;
  const quick = sets.filter((x) => x.input === "quick");
  const first = (serving, key) => (quick.length ? quick.flatMap((x) => x.rallies || []).filter((ra) => ra.serving === serving && ra.first === key).length / quick.length : 0);
  const [broke, plain] = [first(true, "good"), first(true, "plain")];
  const served = broke + plain ? (broke * odds.broke + plain * odds.plain) / (broke + plain) : odds.plain;
  const gain = {
    receive: lost("receive") * odds.rough + first(false, "plain") * Math.max(0, odds.neat - odds.rough),
    gift: lost("gift") * EVEN,
    serve: lost("serve") * served,
  };
  const rows = Object.keys(gain).map((key) => ({ key, gain: LESS * gain[key] })).sort((a, b) => b.gain - a.gain);
  return { enough: true, balls, rows };
};

export const drillFirst = ({ rows }) => (rows.find((r) => r.key !== "gift" && r.gain > 0) || {}).key || null;
