import { useState } from "react";
import { C, MODE_LABEL, MODE_ORDER } from "../../foundation/constants.js";
import { rowsOf } from "../../domain/practice/arrange.js";
import { putSeat, swapSeats } from "../../domain/team/seats.js";
import { BackHead } from "../components/BackHead.jsx";
import { ACCENT, act, field, flat, link, note, SOFT } from "../theme.js";

const plain = { border: "none", background: "none", fontFamily: "inherit", color: C.ink, cursor: "pointer", minHeight: 44, padding: "4px 8px", margin: "0 -8px", borderRadius: 8, textAlign: "left", fontSize: 20, lineHeight: 1.25 };
const grey = { fontSize: 17, color: C.muted };

export function LineupPanel({ team, onTeam, onMode, onSee, onPlayers, onBack = null }) {
  const [sel, setSel] = useState(null);
  const { court, liberoId } = team;
  const people = team.roster.filter((e) => e.name);
  const nameOf = (id) => (team.roster.find((e) => e.id === id) || {}).name || "？";
  const off = people.map((e) => e.id).filter((id) => !court.includes(id) && id !== liberoId);
  const empty = court.filter((id) => !id).length;
  const seat = sel && sel.z !== undefined;
  const save = (fn) => { onTeam(fn); setSel(null); };
  const tap = (id) => {
    if (seat) { save((t) => putSeat(t, id, sel.z)); return; }
    if (!sel || sel.id === id || (off.includes(sel.id) && off.includes(id))) { setSel(sel && sel.id === id ? null : { id }); return; }
    save((t) => swapSeats(t, sel.id, id));
  };
  const on = { background: SOFT, fontWeight: 700 };
  const person = (id) => <button key={id} aria-pressed={!!sel && sel.id === id} onClick={() => tap(id)} style={{ ...plain, ...(sel && sel.id === id ? on : {}) }}>{nameOf(id)}</button>;
  const cell = (spot) => ({ id, z }) => {
    if (id) return person(id);
    const here = seat && sel.z === z;
    return (
      <button key={`gap${z}`} aria-label={`${spot}空位`} aria-pressed={here} onClick={() => (sel && !seat ? save((t) => putSeat(t, sel.id, z)) : setSel(here ? null : { z, spot }))}
        style={{ ...plain, fontSize: 17, color: here || (sel && !seat) ? ACCENT : z === "libero" ? C.muted : C.red, ...(here ? on : {}) }}>{sel && !seat ? "放這裡" : z === "libero" ? "沒有" : "缺人"}</button>
    );
  };
  const say = seat ? `點一個名字，排進${sel.spot || "這一格"}。` : sel ? `再點一個${off.includes(sel.id) ? "場上的" : ""}人，就跟${nameOf(sel.id)}對調。`
    : empty ? `還缺 ${empty} 個人。點「缺人」，再點下面的名字。` : "想換人，點兩個名字就對調。";
  return (
    <div style={flat}>
      {onBack ? <BackHead text="比賽的陣容" onBack={onBack} /> : <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>比賽的陣容</h1>}
      <label className="flex items-center" style={{ gap: 10, margin: "10px 0 6px", fontSize: 17, color: C.muted }}>陣形
        <select aria-label="陣形" value={team.mode || ""} onChange={(ev) => { setSel(null); onMode(ev.target.value); }} style={{ ...field, flex: 1, maxWidth: 260, fontSize: 17, minHeight: 44 }}>
          {!team.mode && <option value="" disabled>還沒選</option>}
          {MODE_ORDER.map((k) => <option key={k} value={k}>{MODE_LABEL[k] || k}</option>)}
        </select>
      </label>
      <div role="group" aria-label="先上場的人">
        {rowsOf({ lineup: team }).map(({ spot, cells }) => (
          <div key={spot} style={{ display: "grid", gridTemplateColumns: spot ? "68px 1fr 1fr" : "1fr 1fr 1fr", alignItems: "center", justifyItems: "start", padding: "5px 0", maxWidth: 360 }}>
            {spot && <span style={grey}>{spot}</span>}{cells.map(cell(spot))}
          </div>
        ))}
      </div>
      <button onClick={onSee} style={{ ...link, minHeight: 44 }}>看六輪站位</button>
      <div style={{ borderTop: `1px solid ${C.edge}`, marginTop: 8, paddingTop: 8 }} role="group" aria-label="還沒上場">
        <div style={{ ...grey, fontSize: 16, minHeight: 36 }}>還沒上場</div>
        {off.length > 0 ? <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(76px, 1fr))", justifyItems: "start", rowGap: 4 }}>{off.map(person)}</div>
          : people.length < 6 ? <button onClick={onPlayers} style={{ ...link, minHeight: 44 }}>名單不到 6 個人，去「球員」新增</button> : <div style={note}>大家都上場了。</div>}
      </div>
      <div role="status" style={{ position: "sticky", bottom: "calc(66px + env(safe-area-inset-bottom))", zIndex: 30, background: sel ? "#F3F6F9" : C.panel, borderTop: `1px solid ${C.edge}`, margin: "14px -16px -16px", padding: "12px 16px", borderRadius: "0 0 14px 14px", fontSize: 16 }}>
        {say}
        {onBack && !sel && !empty && <button onClick={onBack} style={{ ...act, marginTop: 10 }}>排好了，回到比賽</button>}
      </div>
    </div>
  );
}
