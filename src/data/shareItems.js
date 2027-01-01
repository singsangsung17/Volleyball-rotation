import { newTeam, EMPTY_COURT } from "../domain/team/team.js";

const PUBLIC = ["id", "name", "number"];
const PLACED = ["role", "libero", "back"];

const sorted = (x) => {
  if (Array.isArray(x)) return x.map(sorted);
  if (!x || typeof x !== "object") return x;
  return Object.fromEntries(Object.keys(x).sort().map((k) => [k, sorted(x[k])]));
};
export const hashOf = (value) => {
  const text = JSON.stringify(sorted(value));
  let a = 0xdeadbeef;
  let b = 0x41c6ce57;
  for (let i = 0; i < text.length; i += 1) {
    const c = text.charCodeAt(i);
    a = Math.imul(a ^ c, 2654435761);
    b = Math.imul(b ^ c, 1597334677);
  }
  a = Math.imul(a ^ (a >>> 16), 2246822507) ^ Math.imul(b ^ (b >>> 13), 3266489909);
  b = Math.imul(b ^ (b >>> 16), 2246822507) ^ Math.imul(a ^ (a >>> 13), 3266489909);
  return (b >>> 0).toString(36) + (a >>> 0).toString(36);
};

const MARK = ":";
export const keyOf = (kind, id) => `${kind}${MARK}${id}`;
export const splitKey = (key) => ({ kind: key.slice(0, key.indexOf(MARK)), id: key.slice(key.indexOf(MARK) + 1) });
export const setId = (x) => `${x.gameId || "none"}|${x.startedAt || x.at || 0}`;
export const LINEUP = keyOf("lineup", "main");

const PRACTICE = ["plan", "leave", "day", "pub", "pick"];
export const isLooker = (me) => ["member", "helper"].includes(me.role);
export const ownId = (me) => (me.role === "helper" ? me.id : me.playerId);
export const isPracticeKind = (kind) => PRACTICE.includes(kind);
const isDate = (id) => /^\d{4}-\d\d-\d\d$/.test(id);
export const partId = (part, date) => `${part}@${date}`;
const MOST = 3;
const splitDay = (date, { teams = [], drills, ready, ...rest }) => [
  ...Array.from({ length: MOST }, (_, i) => [partId(`squad${i + 1}`, date), teams[i] || { off: true }]),
  ...(drills ? [[partId("drills", date), { list: drills }]] : []),
  ...(ready ? [[partId("ready", date), ready]] : []),
  [date, rest],
];
const joinDay = (days, id, body) => {
  if (!id.includes("@")) {
    if (!isDate(id) || body.teams) return { ...days, [id]: body };
    const { teams = [], drills, ready } = days[id] || {};
    return { ...days, [id]: { teams, ...(drills ? { drills } : {}), ...(ready ? { ready } : {}), ...body } };
  }
  const [part, date] = id.split("@");
  const day = { teams: [], ...(days[date] || {}) };
  if (part === "drills") return { ...days, [date]: { ...day, drills: body.list } };
  if (part === "ready") return { ...days, [date]: { ...day, ready: body } };
  const at = Number(part.slice(5)) - 1;
  if (body.off) return day.teams.length > at ? { ...days, [date]: { ...day, teams: day.teams.slice(0, at) } } : days;
  const teams = [...day.teams];
  while (teams.length < at) teams.push({ ids: [], lineup: body.lineup, note: "" });
  teams[at] = body;
  return { ...days, [date]: { ...day, teams } };
};
const practiceItems = (practice, me) => {
  const out = {};
  if (!practice) return out;
  if (practice.plan) out[keyOf("plan", "main")] = practice.plan;
  [["leave", practice.leaves], ["day", practice.days], ["pub", practice.pubs], ["pick", practice.picks]].forEach(([kind, all]) =>
    Object.entries(all || {}).forEach(([id, body]) => {
      if (kind === "leave" && isLooker(me) && id !== ownId(me)) return;
      if (kind === "day" && (isLooker(me) || id.includes("@"))) return;
      if (kind === "day" && isDate(id)) { splitDay(id, body).forEach(([part, x]) => { out[keyOf("day", part)] = x; }); return; }
      out[keyOf(kind, id)] = body;
    }));
  return out;
};
const putPractice = (practice, items) => {
  const out = { ...(practice || {}) };
  items.forEach(({ key, body }) => {
    const { kind, id } = splitKey(key);
    if (!body) return;
    if (kind === "plan") { out.plan = body; return; }
    if (kind === "day") { out.days = joinDay(out.days || {}, id, body); return; }
    const box = { leave: "leaves", pub: "pubs", pick: "picks" }[kind];
    out[box] = { ...(out[box] || {}), [id]: body };
  });
  return out;
};

const clean = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
const omit = (o, keys) => clean(Object.fromEntries(Object.entries(o).filter(([k]) => !keys.includes(k))));

export const lineupOf = (team) => ({
  ...omit(team, ["id", "roster", "practice", "squadNo", "squadIds"]),
  who: Object.fromEntries((team.roster || []).filter((e) => PLACED.some((k) => e[k]))
    .map((e) => [e.id, Object.fromEntries(PLACED.filter((k) => e[k]).map((k) => [k, e[k]]))])),
});

export const isHeld = (match, id) => !!match && setId(match) === id;

const liveBody = (match) => ({ gameId: match.gameId || null, setNo: match.setNo || null, name: match.name || "", us: match.us, them: match.them, set: setId(match), ...(match.part ? { part: match.part } : {}), ...(match.squad ? { squad: match.squad } : {}), ...(match.vs ? { vs: match.vs, round: match.round, first: match.rallies.length ? match.rallies[0].serving : match.serving } : {}) });
export const handBody = (match) => ({ ...liveBody(match), hand: clean(match) });

