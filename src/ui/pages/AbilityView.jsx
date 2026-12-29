import { C } from "../../foundation/constants.js";
import { ABILITIES, abilityOf, whoNeeds } from "../../domain/team/ability.js";
import { RATED, STRONG_PR, WEAK_PR, rankItem } from "../../domain/match/rating.js";
import { btn, title, hint, pick } from "../theme.js";
import { Level } from "../components/Level.jsx";

export function AbilityView({ roster, sets, item, setItem, onPerson }) {
  const a = abilityOf(item);
  const ranked = rankItem(item, roster, sets);
  const rest = roster.filter((e) => !ranked.some((x) => x.id === e.id));
  const nameOf = (id) => (roster.find((e) => e.id === id) || {}).name || "？";
  const row = (id, rank, text, level) => (
    <li key={id} className="flex items-center gap-2" style={{ borderTop: `1px solid ${C.edge}`, padding: "8px 0" }}>
      <span style={{ width: 22, color: C.muted, textAlign: "right" }}>{rank}</span>
      <div style={{ flex: 1, minWidth: 0 }}>
        <button onClick={() => onPerson(id)} aria-label={`看 ${nameOf(id)}`} style={{ ...btn, border: "none", background: "none", padding: 0, fontSize: 16, fontWeight: 800 }}>{nameOf(id)}</button>
        <div style={hint}>{text}</div>
      </div>
      <Level v={level} />
    </li>
  );
  return (
    <div>
      <div className="flex gap-1 flex-wrap" role="group" aria-label="選一個項目">
        {ABILITIES.map((x) => (
          <button key={x.k} onClick={() => setItem(x.k)} aria-pressed={x.k === item} style={pick(x.k === item)}>{x.name}</button>
        ))}
      </div>
      <div style={{ ...title, fontSize: 24, marginTop: 16 }}>{a.name}</div>
      <div style={hint}>{whoNeeds(item)}</div>
      <div style={{ ...hint, margin: "4px 0 12px" }}>
        {RATED[item]
          ? `照${RATED[item].by}，跟隊上有數據的人比。PR ${STRONG_PR} 以上是強，PR ${WEAK_PR} 以下是弱，中間是普通。`
          : "這一項還沒有算法，先當作不確定。"}
      </div>
      <ol aria-label={`${a.name}排名`} style={{ listStyle: "none", margin: 0, padding: 0 }}>
        {ranked.map((x) => row(x.id, x.rank, `${x.text}・PR ${x.pr}`, x.level))}
        {rest.map((e) => row(e.id, "", RATED[item] ? "還沒有比賽數據" : "", 0))}
      </ol>
    </div>
  );
}
