import { MODE_B2, MODE_LABEL, MODE_TURN } from "../../foundation/constants.js";
import { PRESETS, EMPTY_COURT, rotateTeam, slotRoleAt, switchMode } from "../team/team.js";
import { guardRole, roleOfSeat, wearSeats } from "../team/seats.js";
import { POSITIONS } from "../team/ability.js";
import { leaveOf } from "./practice.js";
import { lastNext } from "./review.js";
import { isWaiting } from "./jobs.js";
import { dayOf, lastDay, squadsOn } from "./squads.js";

export const CLOSE = 0.3;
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
  const twin = pos === "副攻" ? exact(e, "攔中") * 0.8 : pos === "攔中" ? Math.min(exact(e, "副攻") * 0.8, 0.9) : 0;
  return Math.max(exact(e, pos), twin);
};
const wishOf = (e, pos) => (e.wish1 === pos ? 2 : e.wish2 === pos ? 1 : 0);
export const sureOf = (e, pos) => [1.5, 1].filter((x) => fitOf(e, pos) >= x).length;
export const powerAt = (e, pos, levelOf) => POSITIONS[pos].need.reduce((n, k) => n + ORDER[levelOf(e.id, k) || 0], 0) / POSITIONS[pos].need.length;
const power = (e, levelOf) => Math.max(...Object.keys(POSITIONS).filter((p) => fitOf(e, p) >= 1).map((p) => powerAt(e, p, levelOf)), 0);

const LEARN = "練舉";
const PLAN = [SIDES, "單舉", MODE_TURN];
const marked = (e) => Object.values(e.able || {}).some(Boolean);
const canPlay = (e, pos) => {
  if (pos === LEARN) return canPlay(e, "舉球") || (e.able || {}).舉球 > 0;
  if (pos === "副攻" && canPlay(e, "攔中")) return true;
  return marked(e) ? e.able[pos] === CAN : [e.role, e.wish1, e.wish2].includes(pos);
};
const slotsOf = (mode) => {
  const seq = [...PRESETS[mode]];
  if (mode === SIDES) seq[seq.lastIndexOf("舉球")] = LEARN;
  return Object.keys(POSITIONS).concat(LEARN).flatMap((pos) => seq.filter((x) => x === pos));
};
export const missing = (people, slots) => {
  const holds = new Map();
  const seatAt = (i, seen) => people.some((e) => {
    if (seen.has(e) || !canPlay(e, slots[i])) return false;
    seen.add(e);
    if (holds.has(e) && !seatAt(holds.get(e), seen)) return false;
    holds.set(e, i);
    return true;
  });
  return slots.filter((_, i) => !seatAt(i, new Set()));
};
const lackOf = (people, mode) => (mode === MODE_TURN ? [] : missing(people, slotsOf(mode)));
export const planFor = (people, usual) => {
  const ok = (m) => !!PRESETS[m] && !lackOf(people, m).length;
  return { usual, mode: ok(usual) ? usual : PLAN.find(ok), lack: lackOf(people, PRESETS[usual] ? usual : SIDES) };
};

const firstOf = (list) => list.reduce((a, b) => {
  const d = b.k.map((v, i) => v - a.k[i]).find(Boolean) || 0;
  return d > 0 ? b : a;
});
const rankAt = (people, pos, fun, strength) => {
  const rows = people.filter((e) => fitOf(e, pos) > 0).map((e) => ({ e, sure: sureOf(e, pos), v: strength(e, pos), wish: wishOf(e, pos), fit: fitOf(e, pos) }));
  const out = [];
  while (rows.length) {
    const top = Math.max(...rows.map((x) => x.sure));
    const most = Math.max(...rows.filter((x) => x.sure === top).map((x) => x.v));
    const near = fun ? rows : rows.filter((x) => x.sure === top && x.v > most - CLOSE);
    const next = firstOf(near.map((x) => ({ x, k: fun ? [x.wish, x.sure, x.v, x.fit] : [x.wish, x.v, x.fit] }))).x;
    out.push(next.e);
    rows.splice(rows.indexOf(next), 1);
  }
  return out;
};

