import { setterPos, NET_TOUCH } from "../../domain/rotation/rotation.js";
import { ROLE_ABBR, BACK, C, FONT, MONO, VB_H, BALL_X, toPx, toPy } from "../../foundation/constants.js";

export function Court({ spots, ball, size = 96, fluid, svgRef, onDown, labels, flag, byRole, marks, onCourtTap, dimSlots, ink, onInk, rowColor = true, teamMode, reachOf }) {
  const sp = setterPos(Object.fromEntries(spots.filter((s) => s.pos).map((s) => [s.pos, s.e])), teamMode);
  const toCourt = (ev, el) => {
    const r = el.getBoundingClientRect();
    return [(ev.clientX - r.left) / r.width, (((ev.clientY - r.top) / r.height) * VB_H - 30) / 100];
  };
  const tap = (ev) => {
    if (!onCourtTap) return;
    const r = ev.currentTarget.getBoundingClientRect();
    const nx = (ev.clientX - r.left) / r.width;
    const ny = (((ev.clientY - r.top) / r.height) * VB_H - 30) / 100;
    onCourtTap(nx, ny);
  };
  const r = size > 150 ? 7 : 9;
  return (
    <svg ref={svgRef} viewBox={`0 0 100 ${VB_H}`} width={fluid ? undefined : size} height={fluid ? undefined : (size * VB_H) / 100}
      onClick={onCourtTap ? tap : undefined}
      onPointerDown={onInk ? (ev) => {
        ev.preventDefault();
        if (ev.currentTarget.setPointerCapture) ev.currentTarget.setPointerCapture(ev.pointerId);
        onInk("start", toCourt(ev, ev.currentTarget));
      } : undefined}
      onPointerMove={onInk ? (ev) => onInk("move", toCourt(ev, ev.currentTarget)) : undefined}
      onPointerUp={onInk ? () => onInk("end") : undefined}
      onPointerCancel={onInk ? () => onInk("end") : undefined}
      style={{
        display: "block", width: fluid ? "100%" : undefined, height: fluid ? "auto" : undefined,
        touchAction: onDown || onInk ? "none" : "auto",
        cursor: onCourtTap || onInk ? "crosshair" : "default",
      }}>
      <rect x="0" y="0" width="100" height="130" rx="4" fill={C.court} />
      <rect x="0" y="0" width="100" height="30" fill={C.courtDeep} opacity="0.45" />
      <line x1="0" y1="30" x2="100" y2="30" stroke={C.line} strokeWidth="1.6" />
      <line x1="0" y1="63" x2="100" y2="63" stroke={C.line} strokeWidth="0.9" opacity="0.8" />
      <rect x="1" y="1" width="98" height="128" rx="3" fill="none" stroke={flag ? C.warn : C.line}
        strokeWidth={flag ? 2.2 : 0.9} opacity={flag ? 1 : 0.7} />
      {reachOf && spots.filter((s) => s.xy[1] > NET_TOUCH && reachOf(s)).map((s, i) => (
        <circle key={`reach${i}`} className="reach" cx={toPx(s.xy[0])} cy={toPy(s.xy[1])} r={reachOf(s)} fill={C.back} opacity="0.45" />
      ))}
      {ball && <circle cx={toPx(BALL_X[ball])} cy="14" r="4.5" fill={C.blue} />}
      {ink && ink.length > 1 && (
        <polyline fill="none" stroke={C.ink} strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"
          opacity="0.75" points={ink.map((q) => `${toPx(q[0])},${toPy(q[1])}`).join(" ")} />
      )}
      {marks && marks.map((m, i) => {
        const cx = toPx(m.x), cy = toPy(m.y);
        const col = m.kind === "x" ? C.red : m.kind === "v" ? C.green : C.blue;
        return (
          <g key={`mk${i}`} stroke={col} strokeWidth="1.8" fill="none" strokeLinecap="round">
            {m.kind === "o" && <circle cx={cx} cy={cy} r="6" />}
            {m.kind === "x" && <><line x1={cx - 5} y1={cy - 5} x2={cx + 5} y2={cy + 5} />
              <line x1={cx + 5} y1={cy - 5} x2={cx - 5} y2={cy + 5} /></>}
            {m.kind === "v" && <path d={`M${cx - 5} ${cy} L${cx - 1} ${cy + 4} L${cx + 6} ${cy - 5}`} />}
          </g>
        );
      })}
      {spots.map((s, i) => {
        const isSetter = sp != null && s.pos === sp;
        const label = labels
          ? (s.label || s.key)
          : byRole ? (s.lib ? "L" : s.tag || ROLE_ABBR[s.e.role] || "？")
            // 名字模式：沒指定球員的格子退而顯示位置簡寫（圈圈裝不下長字）
            : s.lib ? (s.libName || "L") : s.e.name || s.tag || ROLE_ABBR[s.e.role] || "？";
        const ghost = !labels && !byRole && !!(s.e && s.e.placeholder); // 還沒指定的人：淡色
        const dimmed = dimSlots && s.slot && dimSlots.includes(s.slot);
        return (
          <g key={s.key || (s.e && s.e.id) || i}
            opacity={dimmed ? 0.3 : 1}
            onPointerDown={onDown ? (ev) => onDown(ev, s.key != null ? s.key : s.pos) : undefined}
            style={{ cursor: onDown ? "grab" : "default" }}>
            <circle cx={toPx(s.xy[0])} cy={toPy(s.xy[1])} r={labels ? r + 1 : r}
              fill={s.lib || s.strong ? C.ink : labels ? C.panel : rowColor && BACK.includes(s.pos) ? C.back : C.court}
              stroke={isSetter ? C.red : labels ? C.ink : "none"} strokeWidth="1.4" />
            <text x={toPx(s.xy[0])} y={toPy(s.xy[1]) + 3.4} textAnchor="middle"
              fontSize={labels ? (String(label).length > 1 ? 6.5 : 8) : String(label).length > 1 ? 8 : 10}
              fontFamily={s.lib ? MONO : FONT}
              fontWeight={s.lib ? 800 : 600} fill={s.lib || s.strong ? C.paper : ghost ? C.muted : C.ink}>
              {label}
            </text>
            {s.badge && (
              <g>
                <circle cx={toPx(s.xy[0]) - 7.5} cy={toPy(s.xy[1]) - 7.5} r="3.8" fill={C.blue} />
                <text x={toPx(s.xy[0]) - 7.5} y={toPy(s.xy[1]) - 5.6} textAnchor="middle" fontSize="5.4" fontWeight="800" fontFamily={MONO} fill="#fff">{s.badge}</text>
              </g>
            )}
          </g>
        );
      })}
    </svg>
  );
}
