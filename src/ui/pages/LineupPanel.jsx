import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { rotateTeam } from "../../domain/team/team.js";
import { putSeat, swapSeats } from "../../domain/team/seats.js";
import { BackHead } from "../components/BackHead.jsx";
import { tagOf } from "../../domain/practice/positions.js";
import { DragArea } from "../components/DragArea.jsx";
import { CourtBox, CourtTools, ModeSelect } from "../components/CourtBox.jsx";
import { act, flat, GRAB, held, link, note, SOFT, target } from "../theme.js";

const plain = { border: "none", background: "none", fontFamily: "inherit", color: C.ink, cursor: "pointer", minHeight: 44, padding: "4px 8px", margin: "0 -8px", borderRadius: 8, textAlign: "left", fontSize: 20, lineHeight: 1.25 };
const seatKey = (id, z) => (id ? `id:${id}` : `seat:${z}`);
const idIn = (key) => (key.startsWith("id:") ? key.slice(3) : null);
const grey = { fontSize: 17, color: C.muted };

export function LineupPanel({ team, onTeam, onMode, onSheet, onMore, onPlayers, news = "", onNews, onBack = null, onFlow = null, title = "比賽的陣容", done = "排好了，回到比賽" }) {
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
  const byId = (id) => team.roster.find((e) => e.id === id) || {};
  const person = (id, drag) => {
    const key = seatKey(id);
    const tag = tagOf(byId(id));
    return (
      <button key={id} data-drag={key} aria-label={nameOf(id)} aria-description={tag} aria-pressed={!!sel && sel.id === id} onClick={() => tap(id)} style={{ ...plain, ...GRAB, ...(sel && sel.id === id ? on : {}), ...(drag && drag.key === key ? held : drag && drag.over === key ? target : {}) }}>
        {nameOf(id)}{tag && <span style={{ display: "block", fontSize: 14, fontWeight: 400, color: C.muted }}>{tag}</span>}
      </button>
    );
  };
  const drop = (from, to) => {
    const [a, b] = [idIn(from), idIn(to)];
    if (b && off.includes(a) && off.includes(b)) return;
    const z = to.split(":")[1];
    save((t) => (b ? swapSeats(t, a, b) : putSeat(t, a, z === "libero" ? z : Number(z))));
  };
  const say = seat ? `點一個名字，就排進這一格。` : sel ? `再點一個${off.includes(sel.id) ? "場上的" : ""}人，就跟${nameOf(sel.id)}對調。`
    : empty ? `還缺 ${empty} 個人。點「缺人」，再點下面的名字。` : "按住名字拖到另一格就交換，或點兩個名字。";
  return (
    <DragArea active canStart={(key) => !!idIn(key)} onDrop={drop} textOf={(key) => nameOf(idIn(key))}>{(drag) => (<div style={flat}>
      {onBack ? <BackHead text={title} onBack={onBack} /> : <h1 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>{title}</h1>}
      <div style={{ marginTop: 10 }}><ModeSelect mode={team.mode} onMode={(k) => { setSel(null); onMode(k); }} /></div>
      <CourtBox lineup={{ ...team, who }} nameOf={nameOf} picked={sel && !seat ? sel.id : null} gap={seat ? sel.z : null} keyOf={seatKey} drag={drag} tagFor={(id) => tagOf(byId(id))}
        onTap={tap} onGap={(z) => (sel && !seat ? save((t) => putSeat(t, sel.id, z)) : setSel(seat && sel.z === z ? null : { z }))} />
      <CourtTools lineup={team} onTurn={(step) => save((t) => rotateTeam(t, step))} onSwap={(a, b) => save((t) => swapSeats(t, a, b))} onSheet={onSheet} onMore={onMore} onFlow={onFlow} news={news} onNews={onNews} />
      <div style={{ borderTop: `1px solid ${C.edge}`, marginTop: 8, paddingTop: 8 }} role="group" aria-label="還沒上場">
        <div style={{ ...grey, fontSize: 16, minHeight: 36 }}>還沒上場</div>
        {off.length > 0 ? <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(76px, 1fr))", justifyItems: "start", rowGap: 4 }}>{off.map((id) => person(id, drag))}</div>
          : people.length < 6 && onPlayers ? <button onClick={onPlayers} style={{ ...link, minHeight: 44 }}>名單不到 6 個人，去「球員」新增</button> : <div style={note}>大家都上場了。</div>}
      </div>
      <div role="status" style={{ position: "sticky", bottom: "calc(66px + env(safe-area-inset-bottom))", zIndex: 30, background: sel ? "#F3F6F9" : C.panel, borderTop: `1px solid ${C.edge}`, margin: "14px -16px -16px", padding: "12px 16px", borderRadius: "0 0 14px 14px", fontSize: 16 }}>
        {say}
        {onBack && done && !sel && !empty && <button onClick={onBack} style={{ ...act, marginTop: 10 }}>{done}</button>}
      </div>
    </div>)}</DragArea>
  );
}