const needOf = (mode) => {
  const need = { 自由: 1 };
  PRESETS[mode].forEach((r) => { need[r] = (need[r] || 0) + 1; });
  return need;
};
const slotsLeft = (mode, fixed) => Object.entries(fixed).flatMap(([pos, list]) => list.map(() => pos)).reduce((slots, pos) => {
  const i = slots.includes(pos) ? slots.indexOf(pos) : pos === "舉球" ? slots.indexOf(LEARN) : -1;
  return i < 0 ? slots : slots.filter((_, j) => j !== i);
}, slotsOf(mode));
const COST = { out: 1000, sure: 10, some: 4, hole: 8 };
const fixSpots = (people, must, mode, strength) => {
  const mine = people.filter((e) => must.includes(e.id));
  const others = people.filter((e) => !mine.includes(e));
  const need = needOf(mode);
  let best = null;
  const go = (i, fixed, score) => {
    if (i === mine.length) {
      const sum = score - COST.hole * missing(others, slotsLeft(mode, fixed)).length;
      if (!best || sum > best.sum) best = { sum, fixed };
      return;
    }
    const e = mine[i];
    Object.keys(need).filter((pos) => (fixed[pos] || []).length < need[pos] && (pos !== "自由" || fitOf(e, pos) >= 1)).forEach((pos) => {
      const gain = (canPlay(e, pos) ? COST.sure : fitOf(e, pos) >= 1 ? COST.some : 0) + wishOf(e, pos) * CLOSE + strength(e, pos);
      go(i + 1, { ...fixed, [pos]: [...(fixed[pos] || []), e] }, score + gain);
    });
    go(i + 1, fixed, score - COST.out);
  };
  go(0, {}, 0);
  return best.fixed;
};

const fill = (people, mode, fun, strength, fixed = {}) => {
  const need = needOf(mode);
  const got = {};
  const held = Object.values(fixed).flat();
  const seats = slotsLeft(mode, fixed);
  let left = people.filter((e) => !held.includes(e));
  const todo = Object.keys(need).filter((p) => p !== "舉球");
  const waits = (done, n) => seats.filter((x) => (x === LEARN ? "舉球" : x) !== done && !got[x === LEARN ? "舉球" : x]).concat(Array(n).fill(done === "舉球" && mode === SIDES ? LEARN : done));
  const take = (pos) => {
    const mine = [...(fixed[pos] || [])];
    while (mine.length < need[pos]) {
      const after = pos === "自由" ? waits(pos, 0) : waits(pos, need[pos] - mine.length - 1);
      const now = missing(left, pos === "自由" ? after : after.concat(pos)).length;
      const ranked = rankAt(left, pos, fun, strength);
      const e = fun ? ranked[0] : ranked.find((x) => missing(left.filter((y) => y !== x), after).length <= now);
      if (!e) break;
      mine.push(e);
      left = left.filter((x) => x !== e);
    }
    got[pos] = mine;
  };
  take("舉球");
  while (todo.length) {
    const spare = (pos) => left.filter((e) => fitOf(e, pos) >= 1).length - need[pos] + (fixed[pos] || []).length + (pos === "自由" ? 0.5 : 0);
    todo.sort((a, b) => spare(a) - spare(b));
    take(todo.shift());
  }
  return got;
};

