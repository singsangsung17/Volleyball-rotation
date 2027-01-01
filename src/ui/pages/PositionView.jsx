import { useState } from "react";
import { C, BODY } from "../../foundation/constants.js";
import { POSITIONS, POSITION_KEYS, abilityOf, wishOf, rankForPosition } from "../../domain/team/ability.js";
import { RATED } from "../../domain/match/rating.js";
import { ACCENT, btn, primary, title, hint, pick } from "../theme.js";
import { Level } from "../components/Level.jsx";

const short = (k) => abilityOf(k).short || abilityOf(k).name;

export function PositionView({ roster, levelOf, onItem, onPerson }) {
  const [pos, setPos] = useState("舉球");
  const [firsts, setFirsts] = useState({});
  const { need, body, say } = POSITIONS[pos];
  const first = firsts[pos] || need[0];
  const list = rankForPosition(roster, pos, first, levelOf);
  const unsure = list.filter((e) => !levelOf(e.id, first)).length;
  const td = { textAlign: "center", padding: "8px 2px" };
  return (
    <div>
      <div role="group" aria-label="選一個位置" style={{ display: "grid", gap: 6, gridTemplateColumns: "repeat(5, 1fr)" }}>
        {POSITION_KEYS.map((p) => (
          <button key={p} onClick={() => setPos(p)} aria-pressed={p === pos} style={{ ...pick(p === pos), padding: "8px 2px" }}>
            <span style={{ display: "block", fontSize: 15, fontWeight: 800 }}>{p}</span>
            <span style={{ fontSize: 14 }}>{roster.filter((e) => wishOf(e, p)).length} 人</span>
          </button>
        ))}
      </div>
      <div style={{ ...title, fontSize: 24, marginTop: 16 }}>{pos}</div>
      <div style={{ ...hint, marginBottom: 10 }}>你說過的條件：{say}</div>
      {list.length === 0 ? <div style={hint}>還沒有人選這個位置。志願在「看人」按「改名字和資料」填。</div> : (
        <>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
              <thead>
                <tr style={{ color: C.muted }}>
                  <th style={{ textAlign: "left", padding: "8px 2px", fontWeight: 400 }}>名字</th>
                  {need.map((k) => (
                    <th key={k} style={{ padding: 0 }} aria-sort={k === first ? "descending" : "none"}>
                      <button onClick={() => setFirsts({ ...firsts, [pos]: k })} aria-label={`先比${abilityOf(k).name}`}
                        style={{ ...btn, border: "none", borderRadius: 0, background: "none", width: "100%", padding: "8px 2px", fontWeight: k === first ? 800 : 400,
                          color: k === first ? C.ink : C.muted, borderBottom: `3px solid ${k === first ? ACCENT : "transparent"}` }}>{short(k)}</button>
                    </th>
                  ))}
                  {body.map((k) => <th key={k} style={{ ...td, fontWeight: 400 }}>{BODY.find(([b]) => b === k)[1].split("（")[0]}</th>)}
                </tr>
              </thead>
              <tbody>
                {list.map((e) => (
                  <tr key={e.id} style={{ borderTop: `1px solid ${C.edge}` }}>
                    <td style={{ padding: "8px 2px", minWidth: 66 }}>
                      <button onClick={() => onPerson(e.id)} aria-label={`看 ${e.name}`} style={{ ...btn, border: "none", background: "none", padding: 0, textAlign: "left" }}>
                        <span style={{ display: "block", fontSize: 15, fontWeight: 800 }}>{e.name || "？"}</span>
                        <span style={{ fontSize: 14, color: C.muted }}>{wishOf(e, pos)}</span>
                      </button>
                    </td>
                    {need.map((k) => <td key={k} style={td}><Level v={levelOf(e.id, k)} /></td>)}
                    {body.map((k) => <td key={k} style={td}>{e[k] ?? "—"}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          <div style={{ ...hint, marginTop: 8 }}>先比{abilityOf(first).name}，一樣再比右邊那一項。順序是強、普通、不確定、弱。點上面的項目，就改成先比那一項。</div>
          {unsure > 0 && (
            <div className="flex items-center gap-2" style={{ marginTop: 12, padding: 12, borderRadius: 10, background: "#FBF0CF" }}>
              <b style={{ flex: 1 }}>{RATED[first] ? `${abilityOf(first).name}還有 ${unsure} 個人沒有比賽數據，先當作不確定。` : `${abilityOf(first).name}還沒有算法，先當作不確定。`}</b>
              {RATED[first] && <button onClick={() => onItem(first)} style={primary}>看排名</button>}
            </div>
          )}
        </>
      )}
    </div>
  );
}
