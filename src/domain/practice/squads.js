import { lastNext } from "./review.js";
import { dayText, leaveOf } from "./practice.js";
import { isWaiting, jobsOf, setJob, spotOf as spotIn, whatText } from "./jobs.js";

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
export const reuseLast = (practice, date) => {
  const from = lastDay(practice, date);
  return from ? putDay(practice, date, { ...dayOf(practice, date), teams: practice.days[from].teams.map((t) => ({ ...t, note: lastNext(practice) })) }) : practice;
};
export const toggleSquad = (practice, date, i, id) => {
  const day = dayOf(practice, date);
  return putDay(practice, date, { ...day, teams: day.teams.map((t, j) => (j !== i ? t : { ...t, ids: t.ids.includes(id) ? t.ids.filter((x) => x !== id) : [...t.ids, id] })) });
};
export const moveSquad = (practice, date, ids, to, keep = false) => {
  const day = dayOf(practice, date);
  const jobs = Object.fromEntries(Object.entries(day.jobs || {}).filter(([id]) => !ids.includes(id)));
  return putDay(practice, date, { ...day, ...(day.jobs ? { jobs } : {}), teams: day.teams.map((t, j) => {
    const rest = keep ? t.ids : t.ids.filter((id) => !ids.includes(id));
    return { ...t, ids: j === to ? [...rest, ...ids.filter((id) => !rest.includes(id))] : rest };
  }) });
};
export const openSquads = (practice, date, n, lineup) => {
  const had = dayOf(practice, date).teams.length;
  const p = setCount(practice, date, n, lineup);
  const day = dayOf(p, date);
  return putDay(p, date, { ...day, teams: day.teams.map((t, i) => (i < had ? t : { ...t, ids: [] })) });
};
export const putInSquad = (practice, date, ids, i, lineup, keep = false) => {
  const { teams } = dayOf(practice, date);
  const p = teams.some((t) => t.ids.length) ? practice : setCount(practice, date, 0);
  return moveSquad(dayOf(p, date).teams.length > i ? p : openSquads(p, date, i + 1, lineup), date, ids, i, keep);
};
export const leaveSquad = (practice, date, ids) => {
  const p = ids.reduce((q, id) => setJob(q, date, id, null), moveSquad(practice, date, ids, null));
  const { teams } = dayOf(p, date);
  let n = teams.length;
  while (n && !teams[n - 1].ids.length) n -= 1;
  return setCount(p, date, n);
};
export const fillSquads = (practice, roster, date) => {
  const { teams, record: off } = squadsOn(practice, roster, date);
  const record = off.filter(isWaiting);
  if (!teams.length) return practice;
  const { liberoId } = dayOf(practice, date).teams[0].lineup;
  const spotOf = (id) => spotIn(roster.find((x) => x.id === id) || {}, { liberoId });
  const now = teams.map((t) => t.ids.map(spotOf));
  const added = teams.map(() => []);
  const spots = [...new Set(record.map((r) => spotOf(r.id)))];
  for (const { id } of spots.flatMap((s) => record.filter((r) => spotOf(r.id) === s))) {
    const spot = spotOf(id);
    const few = Math.min(...now.map((l) => l.length));
    const best = now.map((l, i) => [l.length - few > 1 ? 1 : 0, spot ? l.filter((x) => x === spot).length : 0, l.length, i]).sort((a, b) => a[0] - b[0] || a[1] - b[1] || a[2] - b[2] || a[3] - b[3])[0][3];
    now[best].push(spot);
    added[best].push(id);
  }
  const day = dayOf(practice, date);
  return putDay(practice, date, { ...day, teams: day.teams.map((t, i) => ({ ...t, ids: [...t.ids, ...added[i]] })) });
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

export const drillsOf = (practice, date) => dayOf(practice, date).drills || [];
const putDrills = (practice, date, drills) => putDay(practice, date, { ...dayOf(practice, date), drills });
export const addDrill = (practice, date, name) => (name && !drillsOf(practice, date).some((d) => d.name === name) ? putDrills(practice, date, [...drillsOf(practice, date), { name, note: "" }]) : practice);
export const patchDrill = (practice, date, name, note) => putDrills(practice, date, drillsOf(practice, date).map((d) => (d.name === name ? { ...d, note } : d)));
export const dropDrill = (practice, date, name) => putDrills(practice, date, drillsOf(practice, date).filter((d) => d.name !== name));

const plain = ({ teams, record, learn, help, drills }) => ({ teams: teams.map(({ ids, lineup, note }) => ({ ids, lineup, note: note || "" })), record, ...(learn && learn.length ? { learn } : {}), ...(help && help.length ? { help } : {}), ...(drills && drills.length ? { drills } : {}) });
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

const recordText = (r) => (r.what ? `第 ${r.team + 1} 隊，${whatText(r.what)}` : r.note);
export const helperLines = (pub, roster) => {
  const nameOf = (id) => (roster.find((e) => e.id === id) || {}).name || "？";
  const line = (label, list, text) => (list.length ? [`${label}：${list.map((x) => nameOf(x.id) + (text(x) ? `（${text(x)}）` : "")).join("、")}`] : []);
  return [
    ...line("學習", pub.learn || [], (x) => `看第 ${x.team + 1} 隊的${nameOf(x.who)}`),
    ...line("練球", (pub.help || []).filter((x) => x.do === "ball"), (x) => x.note),
    ...line("幫忙練陣型", (pub.help || []).filter((x) => x.do === "form"), (x) => `第 ${x.team + 1} 隊`),
    ...line("記錄", pub.record.filter((r) => !isWaiting(r)), recordText),
    ...line("還沒安排", pub.record.filter(isWaiting), () => ""),
  ];
};
export const pubText = (pub, date, roster) => {
  const nameOf = (id) => (roster.find((e) => e.id === id) || {}).name || "？";
  return [
    `${dayText(date)}練習`,
    ...(pub.drills ? [`\n這次練：${pub.drills.map((d) => d.name + (d.note ? `（${d.note}）` : "")).join("、")}`] : []),
    ...pub.teams.map((t, i) => `\n${freeName(i)}：${t.ids.map(nameOf).join("、") || "還沒排"}${t.note ? `\n提醒：${t.note}` : ""}`),
    ...(pub.teams.length ? helperLines(pub, roster).map((l) => `\n${l}`) : []),
  ].join("\n");
};
export const squadName = freeName;