const seat = (got, mode, strength) => {
  const court = [...EMPTY_COURT];
  const seq = PRESETS[mode];
  const slots = (r) => seq.map((x, i) => (x === r ? i : -1)).filter((i) => i >= 0);
  const strong = (list, pos) => [...list].sort((a, b) => strength(b, pos) - strength(a, pos));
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

const total = (court, scoreOf) => court.reduce((n, id, i) => n + (id ? scoreOf(id) : -1) * (SIX - i), 0);
const TINY = 1e-9;
const first = (court, scoreOf) => (court[0] ? scoreOf(court[0]) : -1);
const serveFirst = (lineup, scoreOf) => {
  const { court, mode } = lineup;
  const flip = (list, zones) => list.map((id, i) => (zones.includes(i) ? list[(i + 3) % SIX] : id));
  const free = mode === MODE_TURN ? [court]
    : [court, ...(PRESETS[mode][3] === "舉球" ? [flip(court, [0, 3])] : []), ...(mode === "單舉" ? [flip(court, [1, 2, 4, 5])] : [])];
  let best = null;
  free.forEach((list) => {
    let t = { ...lineup, court: list };
    for (let k = 0; k < SIX; k += 1) {
      const gain = best ? first(t.court, scoreOf) - first(best.court, scoreOf) || total(t.court, scoreOf) - total(best.court, scoreOf) : 1;
      if (gain > TINY) best = t;
      t = rotateTeam(t, 1);
    }
  });
  return best;
};

const seatsOf = (t) => ({
  court: t.court, liberoId: t.liberoId, backSets: t.mode === MODE_B2,
  roles: t.court.map((_, z) => slotRoleAt(PRESETS[t.mode], z, t.slotRot)),
  libs: t.court.flatMap((id, z) => (id && t.who[id].libero ? [z] : [])),
});
const bestSeats = (lineup, scoreOf, chanceOf) => {
  const seq = PRESETS[lineup.mode];
  const flip = (list, z) => list.map((id, i) => (i % 3 === z ? list[(i + 3) % SIX] : id));
  const courts = [0, 1, 2].filter((z) => seq[z] === seq[z + 3]).reduce((all, z) => [...all, ...all.map((c) => flip(c, z))], [lineup.court]);
  const start = (court) => {
    let [t, top] = [{ ...lineup, court }, null];
    for (let k = 0; k < SIX; k += 1) {
      if (!top || first(t.court, scoreOf) - first(top.court, scoreOf) > TINY) top = t;
      t = rotateTeam(t, 1);
    }
    return top;
  };
  return courts.map(start).map((t) => ({ t, chance: chanceOf(seatsOf(t)) })).reduce((a, b) => (b.chance - a.chance > TINY ? b : a)).t;
};

const turnCourt = (people) => {
  const court = [...EMPTY_COURT];
  const setters = people.filter((e) => fitOf(e, "舉球") >= 1.5);
  const order = setters.length === 2 ? [0, 3, 1, 2, 4, 5] : [0, 2, 4, 1, 3, 5];
  [...setters, ...people.filter((e) => !setters.includes(e))].slice(0, SIX).forEach((e, i) => { court[order[i]] = e.id; });
  return court;
};

export const recvFor = (mode, recvMode) => (mode === LEFT && (!recvMode || recvMode === "R5") ? "R3" : recvMode || "R5");
export const lineupFor = (base, mode, court, liberoId = null) => {
  const sameShape = base.mode === mode;
  const who = {};
  court.forEach((id, z) => { if (id) who[id] = { role: slotRoleAt(PRESETS[mode], z, 0), ...(liberoId && PRESETS[mode][z] === guardRole(mode) ? { libero: true } : {}) }; });
  const turned = (map) => rotateTeam({ court: EMPTY_COURT, tweaks: map }, -(base.slotRot || 0)).tweaks;
  const kept = (key) => (!base[key] ? {} : { [key]: sameShape ? turned(base[key]) : {} });
  return {
    ...base, mode, slotRot: 0, court, liberoId, who, pri: {}, tweaks: sameShape ? turned(base.tweaks) : {}, ...kept("moved"), ...kept("why"),
    recvMode: recvFor(mode, base.recvMode),
  };
};

const bestOf = (e, strength) => Math.max(...Object.keys(POSITIONS).filter((p) => fitOf(e, p) >= 1).map((p) => strength(e, p)), -SIX);
const sixOf = (people, strength) => {
  const sets = (e) => (fitOf(e, "舉球") >= 1.5 ? 1 : 0);
  return [...people].sort((a, b) => sets(b) - sets(a) || bestOf(b, strength) - bestOf(a, strength)).slice(0, SIX);
};
const makeTeam = (people, mode, fun, levelOf, base, note, scoreOf = () => 0, values = null, must = []) => {
  const strength = values && !fun ? (e, pos) => values.valueOf(e.id, pos) : (e, pos) => powerAt(e, pos, levelOf);
  if (mode === MODE_TURN) {
    const keep = people.filter((e) => must.includes(e.id)).slice(0, SIX);
    const six = keep.length ? [...keep, ...sixOf(people.filter((e) => !keep.includes(e)), strength)].slice(0, SIX) : values && !fun ? sixOf(people, strength) : people;
    const court = turnCourt([...six].sort((a, b) => scoreOf(b.id) - scoreOf(a.id)));
    return { ids: court.filter(Boolean), lineup: serveFirst(lineupFor(base, mode, court), scoreOf), note };
  }
  const got = fill(people, mode, fun, strength, must.length ? fixSpots(people, must, mode, strength) : {});
  const court = seat(got, mode, strength);
  const libero = got.自由[0] ? got.自由[0].id : null;
  const planned = lineupFor(base, mode, court, libero);
  return { ids: [...court.filter(Boolean), ...(libero ? [libero] : [])], lineup: values && values.chanceOf && !fun ? bestSeats(planned, scoreOf, values.chanceOf) : serveFirst(planned, scoreOf), note };
};

const usualOf = (practice, roster, date, formal) => {
  const d = lastDay(practice, date);
  const last = d && practice.days[d].goal !== "fun" ? practice.days[d].teams[0].lineup.mode : null;
  if (!last || !PRESETS[formal] || last === formal) return last || formal || null;
  const came = roster.filter((e) => e.name && !leaveOf(practice, e.id, d));
  return lackOf(came, formal).length ? formal : last;
};

const played = (practice, date) => {
  const d = lastDay(practice, date);
  return d ? practice.days[d].teams.flatMap((t) => [...(t.lineup.court || []), t.lineup.liberoId]).filter(Boolean) : [];
};
const rotateBack = (lineup) => lineup.court.map((_, i) => lineup.court[(i - lineup.slotRot + SIX) % SIX]);
const funTeams = (people, practice, date, levelOf, base, note, scoreOf) => {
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
    if (s.filter((e) => e.wish1 === "舉球").length < 2) return makeTeam(s, MODE_TURN, true, levelOf, base, note, scoreOf);
    const six = makeTeam(s, SIDES, true, levelOf, base, note);
    const court = rotateBack(six.lineup);
    s.filter((e) => !court.includes(e.id)).forEach((e) => { court[court.indexOf(null)] = e.id; });
    return { ids: court.filter(Boolean), lineup: serveFirst(lineupFor(base, SIDES, court), scoreOf), note };
  });
};

