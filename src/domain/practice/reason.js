import { roleOfSeat } from "../team/seats.js";
import { POSITION_KEYS } from "../team/ability.js";
import { CLOSE, sureOf } from "./arrange.js";

const SAY = { serve: "發球比較好", receive: "接發比較穩", attack: "攻擊比較好", gift: "失誤比較少", setting: "舉球時比較會得分" };
const SHOWN = 3;

const seatsOf = ({ lineup }) => [...lineup.court.map((id, z) => [id, roleOfSeat(lineup, z)]), [lineup.liberoId, "自由"]]
  .filter(([id, pos]) => id && POSITION_KEYS.includes(pos));
const namesOf = (list) => `${list.slice(0, SHOWN).map((e) => e.name).join("、")}${list.length > SHOWN ? `等 ${list.length} 個人` : ""}`;

export const reasonOf = (team, rest, roster, values, must = []) => {
  const seats = seatsOf(team);
  if (!seats.some(([id]) => values.seen(id))) return null;
  const edges = seats.filter(([id]) => values.seen(id) && !must.includes(id)).flatMap(([id, pos]) => {
    const e = roster.find((x) => x.id === id);
    const rivals = e ? rest.filter((x) => values.seen(x.id) && sureOf(x, pos) && sureOf(x, pos) === sureOf(e, pos)) : [];
    if (!rivals.length) return [];
    const value = (x) => values.valueOf(x.id, pos);
    const rival = rivals.reduce((a, b) => (value(b) > value(a) ? b : a));
    return [{ e, pos, rival, ahead: value(e) - value(rival) }];
  }).filter((x) => x.ahead >= CLOSE).sort((a, b) => b.ahead - a.ahead);
  const fresh = rest.filter((e) => !values.seen(e.id));
  const wait = fresh.length ? `${namesOf(fresh)}還沒有比賽資料。` : "";
  if (!edges.length) return wait || null;
  const [{ e, pos, rival }] = edges;
  const [mine, other] = [values.partsOf(e.id, pos), values.partsOf(rival.id, pos)];
  const why = Object.keys(SAY).sort((a, b) => mine[b] - other[b] - (mine[a] - other[a]))[0];
  return `${pos}先上${e.name}，${SAY[why]}。${wait}`;
};
