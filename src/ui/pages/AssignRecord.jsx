import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { whatText } from "../../domain/practice/jobs.js";
import { openSlots, recordersOf, slotTeam } from "../../domain/practice/picks.js";
import { JOB_HINT } from "../recordLesson.js";
import { ACCENT, choose, link, note, plainBtn } from "../theme.js";

const grid = (n) => ({ display: "grid", gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, gap: 8, marginTop: 8 });

export function AssignRecord({ pub, me, canMe, said, helpers, nameOf, warn = () => "", start = null, onMove }) {
  const [at, setAt] = useState(start);
  const [added, setAdded] = useState([]);
  const n = pub.teams.length;
  const open = openSlots(pub);
  const held = recordersOf(pub);
  const more = open.free.filter((s) => !open.missing.some((m) => m.slot === s.slot));
  const cards = [...held.map((r) => ({ key: r.slot === undefined ? r.id : `s${r.slot}`, x: r, id: r.id })), ...[...open.missing, ...more.filter((s) => added.includes(s.slot))].map((s) => ({ key: `s${s.slot}`, x: s, id: null }))]
    .sort((a, b) => (a.x.slot ?? 99) - (b.x.slot ?? 99));
  const off = [...pub.record, ...(pub.help || []), ...(pub.learn || [])].map((x) => x.id);
  const playing = pub.teams.flatMap((t) => t.ids);
  const can = [...new Set([...(canMe ? [me.id] : []), ...said, ...held.filter((r) => !off.includes(r.id)).map((r) => r.id)])].filter((id) => id !== me.id || canMe);
  const rest = [...new Set([...off, ...helpers])].filter((id) => id !== me.id && !can.includes(id));
  const turn = n > 2 ? playing.filter((id) => !can.includes(id) && !rest.includes(id)) : [];
  const text = (x) => (x.what ? whatText(x.what) : `記${x.note}`);
  const label = (id) => (id === me.id ? "你" : nameOf(id));
  const move = (id, card) => { onMove({ id, slot: card.x.slot, out: card.id, back: (held.find((r) => r.id === id) || {}).slot }); setAt(null); };
  const drop = (card) => { onMove({ id: null, slot: card.x.slot, out: card.id }); setAdded(added.filter((s) => s !== card.x.slot)); setAt(null); };
  const group = (title, list, card) => list.length > 0 && (
    <>
      <b style={{ display: "block", fontSize: 15, marginTop: 12 }}>{title}</b>
      <div role="group" aria-label={title} style={grid(3)}>{list.map((id) => <button key={id} aria-pressed={id === card.id} onClick={() => (id === card.id ? setAt(null) : move(id, card))} style={{ ...choose(id === card.id), minHeight: 48, fontSize: 17, overflowWrap: "anywhere" }}>{label(id)}</button>)}</div>
    </>
  );
  return (
    <>
      {cards.map((card) => {
        const on = at === card.key;
        return (
          <div key={card.key} style={{ border: `${on ? 2 : 1}px solid ${on ? ACCENT : C.edge}`, borderRadius: 12, padding: on ? "9px 13px" : "10px 14px", marginTop: 10 }}>
            <button aria-expanded={on} onClick={() => setAt(on ? null : card.key)} className="flex items-center" style={{ width: "100%", minHeight: 48, gap: 10, padding: 0, border: "none", background: "none", fontFamily: "inherit", color: C.ink, textAlign: "left", cursor: "pointer" }}>
              <span style={{ flex: 1, minWidth: 0 }}><b style={{ display: "block", fontSize: 18 }}>{n > 1 && card.x.what ? slotTeam(card.x, n) : ""}{text(card.x)}</b><span style={note}>{JOB_HINT[card.x.what] || ""}</span></span>
              <b style={{ flex: "none", fontSize: 18, color: card.id ? ACCENT : C.red }}>{card.id ? label(card.id) : "找人"} {on ? "▴" : "▾"}</b>
            </button>
            {card.id && warn(card.id) && <div style={{ fontSize: 15, fontWeight: 700, color: C.red }}>{warn(card.id)}</div>}
            {on && (
              <>
                {group("說可以幫忙的", can, card)}
                {group("這次沒上場的", rest, card)}
                {group("沒輪到打的時候可以記", turn, card)}
                {!can.length && !rest.length && !turn.length && <div style={{ ...note, marginTop: 8 }}>現在沒有人可以選，問一下管理員。</div>}
                {(card.id || added.includes(card.x.slot)) && <button onClick={() => drop(card)} style={{ ...link, minHeight: 44 }}>先不{text(card.x)}</button>}
              </>
            )}
          </div>
        );
      })}
      {more.some((s) => !added.includes(s.slot)) && (
        <div style={{ ...grid(n > 1 ? 2 : 3), marginTop: 10 }}>{more.filter((s) => !added.includes(s.slot)).map((s) => <button key={s.slot} onClick={() => { setAdded([...added, s.slot]); setAt(`s${s.slot}`); }} style={{ ...plainBtn, padding: "8px 4px" }}>＋ {n > 1 ? slotTeam(s, n) : ""}{whatText(s.what)}</button>)}</div>
      )}
      {open.lack > 0 && <div style={{ marginTop: 14, fontSize: 16, fontWeight: 700, color: C.red }}>還缺 {open.lack} 個人。沒排滿，管理員也會看到。</div>}
    </>
  );
}