const comers = (practice, roster, date) => {
  const { teams, record } = squadsOn(practice, roster, date);
  const here = new Set([...teams.flatMap((t) => t.ids), ...record.filter(isWaiting).map((r) => r.id)]);
  return roster.filter((e) => here.has(e.id) && e.name);
};
const byPower = (people, levelOf) => [...people].sort((a, b) => power(b, levelOf) - power(a, levelOf));
export const planOn = (practice, roster, date, lineup) => {
  const people = comers(practice, roster, date);
  return { ...planFor(people, usualOf(practice, roster, date, lineup.mode)), people };
};

export const arrange = (practice, roster, date, lineup, goal, levelOf, scoreOf = () => 0, values = null, { must = [], mode: asked = null } = {}) => {
  const day = dayOf(practice, date);
  const note = (day.teams[0] || {}).note || lastNext(practice);
  const clean = { ...lineup, tweaks: lineup.tweaks || {} };
  const { people, mode: fits } = planOn(practice, roster, date, lineup);
  const mode = asked || fits;
  if (goal === "fun") return funTeams(people, practice, date, levelOf, clean, note, scoreOf);
  const d = lastDay(practice, date);
  const last = d && practice.days[d].goal !== "fun" ? practice.days[d].teams[0].lineup : {};
  const base = last.mode === mode && last.recvMode ? { ...clean, recvMode: last.recvMode } : clean;
  return [makeTeam(byPower(people, levelOf), mode, false, levelOf, base, note, scoreOf, values, must)];
};
export const secondTeam = (roster, teams, off, levelOf, scoreOf = () => 0, values = null) => {
  const people = off.map((id) => roster.find((e) => e.id === id)).filter(Boolean);
  const base = { ...teams[0].lineup, tweaks: {} };
  delete base.moved;
  delete base.why;
  return makeTeam(byPower(people, levelOf), planFor(people, base.mode).mode, false, levelOf, base, teams[0].note, scoreOf, values);
};