export const toItems = ({ teams, sets, games, match }, teamId, me) => {
  const team = teams.find((t) => t.id === teamId);
  if (!team) return null;
  const out = {};
  if (me.role === "captain") {
    out[keyOf("roster", "main")] = { list: team.roster.map((e) => ({ id: e.id, name: e.name || "", number: Number.isInteger(e.number) ? e.number : null })) };
    team.roster.forEach((e) => { out[keyOf("body", e.id)] = omit(e, [...PUBLIC, ...PLACED, "wishAt", "able"]); });
    team.roster.filter((e) => e.able).forEach((e) => { out[keyOf("able", e.id)] = e.able; });
  }
  team.roster.filter((e) => e.wishAt && (me.role === "captain" || e.id === me.playerId)).forEach((e) => { out[keyOf("wish", e.id)] = { wish1: e.wish1 || "", wish2: e.wish2 || "", at: e.wishAt }; });
  out[LINEUP] = lineupOf(team);
  Object.assign(out, practiceItems(team.practice, me));
  games.filter((g) => g.teamId === teamId).forEach((g) => { out[keyOf("game", g.id)] = clean(g); });
  sets.filter((x) => x.teamId === teamId && !isHeld(match, setId(x))).forEach((x) => { out[keyOf("set", setId(x))] = clean(x); });
  if (match && (!match.teamId || match.teamId === teamId)) {
    out[keyOf("live", me.id)] = liveBody(match);
  }
  return out;
};

const dropGone = (team) => {
  const ids = new Set(team.roster.map((e) => e.id));
  const court = team.court.map((id) => (ids.has(id) ? id : null));
  const liberoId = ids.has(team.liberoId) ? team.liberoId : null;
  const same = court.every((id, i) => id === team.court[i]) && liberoId === (team.liberoId || null);
  return same ? team : { ...team, court, liberoId };
};

export const squadLineup = (team) => omit(lineupOf(team), ["name", "anchors", "anchorLog", "pickLimit"]);

export const wearLineup = (team, body) => {
  const { who = {}, ...rest } = body;
  return {
    ...rest, ...(team.practice ? { practice: team.practice } : {}), id: team.id, court: rest.court || [...EMPTY_COURT],
    roster: team.roster.map((e) => ({ ...e, role: "", libero: false, back: null, ...(who[e.id] || {}) })),
  };
};

export const putTeams = (teams, items, { teamId, teamName }) => {
  const mine = items.filter(({ key }) => ["roster", "body", "wish", "able", "lineup", ...PRACTICE].includes(splitKey(key).kind));
  const had = teams.some((t) => t.id === teamId);
  if (had && !mine.length) return teams;
  const base = had ? teams.find((t) => t.id === teamId) : { ...newTeam(teamName), id: teamId };
  const pick = (kind) => mine.filter(({ key }) => splitKey(key).kind === kind);
  let team = base;
  pick("roster").filter((x) => x.body).forEach(({ body }) => {
    team = { ...team, roster: body.list.map((e) => ({ role: "", libero: false, ...(team.roster.find((x) => x.id === e.id) || {}), ...e })) };
  });
  pick("body").forEach(({ key, body }) => {
    const { id } = splitKey(key);
    team = { ...team, roster: team.roster.map((e) => (e.id === id && body ? { ...Object.fromEntries([...PUBLIC, ...PLACED].filter((k) => k in e).map((k) => [k, e[k]])), ...body, ...(e.able ? { able: e.able } : {}), ...(e.wishAt ? { wish1: e.wish1, wish2: e.wish2, wishAt: e.wishAt } : {}) } : e)) };
  });
  pick("wish").filter((x) => x.body).forEach(({ key, body }) => {
    team = { ...team, roster: team.roster.map((e) => (e.id === splitKey(key).id ? { ...e, wish1: body.wish1, wish2: body.wish2, wishAt: body.at } : e)) };
  });
  pick("able").filter((x) => x.body).forEach(({ key, body }) => {
    team = { ...team, roster: team.roster.map((e) => (e.id === splitKey(key).id ? { ...e, able: body } : e)) };
  });
  pick("lineup").filter((x) => x.body).forEach(({ body }) => { team = wearLineup(team, body); });
  const plans = mine.filter(({ key }) => isPracticeKind(splitKey(key).kind));
  if (plans.length) team = { ...team, practice: putPractice(team.practice, plans) };
  if (pick("roster").length) team = dropGone(team);
  return had ? teams.map((t) => (t.id === teamId ? team : t)) : [...teams, team];
};

const putList = (list, items, kind, idOf, teamId) => {
  const mine = new Map(items.filter(({ key }) => splitKey(key).kind === kind).map(({ key, body }) => [splitKey(key).id, body]));
  if (!mine.size) return list;
  const out = [];
  list.forEach((x) => {
    const id = idOf(x);
    if (x.teamId !== teamId || !mine.has(id)) { out.push(x); return; }
    const body = mine.get(id);
    mine.delete(id);
    if (body) out.push({ ...body, teamId });
  });
  mine.forEach((body) => { if (body) out.push({ ...body, teamId }); });
  return out;
};
export const putSets = (sets, items, { teamId }) => putList(sets, items, "set", setId, teamId);
export const putGames = (games, items, { teamId }) => putList(games, items, "game", (g) => g.id, teamId);
