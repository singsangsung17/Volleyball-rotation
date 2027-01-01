import { MODE_LABEL } from "../../foundation/constants.js";
import { outwardMoves } from "../team/moved.js";
import { roleOfSeat } from "../team/seats.js";
import { lastNext } from "./review.js";
import { dayText, leaveOf } from "./practice.js";
import { isWaiting, jobsOf, whatText } from "./jobs.js";

export const dayOf = (practice, date) => ({ teams: [], record: {}, ...(practice.days[date] || {}) });
const putDay = (practice, date, day) => ({ ...practice, days: { ...practice.days, [date]: day } });

const freeName = (i) => `第 ${i + 1} 隊`;
export const lastDay = (practice, date) => Object.keys(practice.days).filter((d) => d < date && practice.days[d].teams && practice.days[d].teams.length).sort().pop() || null;

export const setCount = (practice, date, n, lineup) => {
  const day = dayOf(practice, date);
  const all = [...day.teams, ...(day.spare || [])];
  while (all.length < n) all.push({ ids: [], lineup, note: lastNext(practice) });
  return putDay(practice, date, { ...day, teams: all.slice(0, n), spare: all.slice(n) });
};
export const patchSquad = (practice, date, i, patch) => {
  const day = dayOf(practice, date);
  return putDay(practice, date, { ...day, teams: day.teams.map((t, j) => (j === i ? { ...t, ...patch } : t)) });
};
export const cutLineup = (lineup, ids) => ({
  ...lineup,
  court: (lineup.court || []).map((id) => (id && ids.includes(id) ? id : null)),
  liberoId: ids.includes(lineup.liberoId) ? lineup.liberoId : null,
});

export const fullSquad = (practice, roster, date, i) => {
  const t = dayOf(practice, date).teams[i];
  return t && { ...t, lineup: cutLineup(t.lineup, t.ids.filter((id) => roster.some((e) => e.id === id))) };
};

export const squadsOn = (practice, roster, date) => {
  const day = dayOf(practice, date);
  const here = (id) => roster.some((e) => e.id === id) && !leaveOf(practice, id, date);
  const teams = day.teams.map((t) => {
    const ids = t.ids.filter(here);
    return { ...t, ids, away: t.ids.filter((id) => roster.some((e) => e.id === id) && !here(id)), lineup: cutLineup(t.lineup, ids) };
  });
  const jobs = jobsOf(practice, date);
  const off = roster.filter((e) => e.name && here(e.id) && !teams.some((t) => t.ids.includes(e.id))).map((e) => e.id);
  const learns = (id) => !!jobs[id] && jobs[id].do === "learn";
  const learn = off.filter(learns).map((id) => ({ id, team: jobs[id].team, who: jobs[id].who, sub: jobs[id].sub || null }));
  const helps = (id) => !!jobs[id] && ["ball", "form"].includes(jobs[id].do);
  const help = off.filter(helps).map((id) => ({ id, ...jobs[id] }));
  const record = off.filter((id) => !learns(id) && !helps(id)).map((id) => ({ id, note: day.record[id] || "", ...(jobs[id] ? { team: jobs[id].team, what: jobs[id].what } : {}) }));
  return { teams, record, learn, help };
};

export const lostOn = (practice, roster, date) => {
  const { teams } = squadsOn(practice, roster, date);
  return dayOf(practice, date).teams.flatMap((t, team) => teams[team].away.map((id) => {
    const z = (t.lineup.court || []).indexOf(id);
    return { id, team, role: z >= 0 ? roleOfSeat(t.lineup, z) : t.lineup.liberoId === id ? "自由" : "" };
  }));
};

export const drillsOf = (practice, date) => dayOf(practice, date).drills || [];
const putDrills = (practice, date, drills) => putDay(practice, date, { ...dayOf(practice, date), drills });
export const lastNote = (practice, date, name) => Object.keys(practice.days).filter((d) => d < date).sort().reverse()
  .map((d) => (drillsOf(practice, d).find((x) => x.name === name) || {}).note).find(Boolean) || "";
export const addDrill = (practice, date, name) => (name && !drillsOf(practice, date).some((d) => d.name === name) ? putDrills(practice, date, [...drillsOf(practice, date), { name, note: lastNote(practice, date, name) }]) : practice);
export const patchDrill = (practice, date, name, note) => putDrills(practice, date, drillsOf(practice, date).map((d) => (d.name === name ? { ...d, note } : d)));
export const dropDrill = (practice, date, name) => putDrills(practice, date, drillsOf(practice, date).filter((d) => d.name !== name));