const lackText = (lack) => [...new Set(lack.map((x) => (x === LEARN ? "舉球" : x)))]
  .map((pos) => `${lack.filter((x) => (x === LEARN ? "舉球" : x) === pos).length} 個${pos}`).join("、");
export const secondSay = (people, usual, lineup) => {
  const { mode, lack } = planFor(people, usual);
  return lineup.mode === mode && mode !== usual && lack.length ? `這幾個人打 ${MODE_LABEL[usual]}少 ${lackText(lack)}，先排${mode === MODE_TURN ? "" : " "}${MODE_LABEL[mode]}。` : null;
};

const QUICK = [LEFT, "中砲(雙)", "砲中背(雙)", "單舉"];
const ENOUGH = 30;
const SHAKY = 0.3;
const STEADY = 0.15;
const passersOf = (lineup) => [
  ...lineup.court.filter((id) => id && !["舉球", ...(lineup.mode === LEFT ? ["攔中"] : []), ...(lineup.mode === "單舉" ? ["副攻"] : [])].includes(((lineup.who || {})[id] || {}).role)),
  lineup.liberoId,
].filter(Boolean);
const SEEN = 20;
export const shakyOf = (lineup, must, lateOf) => passersOf(lineup).filter((id) => must.includes(id)).map((id) => ({ id, ...lateOf(id) }))
  .filter((x) => x.total >= SEEN && x.part / x.total >= SHAKY).sort((a, b) => b.part / b.total - a.part / a.total)[0] || null;
export const adviceOf = ({ people, usual, mode, lack }, lineup, missOf) => {
  const name = (m) => MODE_LABEL[m];
  if (lineup.mode === mode && usual !== mode) {
    if (people.length < SIX) return `這次只有 ${people.length} 個人，先排${name(mode)}。`;
    if (!people.some((e) => fitOf(e, "舉球") >= 1)) return "還不知道誰會舉球，先排輪舉。到「球員」點人，勾會打的位置，就會照位置排。";
    if (usual) return `平常打 ${name(usual)}，這次少 ${lackText(lack)}，先排 ${name(mode)}。`;
    return lack.length ? `要打 ${name(SIDES)}還少 ${lackText(lack)}，先排 ${name(mode)}。` : `還沒有平常打的陣形，先排 ${name(mode)}。`;
  }
  const all = passersOf(lineup).map(missOf);
  const n = all.reduce((k, x) => k + x.total, 0);
  const rate = n >= ENOUGH ? all.reduce((k, x) => k + x.part, 0) / n : null;
  if (rate === null) return null;
  const ten = `接發球每 10 球失誤 ${Math.round(rate * 100) / 10} 球`;
  if (rate >= SHAKY && QUICK.includes(lineup.mode) && !lackOf(people, SIDES).length) return `${ten}，偏多，可以先打 ${name(SIDES)}。`;
  if (rate <= STEADY && lineup.mode === SIDES && !lackOf(people, LEFT).length) return `${ten}，很穩，可以試 ${name(LEFT)}。`;
  return null;
};

