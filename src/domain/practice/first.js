import { POSITION_KEYS } from "../team/ability.js";
import { PRESETS } from "../team/team.js";
import { CLOSE, sureOf } from "./arrange.js";

const PAIRS = ["大砲", "攔中", "舉球"];
const seatsFor = (mode, pos) => (PRESETS[mode] || []).filter((r) => r === pos).length || (PAIRS.includes(pos) ? 2 : 1);

export const firstUp = (roster, mode, values) => POSITION_KEYS.map((pos) => {
  const able = roster.filter((e) => e.name && sureOf(e, pos));
  const people = able.filter((e) => values.seen(e.id)).map((e) => ({ id: e.id, name: e.name, sure: sureOf(e, pos), value: values.valueOf(e.id, pos), balls: values.ballsOf(e.id) }))
    .sort((a, b) => b.sure - a.sure || b.value - a.value);
  const first = people.slice(0, seatsFor(mode, pos));
  const last = first[first.length - 1];
  return { pos, people, first, near: people.slice(first.length).filter((x) => x.sure === last.sure && last.value - x.value < CLOSE), fresh: able.filter((e) => !values.seen(e.id)).map((e) => e.name) };
}).filter((r) => r.people.length || r.fresh.length);
