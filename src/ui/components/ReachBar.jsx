import { useRef } from "react";
import { C } from "../../foundation/constants.js";
import { REACH, isSure, reachLevel } from "../../domain/match/reach.js";
import { ACCENT, SOFT_EDGE, choose } from "../theme.js";

const THUMB = 24;
const STILL = 6;

export function ReachBar({ e, pace, label, onPatch }) {
  const { key, name, levels } = REACH[pace];
  const now = reachLevel(e, pace);
  const sure = isSure(e, pace);
  const at = levels.indexOf(now);
  const end = levels.length - 1;
  const left = (i) => `${(i / end) * 100}%`;
  const press = useRef(null);
  const put = (i) => { if (!sure || levels[i] !== now) onPatch(e.id, { [key]: levels[i].value }); };
  const near = (ev) => {
    const box = ev.currentTarget.getBoundingClientRect();
    return Math.max(0, Math.min(end, Math.round(((ev.clientX - box.left - THUMB / 2) / (box.width - THUMB)) * end)));
  };
  const down = (ev) => { press.current = { x: ev.clientX, drag: false }; if (ev.currentTarget.setPointerCapture) ev.currentTarget.setPointerCapture(ev.pointerId); };
  const move = (ev) => {
    if (!press.current) return;
    if (Math.abs(ev.clientX - press.current.x) > STILL) press.current.drag = true;
    if (press.current.drag) put(near(ev));
  };
  const up = (ev) => { if (press.current && !press.current.drag) put(near(ev)); press.current = null; };
  return (
    <div style={{ borderTop: `1px solid ${C.edge}`, padding: "6px 0 10px" }}>
      <div className="flex items-center" style={{ gap: 12 }}>
        <b style={{ width: 72, fontSize: 17, overflowWrap: "anywhere" }}>{label}</b>
        {onPatch && (
          <div onPointerDown={down} onPointerMove={move} onPointerUp={up} onPointerCancel={() => { press.current = null; }} style={{ flex: 1, position: "relative", height: 44, cursor: "pointer", touchAction: "pan-y", userSelect: "none" }}>
            <div aria-hidden style={{ position: "absolute", left: THUMB / 2, right: THUMB / 2, top: 20, height: 4, borderRadius: 2, background: C.edge }}>
              <div style={{ width: sure ? left(at) : 0, height: 4, borderRadius: 2, background: SOFT_EDGE }} />
              {levels.map((x, i) => <span key={x.value} style={{ position: "absolute", left: `calc(${left(i)} - 4px)`, top: -2, width: 8, height: 8, borderRadius: 4, background: sure && i <= at ? SOFT_EDGE : "#C6CED9" }} />)}
              <span style={{ position: "absolute", left: `calc(${left(at)} - ${THUMB / 2}px)`, top: 2 - THUMB / 2, width: THUMB, height: THUMB, borderRadius: THUMB / 2, boxSizing: "border-box", background: sure ? ACCENT : C.panel, border: sure ? "none" : `2px dashed ${C.muted}` }} />
            </div>
            <input type="range" className="reach-bar" min="0" max={end} step="1" value={at} aria-label={`${e.name || "？"}的${name}`} aria-valuetext={sure ? now.name : "不確定"}
              onChange={(ev) => put(+ev.target.value)} />
          </div>
        )}
      </div>
      <div className="flex items-center" style={{ marginLeft: 84, gap: 8, fontSize: 15, lineHeight: 1.5 }}>
        <span style={{ flex: 1 }}>{sure ? <><b style={{ color: ACCENT }}>{now.name}</b><span style={{ color: C.muted, marginLeft: 12 }}>{now.say}</span></> : <span style={{ color: C.muted }}>圖上先用虛線畫「{now.name}」</span>}</span>
        {onPatch && <button aria-pressed={!sure} aria-label={`${e.name || "？"}的${name}不確定`} onClick={() => { if (sure) onPatch(e.id, { [key]: null }); }} style={{ ...choose(!sure), minHeight: 44, padding: "0 10px", fontSize: 15, whiteSpace: "nowrap" }}>不確定</button>}
      </div>
    </div>
  );
}
