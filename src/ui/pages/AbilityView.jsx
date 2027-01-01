import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { ABILITIES, abilityOf } from "../../domain/team/ability.js";
import { FEW, RATED, STRONG_PR, WEAK_PR, rankItem } from "../../domain/match/rating.js";
import { ACCENT, btn, title, hint, link, pick } from "../theme.js";

const TAG = { 3: ["強", ACCENT], 1: ["弱", C.red] };

export function AbilityView({ roster, sets, item, setItem, onPerson }) {
  const [how, setHow] = useState(false);
  const ranked = rankItem(item, roster, sets);
  const few = ranked.length < FEW;
  const rest = roster.filter((e) => e.name && !ranked.some((x) => x.id === e.id));
  const nameOf = (id) => (roster.find((e) => e.id === id) || {}).name || "？";
  const rated = RATED[item];
  const by = rated && rated.by.split("（")[0];
  return (
    <div>
      <div className="flex gap-1 flex-wrap" role="group" aria-label="選一個項目">
        {ABILITIES.map((x) => (
          <button key={x.k} onClick={() => setItem(x.k)} aria-pressed={x.k === item} style={pick(x.k === item)}>{x.name}</button>
        ))}
      </div>
      <div style={{ ...title, fontSize: 24, marginTop: 16 }}>{abilityOf(item).name}</div>
      <div style={hint}>{!rated ? "這一項還沒有算法，之後再放。" : !ranked.length ? "還沒有比賽數據，記了比賽就有。" : `看比賽：${by}${item === "std" ? "" : "，高的在上面"}`}</div>
      <ol aria-label={`${abilityOf(item).name}排名`} style={{ listStyle: "none", margin: "6px 0 0", padding: 0 }}>
        {ranked.map((x) => {
          const tag = !few && TAG[x.level];
          return (
            <li key={x.id} className="flex items-center" style={{ borderBottom: `1px solid ${C.edge}`, gap: 10, fontSize: 17 }}>
              <span style={{ width: 22, fontSize: 15, color: C.muted }}>{x.rank}</span>
              <button onClick={() => onPerson(x.id)} aria-label={`看 ${nameOf(x.id)}`} style={{ ...btn, border: "none", background: "none", padding: "8px 0", minHeight: 44, flex: 1, textAlign: "left", fontSize: 17, fontWeight: 800 }}>
                {nameOf(x.id)}{tag && <span style={{ marginLeft: 12, fontSize: 15, color: tag[1] }}>{tag[0]}</span>}
              </button>
              <b>{x.short}</b>
            </li>
          );
        })}
      </ol>
      {rated && ranked.length > 0 && rest.length > 0 && <div style={{ ...hint, marginTop: 10 }}>{rest.length > ranked.length ? `其他 ${rest.length} 個人還沒有比賽數據。` : `還沒有比賽數據：${rest.map((e) => e.name).join("、")}`}</div>}
      {rated && ranked.length > 0 && <button aria-expanded={how} onClick={() => setHow(!how)} style={{ ...link, minHeight: 44 }}>怎麼算強和弱</button>}
      {rated && ranked.length > 0 && how && (
        <div style={hint}>照{rated.by}，跟隊上有數據的人比。PR {STRONG_PR} 以上是強，PR {WEAK_PR} 以下是弱，中間不寫。有數據的人不到 {FEW} 個就不標。{few ? `現在只有 ${ranked.length} 個人，所以先不標。` : ""}</div>
      )}
    </div>
  );
}
