import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { ENOUGH, RECENT, eventsOf, personTrend, rotationTrend, teamTrend } from "../../domain/match/trend.js";
import { dayText } from "../../domain/practice/practice.js";
import { btn, card, title, hint, pick } from "../theme.js";

function Spark({ dots, label }) {
  if (dots.length < 2) return <span style={{ width: 90 }} />;
  const x = (i) => 5 + (i * 80) / (dots.length - 1);
  const y = (d) => 27 - (d.pct * 24) / 100;
  const end = dots[dots.length - 1];
  return (
    <svg width="90" height="30" role="img" aria-label={`${label}：${dots.map((d) => `${d.pct}%`).join("、")}`}>
      <polyline fill="none" stroke={C.ink} strokeWidth="2" strokeLinejoin="round" points={dots.map((d, i) => `${x(i)},${y(d)}`).join(" ")} />
      <circle cx={x(dots.length - 1)} cy={y(end)} r="3.5" fill={C.ink} />
    </svg>
  );
}

export function TrendPanel({ sets, games, playerId = null, heading = "趨勢" }) {
  const [only, setOnly] = useState("all");
  const [open, setOpen] = useState(null);
  const events = eventsOf(sets, games, only);
  const rows = playerId ? personTrend(playerId, events) : teamTrend(events);
  const rots = playerId ? null : rotationTrend(events);
  return (
    <div role="group" aria-label={heading} style={card}>
      <div style={title}>{heading}</div>
      <div style={hint}>最近 {RECENT} 次跟之前比。一次練習或一場比賽算一次。</div>
      <div className="flex gap-1" style={{ marginTop: 8 }}>
        {[["all", "全部"], ["practice", "練習"], ["game", "比賽"]].map(([k, l]) => <button key={k} aria-pressed={only === k} onClick={() => setOnly(k)} style={{ ...pick(only === k), flex: 1, minHeight: 42 }}>{l}</button>)}
      </div>
      {rows.map((r) => (
        <div key={r.key} style={{ borderTop: `1px solid ${C.edge}`, marginTop: 10, paddingTop: 10 }}>
          <button onClick={() => setOpen(open === r.key ? null : r.key)} aria-expanded={open === r.key} aria-label={`${r.label}是怎麼算的`} className="flex items-center gap-2" style={{ ...btn, width: "100%", border: "none", padding: 0, textAlign: "left" }}>
            <span style={{ flex: 1 }}><b style={{ fontSize: 15 }}>{r.label}</b><span style={{ ...hint, display: "block" }}>{r.enough ? `之前 ${r.before.pct}%・最近 ${r.now.total} 球` : `還不夠算・最近 ${r.now.total} 球、之前 ${r.before.total} 球`}</span></span>
            <Spark dots={r.dots} label={r.label} />
            <b style={{ fontSize: 22, minWidth: 58, textAlign: "right" }}>{r.enough ? `${r.now.pct}%` : "—"}</b>
          </button>
          {open === r.key && <div style={{ ...hint, marginTop: 6 }}>{r.dots.length ? r.dots.map((d) => <div key={d.id}>{dayText(d.date)} {d.name}：{d.part}／{d.total} 球，{d.pct}%</div>) : "還沒有記到這一項。"}<div>最近和之前都要有 {ENOUGH} 球才比。</div></div>}
        </div>
      ))}
      {rots && events.length > 0 && (
        <div style={{ borderTop: `1px solid ${C.edge}`, marginTop: 10, paddingTop: 10 }}>
          <b style={{ fontSize: 15 }}>每一輪，得分減失分</b> <span style={hint}>最近 {RECENT} 次</span>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(6, 1fr)", gap: 6, marginTop: 8 }}>
            {rots.map((r, i) => <div key={i} style={{ background: C.paper, borderRadius: 8, padding: "6px 0", textAlign: "center" }}><div style={{ fontSize: 11, color: C.muted }}>第 {i + 1} 輪</div><b style={{ fontSize: 17, color: r.net < 0 ? C.red : C.ink }}>{r.net > 0 ? `+${r.net}` : r.net}</b><div style={{ fontSize: 10.5, color: C.muted }}>{r.won}：{r.lost}</div></div>)}
          </div>
        </div>
      )}
    </div>
  );
}
