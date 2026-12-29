import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { ABILITIES, LEVELS, abilityOf, levelOf, withLevel, needsAbility, whoNeeds, orderForAbility } from "../../domain/team/ability.js";
import { btn, title, hint, pick } from "../theme.js";
import { Level } from "../components/Level.jsx";

const ON = {
  3: { background: C.ink, color: "#fff", borderColor: C.ink },
  2: { background: C.edge, color: C.ink, borderColor: C.edge },
  1: { background: C.red, color: "#fff", borderColor: C.red },
  0: { background: "#FBF0CF", color: C.ink, borderColor: "#C9A23A" },
};

export function AbilityView({ roster, item, setItem, onPatch }) {
  const [order] = useState(() => orderForAbility(roster, item));
  const [all, setAll] = useState(false);
  const a = abilityOf(item);
  const list = [...roster].sort((x, y) => order.indexOf(x.id) - order.indexOf(y.id));
  const main = list.filter((e) => needsAbility(e, item));
  const rest = list.filter((e) => !needsAbility(e, item));
  const row = (e) => (
    <div key={e.id} className="flex items-center gap-1" style={{ borderTop: `1px solid ${C.edge}`, padding: "8px 0" }}>
      <div style={{ width: 72, flexShrink: 0, fontWeight: 800, fontSize: 15, overflowWrap: "anywhere" }}>{e.name || "？"}</div>
      <div role="group" aria-label={`${e.name}的${a.name}`} style={{ flex: 1, display: "grid", gap: 5, gridTemplateColumns: "repeat(4, 1fr)" }}>
        {LEVELS.map(([v, l]) => {
          const on = levelOf(e, item) === v;
          return (
            <button key={v} aria-pressed={on} onClick={() => onPatch(e.id, withLevel(e, item, v))}
              style={{ ...btn, padding: "10px 0", color: C.muted, ...(on ? { ...ON[v], fontWeight: 800 } : {}) }}>{l}</button>
          );
        })}
      </div>
    </div>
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
      <div style={{ display: "grid", gap: 5, margin: "8px 0 14px" }}>
        {a.levels.map((say, i) => (
          <div key={say} className="flex items-center gap-2" style={{ fontSize: 13 }}>
            <span style={{ width: 44, textAlign: "center" }}><Level v={3 - i} /></span>{say}
          </div>
        ))}
      </div>
      {main.map(row)}
      {main.length === 0 && <div style={hint}>還沒有人選要看這一項的位置。志願在「看人」按「編輯」填。</div>}
      {rest.length > 0 && (
        <button onClick={() => setAll(!all)} aria-expanded={all} style={{ ...btn, marginTop: 10 }}>
          {all ? "收起其他人" : `也列出其他 ${rest.length} 個人`}
        </button>
      )}
      {all && <div style={{ marginTop: 10 }}>{rest.map(row)}</div>}
    </div>
  );
}
