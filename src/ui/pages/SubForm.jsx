import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { courtAt, subRows, subWarning } from "../../domain/match/court.js";
import { btn, primary, card, hint } from "../theme.js";

export function SubForm({ match, roster, liberoId, onSwap, onClose }) {
  const [slot, setSlot] = useState(null);
  const [inId, setInId] = useState(null);
  const now = courtAt(match);
  const nameOf = (id) => (roster.find((e) => e.id === id) || {}).name || "？";
  const partner = slot === null ? null : now[slot] !== match.court[slot] ? match.court[slot] : (subRows(match).filter((s) => s.slot === slot).pop() || {}).out;
  const bench = roster.filter((e) => !now.includes(e.id) && e.id !== liberoId)
    .sort((a, b) => (b.id === partner) - (a.id === partner));
  const warn = slot !== null && inId ? subWarning(match, slot, inId) : "";
  return (
    <div role="group" aria-label="換人" style={{ display: "grid", gap: 12 }}>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: 40, fontWeight: 800, lineHeight: 1.1 }}>{match.us}：{match.them}</div>
        <div style={{ fontSize: 14, fontWeight: 700 }}>第 {match.rot + 1} 輪・{match.serving ? `${nameOf(now[match.rot])}發球` : "對方發球"}</div>
      </div>
      <div style={{ ...card, padding: 12 }}>
        <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 8 }}>誰下去？</div>
        <div style={{ display: "grid", gap: 6, gridTemplateColumns: "repeat(3, 1fr)", padding: 8, borderRadius: 12, background: C.court }}>
          {[4, 3, 2, 5, 6, 1].map((pos) => {
            const s = (pos - 1 + match.rot) % 6;
            const on = slot === s;
            return (
              <button key={pos} onClick={() => { setSlot(s); setInId(null); }} aria-pressed={on} aria-label={`${nameOf(now[s])}下去`}
                style={{ ...btn, minHeight: 60, fontSize: 18, fontWeight: 800, background: on ? C.ink : C.panel, color: on ? C.paper : C.ink }}>{nameOf(now[s])}</button>
            );
          })}
        </div>
      </div>
      {slot !== null && (
        <div style={{ ...card, padding: 12 }}>
          <div style={{ fontSize: 16, fontWeight: 800, marginBottom: 8 }}>誰上來？</div>
          {bench.length ? (
            <div className="flex gap-2 flex-wrap">
              {bench.map((e) => (
                <button key={e.id} onClick={() => setInId(e.id)} aria-pressed={inId === e.id} aria-label={`${e.name || "？"}上來`}
                  style={{ ...btn, minHeight: 46, fontSize: 16, fontWeight: 700, background: inId === e.id ? C.ink : C.panel, color: inId === e.id ? C.paper : C.ink }}>{e.name || "？"}</button>
              ))}
            </div>
          ) : <div style={hint}>沒有其他人可以上來。先到「① 球員」新增。</div>}
        </div>
      )}
      {warn && <div role="note" style={{ fontSize: 13.5, fontWeight: 700, color: C.warn, lineHeight: 1.7 }}>提醒：{warn}。你們的比賽可以的話，還是能換。</div>}
      <button disabled={!inId} onClick={() => onSwap(slot, inId)} style={{ ...primary, minHeight: 52, fontSize: 17, opacity: inId ? 1 : 0.4 }}>
        {inId ? `${nameOf(inId)} 換 ${nameOf(now[slot])}` : "選好兩個人就能換"}
      </button>
      <button onClick={onClose} style={{ ...btn, minHeight: 46 }}>不換了，回去記分</button>
      <div style={hint}>自由球員照規則自動上下，不用在這裡按。</div>
    </div>
  );
}
