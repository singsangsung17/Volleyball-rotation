import { NET_TOUCH } from "../../domain/rotation/rotation.js";
import { BALL_X, C, FONT, ROLE_ABBR } from "../../foundation/constants.js";
import { nameOfSpot, placeNames, roleOfSpot } from "../spots.js";
import { ACCENT, SOFT_EDGE } from "../theme.js";

export function NameCourt({ spots, size = 9.3, ball = null, reachOf = null, byRole = false, role = false, red = false, svgRef, onDown, holding = false }) {
  const list = spots.map((s) => ({ s, xy: s.xy, text: nameOfSpot(s, byRole, ROLE_ABBR) }));
  const names = placeNames(list, size, role);
  const shown = holding ? names.map((p) => ({ ...p, x: p.xy[0] * 100, y: p.xy[1] * 100 })) : names;
  const top = ball ? 9 : 0;
  const low = names.some((p) => p.out) || onDown ? Math.max(size * (role ? 2.1 : 1.35), 12) : 0;
  return (
    <svg ref={svgRef} viewBox={`0 ${-top} 100 ${100 + top + low}`} style={{ display: "block", width: "100%", height: "auto", fontFamily: FONT, touchAction: onDown ? "none" : "auto" }}>
      <rect x="0.3" y="0.3" width="99.4" height="99.4" fill="#FAFBFC" stroke={red ? C.red : C.edge} strokeWidth="0.6" />
      {reachOf && spots.filter((s) => s.xy[1] > NET_TOUCH && reachOf(s)).map((s, i) => (
        <circle key={i} className="reach" cx={s.xy[0] * 100} cy={s.xy[1] * 100} r={reachOf(s)} fill={SOFT_EDGE} opacity="0.2" />
      ))}
      <line x1="0" y1="33.3" x2="100" y2="33.3" stroke={C.edge} strokeWidth="0.7" strokeDasharray="2 1.6" />
      <rect x="0" y="0" width="100" height="2.2" fill={C.ink} />
      {ball && <path className="from" d={`M${BALL_X[ball] * 100 - 4} -7.5 h8 l-4 6 z`} fill={ACCENT} />}
      {shown.map((p) => (
        <g key={p.s.pos} data-x={p.xy[0]} data-y={p.xy[1]} onPointerDown={onDown ? (ev) => onDown(ev, p.s.pos) : undefined} style={{ cursor: onDown ? "grab" : undefined, userSelect: "none" }}>
          {onDown && <rect x={p.x - p.w / 2 - 2} y={p.y - p.h / 2 - 1} width={p.w + 4} height={p.h + 2} fill="transparent" />}
          <text x={p.x} y={p.y + (role ? -p.h * 0.05 : p.font * 0.36)} textAnchor="middle" fontSize={p.font} fontWeight={p.s.lib ? 700 : 400}
            fill={p.s.lib ? ACCENT : !byRole && p.s.e && p.s.e.placeholder ? C.muted : C.ink}>{p.text}</text>
          {role && <text x={p.x} y={p.y + p.h * 0.34} textAnchor="middle" fontSize={size * 0.64} fill={p.s.lib ? ACCENT : C.muted}>{roleOfSpot(p.s)}</text>}
        </g>
      ))}
    </svg>
  );
}