export const firstLineup = (team, mode, levelOf, scoreOf, values = null) => {
  const people = team.roster.filter((e) => e.name && known(e));
  const { lineup } = makeTeam(people, mode, false, levelOf, {}, "", scoreOf, values);
  return wearSeats(team, mode, lineup.court, lineup.liberoId, lineup.slotRot);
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
export const holdTeams = (practice, roster, date, lineup, levelOf, scoreOf, values) => {
  const goal = goalOf(practice, date);
  const teams = isArranged(practice, date) ? dayOf(practice, date).teams.map(trim) : arrange(practice, roster, date, lineup, goal, levelOf, scoreOf, values);
  return keepTeams(practice, date, teams, goal);
};
export const setGoal = (practice, roster, date, lineup, goal, levelOf, scoreOf, values) => {
  const p = isArranged(practice, date) ? holdTeams(practice, roster, date, lineup, levelOf, scoreOf, values) : practice;
  if (isArranged(p, date) && goalOf(p, date) === goal) return p;
  return keepTeams(p, date, (dayOf(p, date).kept || {})[goal] || arrange(p, roster, date, lineup, goal, levelOf, scoreOf, values), goal);
};

const reseat = (t, court, liberoId) => {
  const { lineup } = t;
  const who = {};
  court.forEach((id, z) => {
    const role = PRESETS[lineup.mode] ? slotRoleAt(PRESETS[lineup.mode], z, lineup.slotRot) : ((lineup.who || {})[lineup.court[z]] || {}).role;
    if (id) who[id] = { ...(role ? { role } : {}), ...(liberoId && role && role === guardRole(lineup.mode) ? { libero: true } : {}) };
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
export const turnSquad = (teams, i, step = 1) => patchAt(teams, i, (t) => ({ ...t, lineup: rotateTeam(t.lineup, step) }));
const shapeOf = ({ mode, court, liberoId, slotRot }) => ({ mode, court: mode === MODE_TURN ? rotateBack({ court, slotRot: slotRot || 0 }) : court, liberoId: liberoId || null });
const originOf = (t) => {
  const { from } = t;
  const now = shapeOf(t.lineup);
  if (!from || from.shape.mode !== now.mode) return t;
  const was = { ...t, lineup: from.lineup };
  if (now.mode !== MODE_TURN) return [...now.court, now.liberoId].join() === [...from.shape.court, from.shape.liberoId].join() ? was : t;
  const first = [...from.lineup.court, from.lineup.liberoId];
  const came = now.court.filter((id) => id && !from.shape.court.includes(id) && !first.includes(id));
  const gone = from.shape.court.filter((id) => id && !now.court.includes(id));
  const swap = (id) => (id && gone.includes(id) && came[gone.indexOf(id)]) || id;
  return came.length ? reseat(was, from.lineup.court.map(swap), swap(from.lineup.liberoId)) : was;
};
const convert = (t, mode, roster, levelOf, scoreOf, values) => {
  const { lineup } = t;
  const people = [...lineup.court, lineup.liberoId].map((id) => roster.find((e) => e.id === id)).filter(Boolean);
  if (mode === MODE_TURN || lineup.mode === MODE_TURN || !PRESETS[lineup.mode]) {
    const next = makeTeam(people, mode, false, levelOf, lineup, t.note, scoreOf, values);
    const court = [...next.lineup.court];
    const out = mode === MODE_TURN ? [] : people.filter((e) => !court.includes(e.id) && e.id !== next.lineup.liberoId);
    out.forEach((e) => { const z = court.indexOf(null); if (z >= 0) court[z] = e.id; });
    return reseat({ ...t, lineup: next.lineup }, court, next.lineup.liberoId);
  }
  const { court, slotRot } = switchMode({ ...lineup, roster: [] }, mode);
  return reseat({ ...t, lineup: { ...lineupFor(lineup, mode, court, lineup.liberoId), slotRot: slotRot || 0 } }, court, lineup.liberoId);
};
export const changeMode = (teams, i, mode, roster, levelOf, scoreOf, values) => patchAt(teams, i, (t) => {
  if (t.lineup.mode === mode) return t;
  const first = { ...originOf(t) };
  delete first.from;
  if (first.lineup.mode === mode) return trim(first);
  const next = convert(first, mode, roster, levelOf, scoreOf, values);
  return first.lineup.mode ? { ...next, from: { lineup: first.lineup, shape: shapeOf(next.lineup) } } : next;
});

export const mustOn = (practice, date) => dayOf(practice, date).must || [];
const putMust = (practice, date, must) => ({ ...practice, days: { ...practice.days, [date]: { ...dayOf(practice, date), must } } });
export const keepByHand = (practice, date, teams, goal) => {
  const before = dayOf(practice, date).teams.flatMap(seatedIn);
  const after = teams.flatMap(seatedIn);
  const must = [...mustOn(practice, date).filter((id) => !before.includes(id) || after.includes(id)), ...after.filter((id) => !before.includes(id))];
  return keepTeams(goal === "game" ? putMust(practice, date, [...new Set(must)]) : practice, date, teams, goal);
};
export const arrangeWith = (practice, roster, date, lineup, pick, levelOf, scoreOf, values) => {
  const was = goalOf(practice, date) === "game" ? dayOf(practice, date).teams.length : 1;
  const { people } = planOn(practice, roster, date, lineup);
  const teams = arrange(practice, roster, date, lineup, "game", levelOf, scoreOf, values, pick);
  while (teams.length < was) {
    const off = people.map((e) => e.id).filter((id) => !teams.some((t) => t.ids.includes(id)));
    if (off.length < SIX) break;
    teams.push(secondTeam(roster, teams, off, levelOf, scoreOf, values));
  }
  return keepTeams(putMust(practice, date, pick.must), date, teams, "game");
};
export const pickFull = (people, must, mode) => {
  const mine = people.filter((e) => must.includes(e.id));
  const spare = mode !== MODE_TURN && [...mine].some((e) => canPlay(e, "自由"));
  return {
    full: mine.length >= SIX + (spare ? 1 : 0),
    may: (e) => must.includes(e.id) || mine.length < SIX || (mode !== MODE_TURN && mine.length === SIX && (spare || canPlay(e, "自由"))),
  };
};

export const gapsOn = (practice, roster, date) => {
  const day = dayOf(practice, date);
  return squadsOn(practice, roster, date).teams.flatMap((t, i) => [
    ...t.lineup.court.flatMap((id, z) => (id ? [] : [{ i, z, pos: roleOfSeat(t.lineup, z) }])),
    ...(!t.lineup.liberoId && day.teams[i].lineup.liberoId ? [{ i, z: "libero", pos: "自由" }] : []),
  ]);
};
export const fillGaps = (practice, roster, date, levelOf, values) => {
  const { teams, record } = squadsOn(practice, roster, date);
  const strength = values ? (e, pos) => values.valueOf(e.id, pos) : (e, pos) => powerAt(e, pos, levelOf);
  let free = record.filter(isWaiting).map((r) => roster.find((e) => e.id === r.id));
  const able = (pos) => (pos ? free.filter((e) => fitOf(e, pos) >= 1).length : free.length);
  const gaps = gapsOn(practice, roster, date).sort((a, b) => able(a.pos) - able(b.pos));
  const filled = gaps.reduce((list, { i, z, pos }) => {
    const [top] = pos ? rankAt(free, pos, false, strength) : [];
    const e = top && fitOf(top, pos) >= 1 ? top : z === "libero" ? null : [...free].sort((a, b) => bestOf(b, strength) - bestOf(a, strength))[0];
    if (!e) return list;
    free = free.filter((x) => x !== e);
    return placeAt(list, e.id, i, z);
  }, teams.map((t) => { const out = { ...t }; delete out.away; return out; }));
  return keepTeams(practice, date, filled.map(trim), goalOf(practice, date));
};
