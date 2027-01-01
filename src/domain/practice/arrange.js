import { MODE_TURN, MODE_B2 } from "../../foundation/constants.js";
import { PRESETS, EMPTY_COURT, rotateTeam, slotRoleAt, switchMode } from "../team/team.js";
import { wearSeats } from "../team/seats.js";
import { POSITIONS } from "../team/ability.js";
import { lastNext } from "./review.js";
import { isWaiting } from "./jobs.js";
import { dayOf, lastDay, squadsOn } from "./squads.js";

const SIX = 6;
const MOST = 3;
const SIDES = "砲背(雙)";
const LEFT = "砲中(雙)";
const MIDS = ["攔中", "副攻"];
const ORDER = [1, 0, 2, 3];
const CAN = 2;

const known = (e) => !!(e.role || e.wish1 || e.wish2 || Object.values(e.able || {}).some(Boolean));
const exact = (e, pos) => {
  const mark = (e.able || {})[pos];
  if (mark) return mark === CAN ? 3 : 1;
  const marked = Object.values(e.able || {}).some(Boolean);
  const guess = e.role === pos ? 2.5 : e.wish1 === pos ? 2 : e.wish2 === pos ? 1.5 : 0;
  return marked ? Math.min(guess, 0.5) : guess;
};
export const fitOf = (e, pos) => {
  if (!known(e)) return 0.2;
  const twin = MIDS.includes(pos) ? exact(e, MIDS.find((x) => x !== pos)) * 0.8 : 0;
  return Math.max(exact(e, pos), twin);
};
const wishOf = (e, pos) => (e.wish1 === pos ? 2 : e.wish2 === pos ? 1 : 0);
const powerAt = (e, pos, levelOf) => POSITIONS[pos].need.reduce((n, k) => n + ORDER[levelOf(e.id, k) || 0], 0) / POSITIONS[pos].need.length;
const power = (e, levelOf) => Math.max(...Object.keys(POSITIONS).filter((p) => fitOf(e, p) >= 1).map((p) => powerAt(e, p, levelOf)), 0);

const rankAt = (people, pos, fun, levelOf) => {
  const sure = (e) => (fitOf(e, pos) >= 1.5 ? 1 : 0);
  const keys = (e) => (fun ? [wishOf(e, pos), sure(e), powerAt(e, pos, levelOf)] : [sure(e), powerAt(e, pos, levelOf), wishOf(e, pos)]);
  return people.map((e) => ({ e, k: [...keys(e), fitOf(e, pos)] })).filter(({ e }) => fitOf(e, pos) > 0)
    .sort((a, b) => a.k.reduce((d, v, i) => d || b.k[i] - v, 0)).map(({ e }) => e);
};

const fill = (people, mode, fun, levelOf) => {
  const seq = PRESETS[mode];
  const need = { 自由: 1 };
  seq.forEach((r) => { need[r] = (need[r] || 0) + 1; });
  const got = {};
  let left = people;
  const todo = Object.keys(need).filter((p) => p !== "舉球");
  const take = (pos) => {
    got[pos] = rankAt(left, pos, fun, levelOf).slice(0, need[pos]);
    left = left.filter((e) => !got[pos].includes(e));
  };
  take("舉球");
  while (todo.length) {
    const spare = (pos) => left.filter((e) => fitOf(e, pos) >= 1).length - need[pos] + (pos === "自由" ? 0.5 : 0);
    todo.sort((a, b) => spare(a) - spare(b));
    take(todo.shift());
  }
  return got;
};

const seat = (got, mode, levelOf) => {
  const court = [...EMPTY_COURT];
  const seq = PRESETS[mode];
  const slots = (r) => seq.map((x, i) => (x === r ? i : -1)).filter((i) => i >= 0);
  const strong = (list, pos) => [...list].sort((a, b) => powerAt(b, pos, levelOf) - powerAt(a, pos, levelOf));
  const put = (list, at) => list.forEach((e, i) => { court[at[i]] = e.id; });
  put(got.舉球, slots("舉球"));
  put(strong(got.大砲, "大砲"), slots("大砲"));
  const [ace] = slots("大砲");
  MIDS.filter((r) => got[r]).forEach((r) => {
    const near = (i) => Math.min(Math.abs(i - ace), SIX - Math.abs(i - ace));
    put(strong(got[r], r).reverse(), slots(r).sort((a, b) => near(a) - near(b)));
  });
  return court;
};

const turnCourt = (people) => {
  const court = [...EMPTY_COURT];
  const setters = people.filter((e) => fitOf(e, "舉球") >= 1.5);
  const order = setters.length === 2 ? [0, 3, 1, 2, 4, 5] : [0, 2, 4, 1, 3, 5];
  [...setters, ...people.filter((e) => !setters.includes(e))].slice(0, SIX).forEach((e, i) => { court[order[i]] = e.id; });
  return court;
};

