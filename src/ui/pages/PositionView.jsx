import { useState } from "react";
import { C, BODY } from "../../foundation/constants.js";
import { POSITIONS, POSITION_KEYS, abilityOf, wishOf, rankForPosition } from "../../domain/team/ability.js";
import { rankItem } from "../../domain/match/rating.js";
import { ACCENT, btn, title, hint, pick } from "../theme.js";

const WORD = { 3: "強", 2: "普通", 1: "弱" };
const COLOR = { 3: ACCENT, 2: C.ink, 1: C.red };
const short = (k) => abilityOf(k).short || abilityOf(k).name;

export function PositionView({ roster, sets, levelOf, onPerson }) {
  const [pos, setPos] = useState("舉球");
  const [firsts, setFirsts] = useState({});
  const { need, body } = POSITIONS[pos];
  const ranks = Object.fromEntries(need.map((k) => [k, rankItem(k, roster, sets)]));
  const rowOf = (id, k) => ranks[k].find((x) => x.id === id);
  const wishers = roster.filter((e) => wishOf(e, pos));
  const cols = need.filter((k) => wishers.some((e) => rowOf(e.id, k)));
  const none = need.filter((k) => !cols.includes(k));
  const first = cols.includes(firsts[pos]) ? firsts[pos] : cols[0];
  const marked = first && wishers.some((e) => levelOf(e.id, first));
  const place = (e) => (rowOf(e.id, first) || { rank: roster.length + 1 }).rank;
  const sorted = rankForPosition(roster, pos, first, levelOf);
  const list = !first || marked ? sorted : [...sorted].sort((a, b) => place(a) - place(b));
  const cell = (e, k) => {
    const v = levelOf(e.id, k);
    const row = rowOf(e.id, k);
    return v ? <span style={{ color: COLOR[v], fontWeight: v === 2 ? 400 : 800, fontSize: 15 }}>{WORD[v]}</span> : row ? row.short : <span style={{ color: C.muted }}>沒資料</span>;
  };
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
      <div style={{ ...title, fontSize: 24, margin: "16px 0 6px" }}>{pos}</div>
      {list.length === 0 ? <div style={hint}>還沒有人選這個位置。志願在「看人」按「改名字和資料」填。</div> : (
        <>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
              <thead>
                <tr style={{ color: C.muted }}>
                  <th style={{ textAlign: "left", padding: "8px 2px", fontWeight: 400 }}>名字</th>
                  {cols.map((k) => (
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
                    {cols.map((k) => <td key={k} style={td}>{cell(e, k)}</td>)}
                    {body.map((k) => <td key={k} style={td}>{e[k] ?? "—"}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {cols.length > 1 && <div style={{ ...hint, marginTop: 8 }}>點上面的項目，就改成先比那一項。</div>}
          {none.length > 0 && <div style={{ ...hint, marginTop: 4 }}>{none.map((k) => abilityOf(k).name).join("、")}還沒有資料，先不放。</div>}
        </>
      )}
    </div>
  );
}
