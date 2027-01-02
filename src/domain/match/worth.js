import { HOW, TEAM, groupOf, whoOf } from "./quick.js";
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

const HOW_OF = { serveMiss: "serve", atkMiss: "atk", netTouch: "blk", overLine: "blk" };
const howOf = (ra) => {
  if (HOW[ra.how]) return ra.how;
  if (ra.first === "miss") return ra.serving ? "serve" : "recv";
  return HOW_OF[ra.end] || null;
};
const most = (keys) => Object.entries(keys.reduce((n, k) => ({ ...n, [k]: (n[k] || 0) + 1 }), {})).sort((a, b) => b[1] - a[1]);
const SHOWN = 3;

export const giftsOf = (sets, known = () => true) => {
  const gifts = lostIn(sets).filter((ra) => groupOf(ra) === "usGift");
  const per = (n) => (sets.length ? n / sets.length : 0);
  const top = most(gifts.map(howOf).filter(Boolean)).slice(0, SHOWN);
  const rest = gifts.length - top.reduce((n, [, c]) => n + c, 0);
  return {
    rows: [...top.map(([k, n]) => ({ label: `${HOW[k]}${k === "call" || k === "blk" ? "" : "失誤"}`, per: per(n) })), ...(rest ? [{ label: "其他", per: per(rest) }] : [])],
    people: most(gifts.map(whoOf).filter((id) => id && id !== TEAM && known(id))).slice(0, SHOWN).map(([id]) => id),
  };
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
