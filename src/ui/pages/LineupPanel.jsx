import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { rotateTeam } from "../../domain/team/team.js";
import { putSeat, swapSeats } from "../../domain/team/seats.js";
import { BackHead } from "../components/BackHead.jsx";
import { CourtBox, CourtTools, ModeSelect } from "../components/CourtBox.jsx";
import { act, flat, link, note, SOFT } from "../theme.js";

const plain = { border: "none", background: "none", fontFamily: "inherit", color: C.ink, cursor: "pointer", minHeight: 44, padding: "4px 8px", margin: "0 -8px", borderRadius: 8, textAlign: "left", fontSize: 20, lineHeight: 1.25 };
const grey = { fontSize: 17, color: C.muted };

export function LineupPanel({ team, onTeam, onMode, onSheet, onMore, onPlayers, news = "", onNews, onBack = null }) {
  const [sel, setSel] = useState(null);
  const { court, liberoId } = team;
  const people = team.roster.filter((e) => e.name);
  const nameOf = (id) => (team.roster.find((e) => e.id === id) || {}).name || "？";
  const off = people.map((e) => e.id).filter((id) => !court.includes(id) && id !== liberoId);
  const who = Object.fromEntries(team.roster.map((e) => [e.id, { libero: e.libero }]));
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
  const say = seat ? `點一個名字，就排進這一格。` : sel ? `再點一個${off.includes(sel.id) ? "場上的" : ""}人，就跟${nameOf(sel.id)}對調。`
    : empty ? `還缺 ${empty} 個人。點「缺人」，再點下面的名字。` : "想換人，點兩個名字就對調。";
  return (
    <div style={flat}>
      {onBack ? <BackHead text="比賽的陣容" onBack={onBack} /> : <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>比賽的陣容</h1>}
      <div style={{ marginTop: 10 }}><ModeSelect mode={team.mode} onMode={(k) => { setSel(null); onMode(k); }} /></div>
      <CourtBox lineup={{ ...team, who }} nameOf={nameOf} picked={sel && !seat ? sel.id : null} gap={seat ? sel.z : null}
        onTap={tap} onGap={(z) => (sel && !seat ? save((t) => putSeat(t, sel.id, z)) : setSel(seat && sel.z === z ? null : { z }))} />
      <CourtTools lineup={team} onTurn={() => save((t) => rotateTeam(t, 1))} onSwap={(a, b) => save((t) => swapSeats(t, a, b))} onSheet={onSheet} onMore={onMore} news={news} onNews={onNews} />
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