export const lineupFor = (base, mode, court, liberoId = null) => {
  const sameShape = base.mode === mode && !base.slotRot;
  const who = {};
  court.forEach((id, z) => { if (id) who[id] = { role: slotRoleAt(PRESETS[mode], z, 0), ...(liberoId && MIDS.includes(PRESETS[mode][z]) ? { libero: true } : {}) }; });
  return {
    ...base, mode, slotRot: 0, court, liberoId, who, pri: {}, tweaks: sameShape ? base.tweaks || {} : {},
    recvMode: mode === LEFT && (!base.recvMode || base.recvMode === "R5") ? "R3" : base.recvMode || "R5",
  };
};

const makeTeam = (people, mode, fun, levelOf, base, note) => {
  if (mode === MODE_TURN) {
    const court = turnCourt(people);
    return { ids: court.filter(Boolean), lineup: lineupFor(base, mode, court), note };
  }
  const got = fill(people, mode, fun, levelOf);
  const court = seat(got, mode, levelOf);
  const libero = got.自由[0] ? got.自由[0].id : null;
  return { ids: [...court.filter(Boolean), ...(libero ? [libero] : [])], lineup: lineupFor(base, mode, court, libero), note };
};

export const modeFor = (people, before) => {
  const sure = people.filter((e) => fitOf(e, "舉球") >= 1.5).length;
  const all = people.filter((e) => fitOf(e, "舉球") >= 1).length;
  const ok = (m) => (m === MODE_TURN ? true : m === "單舉" ? sure >= 1 : m === MODE_B2 ? sure >= 2 : !!PRESETS[m] && sure >= 1 && all >= 2);
  return before.find((m) => m && ok(m)) || (ok(SIDES) ? SIDES : MODE_TURN);
};

const played = (practice, date) => {
  const d = lastDay(practice, date);
  return d ? practice.days[d].teams.flatMap((t) => [...(t.lineup.court || []), t.lineup.liberoId]).filter(Boolean) : [];
};
const funTeams = (people, practice, date, levelOf, base, note) => {
  const n = Math.min(MOST, Math.max(1, Math.floor(people.length / SIX)));
  const on = played(practice, date);
  const first = [...people].sort((a, b) => on.includes(a.id) - on.includes(b.id)).slice(0, n * SIX);
  const squads = Array.from({ length: n }, () => []);
  const wants = first.filter((e) => e.wish1 === "舉球");
  const pairs = wants.slice(0, Math.floor(wants.length / 2) * 2).slice(0, n * 2);
  pairs.forEach((e, i) => squads[Math.floor(i / 2)].push(e));
  const rest = first.filter((e) => !pairs.includes(e));
  const sets = (e) => (fitOf(e, "舉球") >= 1.5 ? 1 : 0);
  const sum = (s, f) => s.reduce((k, e) => k + f(e), 0);
  [...rest].sort((a, b) => sets(b) - sets(a) || power(b, levelOf) - power(a, levelOf)).forEach((e) => {
    const open = squads.filter((s) => s.length < SIX);
    open.sort((a, b) => (sets(e) ? sum(a, sets) - sum(b, sets) : 0) || a.length - b.length || sum(a, (x) => power(x, levelOf)) - sum(b, (x) => power(x, levelOf)));
    open[0].push(e);
  });
  return squads.map((s) => {
    if (s.filter((e) => e.wish1 === "舉球").length < 2) return makeTeam(s, MODE_TURN, true, levelOf, base, note);
    const six = makeTeam(s, SIDES, true, levelOf, base, note);
    const court = [...six.lineup.court];
    s.filter((e) => !court.includes(e.id)).forEach((e) => { court[court.indexOf(null)] = e.id; });
    return { ids: court.filter(Boolean), lineup: lineupFor(base, SIDES, court), note };
  });
};

export const arrange = (practice, roster, date, lineup, goal, levelOf) => {
  const day = dayOf(practice, date);
  const { teams, record } = squadsOn(practice, roster, date);
  const here = new Set([...teams.flatMap((t) => t.ids), ...record.filter(isWaiting).map((r) => r.id)]);
  const people = roster.filter((e) => here.has(e.id) && e.name);
  const note = (day.teams[0] || {}).note || lastNext(practice);
  const clean = { ...lineup, tweaks: lineup.tweaks || {} };
  if (goal === "fun") return funTeams(people, practice, date, levelOf, clean, note);
  const d = lastDay(practice, date);
  const last = d && practice.days[d].goal !== "fun" ? practice.days[d].teams[0].lineup : {};
  const base = last.mode ? { ...clean, mode: last.mode, recvMode: last.recvMode || clean.recvMode } : clean;
  return [makeTeam(people, modeFor(people, [last.mode, lineup.mode]), false, levelOf, base, note)];
};
export const secondTeam = (roster, teams, off, levelOf) => {
  const people = off.map((id) => roster.find((e) => e.id === id)).filter(Boolean);
  const base = { ...teams[0].lineup, tweaks: {} };
  return makeTeam(people, modeFor(people, [base.mode]), false, levelOf, base, teams[0].note);
};

