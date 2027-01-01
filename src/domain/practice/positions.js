import { MODE_LABEL, MODE_TURN } from "../../foundation/constants.js";
import { POSITION_KEYS } from "../team/ability.js";
import { PRESETS } from "../team/team.js";
import { fitOf, planOn } from "./arrange.js";

const SURE = 2;
const marks = (e) => POSITION_KEYS.filter((p) => (e.able || {})[p]);
export const playsOf = (e) => (marks(e).length ? marks(e).filter((p) => e.able[p] === SURE) : [e.role || e.wish1].filter((p) => POSITION_KEYS.includes(p)));
export const learnsOf = (e) => marks(e).filter((p) => e.able[p] !== SURE);
export const tagOf = (e, pos = "") => (playsOf(e).includes(pos) ? pos : learnsOf(e).includes(pos) ? `學${pos}` : "") || playsOf(e).join("、") || (learnsOf(e).length ? `學${learnsOf(e).join("、")}` : "");

export const canFill = (e, pos) => fitOf(e, pos) >= 1;
export const canPlay = (e, pos) => fitOf(e, pos) >= 1.5;
export const byFit = (people, pos) => (pos ? [...people].sort((a, b) => fitOf(b, pos) - fitOf(a, pos)) : people);

const NO_RECEIVE = { "砲中(雙)": ["舉球", "攔中"], 單舉: ["舉球", "攔中", "副攻"] };
const withoutDay = (practice, date) => {
  const days = { ...practice.days };
  delete days[date];
  return { ...practice, days };
};
export const sparedOn = (practice, people, date, lineup) => {
  const { usual } = planOn(withoutDay(practice, date), people, date, lineup);
  const free = NO_RECEIVE[usual];
  if (!free) return { ids: [], text: "" };
  const spots = [...PRESETS[usual], "自由"];
  const out = people.map((e) => ({ e, at: [...playsOf(e), ...learnsOf(e)].filter((p) => spots.includes(p)) }))
    .filter((x) => x.at.length && x.at.every((p) => free.includes(p)));
  const names = free.filter((p) => out.some((x) => x.at.includes(p)));
  return { ids: out.map((x) => x.e.id), text: `打 ${MODE_LABEL[usual]}，${names.join("、")}不用接發` };
};

const label = (pos) => (POSITION_KEYS.includes(pos) ? pos : "舉球");
export const comingSpots = (practice, roster, date, lineup) => {
  const { people, usual, lack } = planOn(withoutDay(practice, date), roster, date, lineup);
  const counts = POSITION_KEYS.map((pos) => [pos, people.filter((e) => playsOf(e).includes(pos)).length]);
  const lacks = POSITION_KEYS.map((pos) => [pos, lack.filter((x) => label(x) === pos).length]).filter(([, n]) => n);
  const mode = MODE_LABEL[usual] && usual !== MODE_TURN ? MODE_LABEL[usual] : null;
  return { counts, lacks, mode, twice: people.some((e) => playsOf(e).length > 1), known: counts.some(([, n]) => n) };
};
