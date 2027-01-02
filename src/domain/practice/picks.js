import { isWaiting, spotOf, spotsOf, whatText } from "./jobs.js";
import { setLeave } from "./practice.js";

export const NEED = 2;
const ONLY = ["recv", "atk", "blk"];
export const slotsFor = (n) => (n === 1 ? ["all", ...ONLY].map((what) => ({ side: 0, what })) : ["all", ...ONLY].flatMap((what) => [0, 1].map((side) => ({ side, what }))));

const pickId = (id, date) => `${id}@${date}`;
export const picksOn = (practice, date) => Object.fromEntries(Object.entries(practice.picks || {}).filter(([k]) => k.endsWith(`@${date}`)).map(([k, x]) => [k.slice(0, -date.length - 1), x]));
export const setPick = (practice, date, id, pick, at = Date.now()) => ({ ...practice, picks: { ...(practice.picks || {}), [pickId(id, date)]: { ...(pick || { do: "" }), at } } });
export const pickOf = (practice, date, id) => (practice.picks || {})[pickId(id, date)] || null;
export const dropPick = (practice, date, id) => (pickOf(practice, date, id) ? setPick(practice, date, id, { do: "job" }) : practice);

const fits = (slot, x, n) => slot.what === (x.what === "score" ? "all" : x.what) && (n > 2 || slot.side === x.team);

const assign = (n, fixed, chosen) => {
  const slots = slotsFor(n);
  const taken = new Map();
  const put = (x, i) => {
    taken.set(i, x.id);
    const { side, what } = slots[i];
    return { ...x, slot: i, side, what: x.what || what, ...(n > 2 ? {} : { team: side }) };
  };
  const open = () => slots.findIndex((_, i) => !taken.has(i));
  const kept = fixed.map((x) => {
    const i = slots.findIndex((s, j) => !taken.has(j) && fits(s, x, n));
    return i < 0 ? x : { ...put(x, i), team: x.team };
  });
  const order = [...chosen].sort((a, b) => a.at - b.at || (a.id < b.id ? -1 : 1));
  const sure = order.filter((x) => slots[x.slot] && !taken.has(x.slot) && order.find((y) => y.slot === x.slot) === x).map((x) => put({ id: x.id, name: x.name }, x.slot));
  const rest = order.filter((x) => !sure.some((y) => y.id === x.id)).map((x) => {
    const i = open();
    if (i >= 0) return put({ id: x.id, name: x.name }, i);
    const s = slots[slots.length - 1];
    return { id: x.id, name: x.name, ...s, ...(n > 2 ? {} : { team: s.side }) };
  });
  return [...kept, ...[...sure, ...rest].sort((a, b) => (a.slot ?? 99) - (b.slot ?? 99))];
};

export const withPicks = (pub, picks = {}) => {
  const n = pub.teams.length;
  const off = [...pub.record, ...(pub.help || []), ...(pub.learn || [])].map((x) => x.id);
  const playing = pub.teams.flatMap((t) => t.ids);
  const own = (id) => picks[id] && picks[id].do !== "job" && picks[id];
  const keep = (list) => (list || []).filter((x) => !own(x.id));
  const chosen = Object.keys(picks).filter((id) => own(id) && (off.includes(id) || (picks[id].do === "record" && (picks[id].name || (n > 2 && playing.includes(id))))));
  const by = (what) => chosen.filter((id) => picks[id].do === what).map((id) => ({ id, ...picks[id] }));
  const old = keep(pub.record);
  return {
    ...pub,
    record: [
      ...assign(n, old.filter((r) => !isWaiting(r)), by("record")),
      ...old.filter(isWaiting), ...by("").map(({ id }) => ({ id, note: "" })),
    ],
    learn: [...keep(pub.learn), ...by("learn").map(({ id, team, who }) => ({ id, team, who, sub: null, own: true }))],
    help: [...keep(pub.help), ...by("ball").map(({ id }) => ({ id, do: "ball", note: "", own: true }))],
  };
};

export const recordersOf = (pub) => pub.record.filter((r) => !isWaiting(r));
export const openSlots = (pub) => {
  const held = recordersOf(pub);
  const slots = slotsFor(pub.teams.length).map((s, i) => ({ ...s, slot: i }));
  const free = slots.filter((s) => !held.some((r) => r.slot === s.slot));
  const must = free.filter((s) => s.what === "all");
  const lack = Math.max(must.length, NEED - held.length);
  return { free, lack, need: NEED, have: Math.max(0, NEED - lack), missing: free.slice(0, lack) };
};
export const lackText = ({ lack }) => (lack ? `還缺 ${lack} 個人` : "人夠了，還是可以一起記");

const SIDE = ["先選的那一隊", "另一隊"];
export const slotTeam = (x, n) => (n > 2 && x.team === undefined ? SIDE[x.side] : `第 ${(x.team === undefined ? x.side : x.team) + 1} 隊`);
export const slotText = (x, n) => `${n === 1 ? "" : slotTeam(x, n)}${whatText(x.what)}`;
export const recordLine = (pub, nameOf) => {
  const n = pub.teams.length;
  return recordersOf(pub).map((r) => `${nameOf(r.id)}${!r.what ? `記${r.note}` : `${n > 1 ? "幫" : ""}${slotText(r, n)}`}`).join("，");
};

export const chooseRecord = (pub, extra = {}) => {
  const [first] = openSlots(pub).free;
  return { do: "record", slot: first ? first.slot : 0, ...extra };
};

export const mentorOf = (pub, me, roster, powerOf = () => 0) => {
  const spot = me && spotOf(me);
  if (!spot) return null;
  return pub.teams.flatMap((t, team) => spotsOf(t, roster).filter((x) => x.spot === spot && x.id !== me.id).map((x) => ({ ...x, team, power: powerOf(x.id, spot) })))
    .sort((a, b) => b.power - a.power)[0] || null;
};

export const sideOf = (pub, away = () => false) => {
  const here = (list) => (list || []).filter((x) => !away(x.id));
  return {
    record: here(recordersOf(pub)), waiting: here(pub.record.filter(isWaiting)), learn: here(pub.learn),
    ball: here(pub.help).filter((x) => x.do === "ball"), form: here(pub.help).filter((x) => x.do === "form"),
  };
};

export const comesOn = (practice, id, date) => {
  const { dates = {}, back = {} } = practice.leaves[id] || {};
  return dates[date] ? false : back[date] ? true : null;
};
export const withHelpers = (roster, picks) => [...roster, ...Object.entries(picks).filter(([id, x]) => x.name && !roster.some((e) => e.id === id)).map(([id, x]) => ({ id, name: x.name }))];

export const flipLeave = (practice, id, date, by, back) => {
  const next = setLeave(practice, id, date, by, back);
  if (!by) return next;
  const pick = pickOf(next, date, id);
  const pub = next.pubs[date];
  const records = pick && pick.do !== "job" ? pick.do === "record" : !!pub && recordersOf(pub).some((r) => r.id === id);
  return records ? setPick(next, date, id, { do: "", ...(pick && pick.name ? { name: pick.name } : {}) }) : next;
};
