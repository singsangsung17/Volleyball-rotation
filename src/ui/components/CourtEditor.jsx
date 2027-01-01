import { useState, useRef } from "react";
import { SOFT, ACCENT } from "../theme.js";
import { setterPos } from "../../domain/rotation/rotation.js";
import { C, FONT, MONO } from "../../foundation/constants.js";

/* ---- 球場式名單編輯器 ---- */
const ZONES = [
  { p: 4, x: 21, y: 22 }, { p: 3, x: 50, y: 22 }, { p: 2, x: 79, y: 22 },
  { p: 5, x: 21, y: 62 }, { p: 6, x: 50, y: 62 }, { p: 1, x: 79, y: 62 },
];

export function CourtEditor({ zoneEntry, selZone, onTap, onSwap, zoneRole, teamMode }) {
  const wrapRef = useRef(null);
  const dragRef = useRef(null);
  const [dragFrom, setDragFrom] = useState(null);
  const [dropOn, setDropOn] = useState(null);
  const sp = setterPos(Object.fromEntries(ZONES.map((z) => [z.p, zoneEntry(z.p)])), teamMode);

  // 指標落在哪一個號位上（同一套 ZONES 座標，取最近且在半徑內的）
  const zoneAt = (cx, cy) => {
    const r = wrapRef.current && wrapRef.current.getBoundingClientRect();
    if (!r) return null;
    const px = ((cx - r.left) / r.width) * 100;
    const py = ((cy - r.top) / r.height) * 96;
    let best = null, bestD = Infinity;
    ZONES.forEach((z) => {
      const d = (px - z.x) ** 2 + (py - z.y) ** 2;
      if (d < bestD) { bestD = d; best = z.p; }
    });
    return bestD <= 13 * 13 ? best : null;
  };
  const downZone = (ev, p) => {
    ev.stopPropagation();
    dragRef.current = { zone: p, x0: ev.clientX, y0: ev.clientY, moved: false };
    if (ev.currentTarget.setPointerCapture) ev.currentTarget.setPointerCapture(ev.pointerId);
  };
  const moveZone = (ev) => {
    const d = dragRef.current;
    if (!d) return;
    if (!d.moved && Math.hypot(ev.clientX - d.x0, ev.clientY - d.y0) < 8) return; // 手抖不算拖曳
    if (!d.moved) { d.moved = true; setDragFrom(d.zone); }
    setDropOn(zoneAt(ev.clientX, ev.clientY));
  };
  const upZone = (ev) => {
    const d = dragRef.current;
    dragRef.current = null;
    setDragFrom(null);
    setDropOn(null);
    if (!d) return;
    if (!d.moved) { onTap(selZone === d.zone ? null : d.zone); return; } // 純點擊
    const t = zoneAt(ev.clientX, ev.clientY);
    if (t && t !== d.zone) onSwap(d.zone, t);
  };

  const arrow = (x1, y1, x2, y2) => {
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const ax = x2 - 2.6 * Math.cos(ang), ay = y2 - 2.6 * Math.sin(ang);
    const l = (a) => [x2 - 3.4 * Math.cos(ang - a), y2 - 3.4 * Math.sin(ang - a)];
    const [p1x, p1y] = l(0.45), [p2x, p2y] = l(-0.45);
    return (
      <g stroke={C.muted} strokeWidth="0.9" fill={C.muted} opacity="0.85">
        <line x1={x1} y1={y1} x2={ax} y2={ay} />
        <polygon points={`${x2},${y2} ${p1x},${p1y} ${p2x},${p2y}`} stroke="none" />
      </g>
    );
  };
  return (
    <div ref={wrapRef} style={{ position: "relative", width: "100%", maxWidth: 340, margin: "10px auto 0", aspectRatio: "100/96" }}>
      <svg viewBox="0 0 100 96" style={{ position: "absolute", inset: 0, width: "100%", height: "100%" }}>
        <rect x="5" y="8" width="90" height="72" rx="2.5" fill={C.court} opacity="0.55" />
        <line x1="2" y1="8" x2="98" y2="8" stroke={C.ink} strokeWidth="1.6" />
        <text x="3" y="5.6" fontSize="4" fontFamily={FONT} fill={C.muted}>網</text>
        <line x1="5" y1="34" x2="95" y2="34" stroke={C.line} strokeWidth="0.8" />
        <rect x="5" y="8" width="90" height="72" rx="2.5" fill="none" stroke={C.line} strokeWidth="1" />
        <line x1="5" y1="80" x2="5" y2="94" stroke={C.muted} strokeWidth="0.7" strokeDasharray="2 2" />
        <line x1="95" y1="80" x2="95" y2="94" stroke={C.muted} strokeWidth="0.7" strokeDasharray="2 2" />
        {arrow(30, 22, 41, 22)}
        {arrow(59, 22, 70, 22)}
        {arrow(79, 31, 79, 53)}
        {arrow(70, 62, 59, 62)}
        {arrow(41, 62, 30, 62)}
        {arrow(21, 53, 21, 31)}
        <text x="50" y="44" fontSize="4.2" fontFamily={FONT} fill={C.muted} textAnchor="middle">
          （順時針輪轉）
        </text>
        <path d="M 84 70 Q 90 78 88 90" fill="none" stroke={C.warn} strokeWidth="0.9" strokeDasharray="2.2 2" />
        <polygon points="88,93 86.6,89.6 89.7,89.9" fill={C.warn} />
        <text x="80" y="93.5" fontSize="4.2" fontFamily={FONT} fill={C.warn} textAnchor="end">發球</text>
      </svg>
      {ZONES.map((z) => {
        const e = zoneEntry(z.p);
        const selected = selZone === z.p;
        const isSetter = sp != null && z.p === sp;
        return (
          <button key={z.p}
            onPointerDown={(ev) => downZone(ev, z.p)}
            onPointerMove={moveZone}
            onPointerUp={upZone}
            onPointerCancel={upZone}
            onClick={(ev) => ev.stopPropagation()}
            style={{
              position: "absolute", left: `${z.x}%`, top: `${(z.y / 96) * 100}%`,
              transform: `translate(-50%,-50%) scale(${dropOn === z.p && dragFrom !== z.p ? 1.12 : 1})`,
              width: "21.5%", aspectRatio: "1", touchAction: "none",
              borderRadius: "50%", cursor: dragFrom ? "grabbing" : "grab",
              opacity: dragFrom === z.p ? 0.45 : 1,
              background: selected ? SOFT : C.panel,
              color: selected ? ACCENT : C.ink,
              border: `2px solid ${dropOn === z.p && dragFrom !== z.p ? C.blue : isSetter ? C.red : selected ? ACCENT : C.edge}`,
              boxShadow: "0 1px 3px rgba(34,29,23,0.18)",
              display: "flex", flexDirection: "column", alignItems: "center", justifyContent: "center",
              padding: 0, fontFamily: FONT, lineHeight: 1.15,
              transition: "transform 90ms, opacity 90ms",
            }}>
            <span style={{
              position: "absolute", top: "-6%", left: "-6%", width: 18, height: 18, borderRadius: "50%",
              background: C.ink, color: C.paper, fontSize: 10.5, fontFamily: MONO, fontWeight: 700,
              display: "flex", alignItems: "center", justifyContent: "center",
            }}>{z.p}</span>
            {e && e.libero && (
              <span style={{
                position: "absolute", top: "-6%", right: "-6%", width: 18, height: 18, borderRadius: "50%",
                background: C.ink, color: C.paper, fontSize: 10.5, fontFamily: MONO, fontWeight: 800,
                display: "flex", alignItems: "center", justifyContent: "center",
              }}>L</span>
            )}
            <span style={{ fontSize: 16, fontWeight: 800, opacity: e ? 1 : 0.35 }}>
              {e ? e.name || "？" : "＋"}
            </span>
            <span style={{ fontSize: 11, opacity: e ? 0.72 : 0.5 }}>
              {e ? `${Number.isInteger(e.number) ? `#${e.number} ` : ""}${e.role || "未定"}` : zoneRole(z.p) || ""}
            </span>
          </button>
        );
      })}
    </div>
  );
}
