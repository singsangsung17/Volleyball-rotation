import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { QUICK, groupOf, whoOf } from "../../domain/match/quick.js";
import { replayFrom } from "../../domain/match/video.js";
import { dayText } from "../../domain/practice/practice.js";
import { btn, card, title, hint } from "../theme.js";
import { ClipPlayer } from "./ClipPlayer.jsx";

export function StarBalls({ sets, games, playerId, heading }) {
  const [open, setOpen] = useState(null);
  const balls = sets.flatMap((x, k) => (x.rallies || []).flatMap((ra, i) =>
    (ra.star && groupOf(ra) === "usKill" && whoOf(ra) === playerId ? [{ key: `${k}-${i}`, x, ra, i, game: games.find((g) => g.id === x.gameId) || {} }] : [])));
  if (!balls.length) return null;
  return (
    <div role="group" aria-label={heading} style={{ ...card, marginTop: 14 }}>
      <div style={title}>★ {heading}</div>
      {balls.map(({ key, x, ra, i, game }) => (
        <div key={key} style={{ borderTop: `1px solid ${C.edge}`, marginTop: 8, paddingTop: 8 }}>
          <div className="flex items-center gap-2">
            <span style={{ flex: 1 }}><b>{(QUICK[ra.end] || {}).label || "得分"}</b><span style={{ ...hint, display: "block" }}>{game.date ? `${dayText(game.date)} ` : ""}{game.name || x.name} 第 {x.setNo} 局</span></span>
            {ra.clip && Number.isFinite(ra.sec) && open !== key && <button onClick={() => setOpen(key)} style={btn}>▶ 看</button>}
          </div>
          {open === key && <ClipPlayer clip={ra.clip} from={replayFrom(x.rallies, i)} onClose={() => setOpen(null)} />}
        </div>
      ))}
    </div>
  );
}
