import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { REACH } from "../../domain/match/reach.js";
import { ACCENT, hint, title } from "../theme.js";
import { ReachBar } from "../components/ReachBar.jsx";

export function ReachView({ roster, onPatch }) {
  const [pace, setPace] = useState("fast");
  return (
    <div>
      <div style={title}>防守範圍</div>
      <div role="group" aria-label="快球或慢球" className="flex" style={{ gap: 24, margin: "10px 0 12px" }}>
        {Object.entries(REACH).map(([k, x]) => (
          <button key={k} aria-pressed={pace === k} onClick={() => setPace(k)} style={{ border: "none", borderBottom: `3px solid ${pace === k ? ACCENT : "transparent"}`, background: "none", fontFamily: "inherit", cursor: "pointer", minHeight: 44, padding: "0 0 4px", fontSize: 20, fontWeight: pace === k ? 700 : 400, color: pace === k ? C.ink : C.muted }}>{x.name}</button>
        ))}
      </div>
      <div style={{ ...hint, fontSize: 15, marginBottom: 10 }}>越往右，接得到越遠。還不知道的人，留著「不確定」就好。</div>
      {roster.map((e) => <ReachBar key={e.id} e={e} pace={pace} label={e.name || "？"} onPatch={onPatch} />)}
    </div>
  );
}
