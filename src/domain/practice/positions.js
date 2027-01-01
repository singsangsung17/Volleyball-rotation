import { MODE_LABEL, MODE_TURN } from "../../foundation/constants.js";
import { POSITION_KEYS } from "../team/ability.js";
import { fitOf, planOn } from "./arrange.js";

const SURE = 2;
const marks = (e) => POSITION_KEYS.filter((p) => (e.able || {})[p]);
export const playsOf = (e) => (marks(e).length ? marks(e).filter((p) => e.able[p] === SURE) : [e.role || e.wish1].filter((p) => POSITION_KEYS.includes(p)));
export const learnsOf = (e) => marks(e).filter((p) => e.able[p] !== SURE);
export const tagOf = (e, pos = "") => (playsOf(e).includes(pos) ? pos : learnsOf(e).includes(pos) ? `學${pos}` : "") || playsOf(e).join("、") || (learnsOf(e).length ? `學${learnsOf(e).join("、")}` : "");

export const canFill = (e, pos) => fitOf(e, pos) >= 1;
export const canPlay = (e, pos) => fitOf(e, pos) >= 1.5;
export const byFit = (people, pos) => (pos ? [...people].sort((a, b) => fitOf(b, pos) - fitOf(a, pos)) : people);

const label = (pos) => (POSITION_KEYS.includes(pos) ? pos : "舉球");
export const comingSpots = (practice, roster, date, lineup) => {
  const days = { ...practice.days };
  delete days[date];
  const { people, usual, lack } = planOn({ ...practice, days }, roster, date, lineup);
  const counts = POSITION_KEYS.map((pos) => [pos, people.filter((e) => playsOf(e).includes(pos)).length]);
  const lacks = POSITION_KEYS.map((pos) => [pos, lack.filter((x) => label(x) === pos).length]).filter(([, n]) => n);
  const mode = MODE_LABEL[usual] && usual !== MODE_TURN ? MODE_LABEL[usual] : null;
  return { counts, lacks, mode, twice: people.some((e) => playsOf(e).length > 1), known: counts.some(([, n]) => n) };
};