export const FOCUS = "要注意";
export const focusOf = (practice, date) => (drillsOf(practice, date).find((d) => d.name === FOCUS) || { note: "" }).note;
export const setFocus = (practice, date, note) => putDrills(practice, date, [...drillsOf(practice, date).filter((d) => d.name !== FOCUS), ...(note.trim() ? [{ name: FOCUS, note }] : [])]);
export const addFocus = (practice, date, text) => {
  const had = focusOf(practice, date).trim();
  return had.includes(text) ? practice : setFocus(practice, date, had ? `${had}\n${text}` : text);
};

const plain = ({ teams, record, learn, help, drills }) => ({ teams: teams.map(({ ids, lineup, note }) => ({ ids, lineup: outwardMoves(lineup), note: note || "" })), record, ...(learn && learn.length ? { learn } : {}), ...(help && help.length ? { help } : {}), ...(drills && drills.length ? { drills } : {}) });
const nowOn = (practice, roster, date) => plain({ ...squadsOn(practice, roster, date), drills: drillsOf(practice, date) });
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const norm = (x) => (Array.isArray(x) ? x.map(norm) : x && typeof x === "object" ? Object.fromEntries(Object.keys(x).sort().filter((k) => x[k] !== undefined).map((k) => [k, norm(x[k])])) : x);

export const pubState = (practice, roster, date) => {
  const pub = practice.pubs[date];
  if (!pub) return "none";
  return same(norm(plain(pub)), norm(nowOn(practice, roster, date))) ? "same" : "changed";
};
export const publish = (practice, roster, date, at = Date.now()) => {
  const had = practice.pubs[date];
  return { ...practice, pubs: { ...practice.pubs, [date]: { ...nowOn(practice, roster, date), first: had ? had.first : at, at } } };
};

export const readyOn = (practice, date) => {
  const { ready } = dayOf(practice, date);
  const pub = practice.pubs[date];
  return ready && (!pub || ready.at > pub.at) ? ready : null;
};
export const showManagers = (practice, date, by, at = Date.now()) => putDay(practice, date, { ...dayOf(practice, date), ready: { ...by, at } });

const recordText = (r) => (r.what ? `${r.team === undefined ? "" : `第 ${r.team + 1} 隊，`}${whatText(r.what)}` : r.note);
export const helperLines = (pub, roster) => {
  const nameOf = (id) => (roster.find((e) => e.id === id) || {}).name || "？";
  const line = (label, list, text) => (list.length ? [`${label}：${list.map((x) => nameOf(x.id) + (text(x) ? `（${text(x)}）` : "")).join("、")}`] : []);
  return [
    ...line("學習", pub.learn || [], (x) => `看第 ${x.team + 1} 隊的${nameOf(x.who)}`),
    ...line("在旁邊練球", (pub.help || []).filter((x) => x.do === "ball"), (x) => x.note),
    ...line("幫忙練陣型", (pub.help || []).filter((x) => x.do === "form"), (x) => `第 ${x.team + 1} 隊`),
    ...line("記錄", pub.record.filter((r) => !isWaiting(r)), recordText),
    ...line("還沒上場", pub.record.filter(isWaiting), () => ""),
  ];
};
export const sameNote = (teams) => (teams.length > 1 && teams.every((t) => t.note === teams[0].note) ? teams[0].note || "" : "");
export const pubText = (pub, date, roster) => {
  const nameOf = (id) => (roster.find((e) => e.id === id) || {}).name || "？";
  return [
    `${dayText(date)}練習`,
    ...((pub.drills || []).some((d) => d.name !== FOCUS) ? [`\n這次練：${pub.drills.filter((d) => d.name !== FOCUS).map((d) => d.name + (d.note ? `（${d.note}）` : "")).join("、")}`] : []),
    ...(pub.drills || []).filter((d) => d.name === FOCUS).map((d) => `\n要注意：${d.note}`),
    ...pub.teams.map((t, i) => `\n${freeName(i)}${MODE_LABEL[t.lineup.mode] ? `（${MODE_LABEL[t.lineup.mode]}）` : ""}：${t.ids.map(nameOf).join("、") || "還沒排"}${(t.lineup.court || []).length && t.lineup.court.every(Boolean) ? `\n發球順序：${t.lineup.court.map(nameOf).join("、")}\n先接發：開局先退一格，拿到發球權轉一格，一樣由${nameOf(t.lineup.court[0])}先發球` : ""}${t.note && !sameNote(pub.teams) ? `\n提醒：${t.note}` : ""}`),
    ...(sameNote(pub.teams) ? [`\n提醒：${sameNote(pub.teams)}`] : []),
    ...(pub.teams.length ? helperLines(pub, roster).map((l) => `\n${l}`) : []),
  ].join("\n");
};
export const squadName = freeName;
