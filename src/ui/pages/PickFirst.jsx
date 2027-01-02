import { useState } from "react";
import { pickFull } from "../../domain/practice/arrange.js";
import { tagOf } from "../../domain/practice/positions.js";
import { ModeSelect } from "../components/CourtBox.jsx";
import { act, link, note, SOFT } from "../theme.js";
import { C } from "../../foundation/constants.js";

const cell = { border: "none", background: "none", fontFamily: "inherit", color: C.ink, cursor: "pointer", minHeight: 54, padding: "5px 6px", borderRadius: 8, textAlign: "left", fontSize: 20, lineHeight: 1.25, overflowWrap: "anywhere" };

export function PickFirst({ people, start, mode: usual, onDone, onCancel }) {
  const [must, setMust] = useState(start.filter((id) => people.some((e) => e.id === id)));
  const [mode, setMode] = useState(usual);
  const { full, may } = pickFull(people, must, mode);
  return (
    <>
      <ModeSelect mode={mode} onMode={setMode} />
      <div style={{ fontSize: 25, fontWeight: 800 }}>誰一定要上？</div>
      <div style={note}>{full ? "場上都點滿了。要換人，先點掉一個。" : "點名字就好，想點幾個都可以。"}</div>
      <div role="group" aria-label="誰一定要上" style={{ display: "grid", gridTemplateColumns: "repeat(4, minmax(0, 1fr))", gap: 6, margin: "10px 0 16px" }}>
        {people.map((e) => {
          const on = must.includes(e.id);
          return (
            <button key={e.id} aria-label={e.name} aria-description={tagOf(e)} aria-pressed={on} disabled={!may(e)} onClick={() => setMust(on ? must.filter((id) => id !== e.id) : [...must, e.id])}
              style={{ ...cell, ...(on ? { background: SOFT, fontWeight: 700 } : {}), opacity: may(e) ? 1 : 0.4 }}>
              {e.name}<span style={{ display: "block", fontSize: 14, fontWeight: 400, color: C.muted }}>{tagOf(e)}</span>
            </button>
          );
        })}
      </div>
      <button onClick={() => onDone({ must, mode })} style={act}>{!must.length ? "都讓系統排" : full ? "排好" : "剩下的讓系統補"}</button>
      {onCancel && <button onClick={onCancel} style={{ ...link, minHeight: 44 }}>不改了</button>}
    </>
  );
}