export const firstLineup = (team, mode, levelOf) => {
  const people = team.roster.filter((e) => e.name && known(e));
  const { lineup } = makeTeam(people, mode, false, levelOf, {}, "");
  return wearSeats(team, mode, lineup.court, lineup.liberoId);
};

const seatedIn = (t) => [...(t.lineup.court || []), t.lineup.liberoId].filter(Boolean);
const trim = (t) => ({ ...t, ids: seatedIn(t) });
export const keepTeams = (practice, date, teams, goal) => {
  const day = dayOf(practice, date);
  const was = day.goal || "game";
  const kept = was !== goal && day.teams.length ? { ...(day.kept || {}), [was]: day.teams } : day.kept;
  return { ...practice, days: { ...practice.days, [date]: { ...day, teams, goal, ...(kept ? { kept } : {}) } } };
};
export const goalOf = (practice, date) => dayOf(practice, date).goal || "game";
export const isArranged = (practice, date) => dayOf(practice, date).teams.some((t) => seatedIn(t).length);
export const holdTeams = (practice, roster, date, lineup, levelOf) => {
  const goal = goalOf(practice, date);
  const teams = isArranged(practice, date) ? dayOf(practice, date).teams.map(trim) : arrange(practice, roster, date, lineup, goal, levelOf);
  return keepTeams(practice, date, teams, goal);
};
export const setGoal = (practice, roster, date, lineup, goal, levelOf) => {
  const p = holdTeams(practice, roster, date, lineup, levelOf);
  if (goalOf(p, date) === goal) return p;
  return keepTeams(p, date, (dayOf(p, date).kept || {})[goal] || arrange(p, roster, date, lineup, goal, levelOf), goal);
};

const reseat = (t, court, liberoId) => {
  const { lineup } = t;
  const who = {};
  court.forEach((id, z) => {
    const role = PRESETS[lineup.mode] ? slotRoleAt(PRESETS[lineup.mode], z, lineup.slotRot) : ((lineup.who || {})[lineup.court[z]] || {}).role;
    if (id) who[id] = { ...(role ? { role } : {}), ...(liberoId && MIDS.includes(role) ? { libero: true } : {}) };
  });
  return trim({ ...t, lineup: { ...lineup, court, liberoId: liberoId || null, who, pri: {} } });
};
export const swapPeople = (teams, a, b) => {
  const flip = (id) => (id === a ? b : id === b ? a : id);
  return teams.map((t) => reseat(t, t.lineup.court.map(flip), flip(t.lineup.liberoId)));
};
export const placeAt = (teams, id, i, z) => teams.map((t, j) => reseat(t,
  t.lineup.court.map((x, k) => (j === i && k === z ? id : x === id ? null : x)),
  j === i && z === "libero" ? id : t.lineup.liberoId === id ? null : t.lineup.liberoId));

const patchAt = (teams, i, fn) => teams.map((t, j) => (j === i ? fn(t) : t));
export const turnSquad = (teams, i) => patchAt(teams, i, (t) => ({ ...t, lineup: rotateTeam(t.lineup, 1) }));
export const changeMode = (teams, i, mode, roster, levelOf) => patchAt(teams, i, (t) => {
  const { lineup } = t;
  if (lineup.mode === mode) return t;
  const people = [...lineup.court, lineup.liberoId].map((id) => roster.find((e) => e.id === id)).filter(Boolean);
  if (mode === MODE_TURN || lineup.mode === MODE_TURN || !PRESETS[lineup.mode]) {
    const next = makeTeam(people, mode, false, levelOf, lineup, t.note);
    const court = [...next.lineup.court];
    const out = mode === MODE_TURN ? [] : people.filter((e) => !court.includes(e.id) && e.id !== next.lineup.liberoId);
    out.forEach((e) => { const z = court.indexOf(null); if (z >= 0) court[z] = e.id; });
    return reseat({ ...t, lineup: next.lineup }, court, next.lineup.liberoId);
  }
  const { court, slotRot } = switchMode({ ...lineup, roster: [] }, mode);
  return reseat({ ...t, lineup: { ...lineupFor(lineup, mode, court, lineup.liberoId), slotRot: slotRot || 0 } }, court, lineup.liberoId);
});
