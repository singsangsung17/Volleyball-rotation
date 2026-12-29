import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { QUICK, TEAM, QUICK_WIN, QUICK_LOSE, firstChoices, waitingFor, needsName } from "../../domain/match/quick.js";
import { onCourt } from "../../domain/rotation/rotation.js";
import { serveRun } from "../../domain/match/court.js";
import { btn, primary, hint } from "../theme.js";

export function QuickRecord({ match, lineupAt, liberoId, roster, server, said, skipped, onSkip, onSub, undoLabel, onResult, onWho, onFirst, onUndo, onFinish, onStar }) {
  const [others, setOthers] = useState(-1);
  const last = match.rallies[match.rallies.length - 1];
  const waiting = skipped ? null : waitingFor(last);
  const asking = waiting === "who";
  const first = waiting === "first";
  const showOthers = asking && others === match.rallies.length;
  const over = match.page === "done";
  const spots = asking || first ? onCourt(lineupAt(match.rallies.length - 1), last.rot, last.serving) : onCourt(lineupAt(match.rallies.length), match.rot, match.serving);
  const nameById = (id) => (roster.find((e) => e.id === id) || {}).name || "？";
  const people = spots.map((s) => {
    const id = s.lib ? liberoId || "__libero" : s.e.id;
    return { pos: s.pos, id, name: id === "__libero" ? "自由球員" : nameById(id), lib: s.lib };
  });
  const bench = roster.filter((e) => !people.some((p) => p.id === e.id));
  const later = match.rallies.filter(needsName).length;
  const run = server ? serveRun(match, server.id) : 1;
  const big = (k) => {
    const strong = !k.endsWith("Unsure");
    const col = QUICK[k].won ? C.green : C.red;
    return (
      <button key={k} disabled={over} onClick={() => onResult(k)}
        style={{ ...btn, minHeight: strong ? 84 : 52, fontSize: strong ? 20 : 14, fontWeight: 800, opacity: over ? 0.35 : asking && last.end !== k ? 0.55 : 1,
          color: strong ? "#fff" : col, background: strong ? col : C.panel, border: `2px solid ${col}` }}>
        {asking && last.end === k ? "✓ " : ""}{QUICK[k].label}
      </button>
    );
  };
  const side = (label, list, cls) => (
    <div className={cls} style={{ display: "grid", gap: 8, alignContent: "start" }}>
      <div style={{ textAlign: "center", fontWeight: 800, fontSize: 14 }}>{label}</div>
      {list.map(big)}
    </div>
  );
  return (
    <div className={asking || first ? "quick asking" : "quick"}>
      <style>{`
        .quick .board { display: grid; gap: 10px; grid-template-columns: 1fr 1fr; }
        .quick .people { grid-column: 1 / -1; order: 3; }
        @media (max-width: 719px) { .quick:not(.asking) .people { display: none; } }
        .quick.asking .win, .quick.asking .lose { display: none !important; }
        @media (min-width: 720px) {
          .quick .board { grid-template-columns: 1fr 1.5fr 1fr; }
          .quick .people { grid-column: auto; order: 0; }
          .quick.asking .win, .quick.asking .lose { display: grid !important; }
        }
      `}</style>
      <div style={{ textAlign: "center", marginBottom: 12 }}>
        <div style={{ fontSize: 48, fontWeight: 800, lineHeight: 1.1 }} aria-label="比分">{match.us}：{match.them}</div>
        <div style={{ fontSize: 14, fontWeight: 700 }}>
          第 {match.rot + 1} 輪
          {!over && (match.serving ? `・${server ? server.name || "？" : "？"}發球${run > 1 ? `，連續第 ${run} 球` : ""}` : "・對方發球")}
        </div>
      </div>

      {said && (
        <div key={said.n} role="status" className="said" style={{ textAlign: "center", padding: "10px 12px", marginBottom: 12, borderRadius: 12, fontSize: 17, fontWeight: 800, color: "#fff", background: said.tone }}>
          {said.text}
        </div>
      )}

      {over && (
        <div style={{ textAlign: "center", padding: 12, marginBottom: 12, borderRadius: 12, background: C.paper }}>
          <div style={{ fontSize: 18, fontWeight: 800 }}>這一局打完了，{match.winner === "us" ? "我們贏" : "對方贏"}</div>
          <button onClick={onFinish} style={{ ...primary, marginTop: 8, fontSize: 16 }}>存起來，看結果</button>
        </div>
      )}

      <div className="board">
        {side("我們得分", QUICK_WIN, "win")}
        <div className="people">
          <div style={{ textAlign: "center", fontSize: asking || first ? 20 : 14, fontWeight: 800, marginBottom: 8 }} aria-live="polite">
            {asking ? QUICK[last.end].ask : !first ? "場上六個人" : last.serving ? `${last.serverId ? nameById(last.serverId) : "我們"}的發球，對方一傳呢？` : "誰接發？接得怎麼樣？"}
          </div>
          {first && last.serving ? (
            <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(3, 1fr)" }}>
              {firstChoices(last).map(([k, l]) => (
                <button key={k} onClick={() => onFirst(k)} style={{ ...btn, minHeight: 68, fontSize: 17, fontWeight: 800, border: `2px solid ${C.ink}` }}>{l}</button>
              ))}
            </div>
          ) : (
          <div style={{ display: "grid", gap: 6, gridTemplateColumns: "repeat(3, 1fr)", padding: 8, borderRadius: 12, background: C.court }}>
            {people.map((p) => (first ? (
              <div key={p.pos} role="group" aria-label={`${p.name}接發`} style={{ display: "grid", gap: 4, padding: 4, borderRadius: 10, background: C.panel }}>
                <div style={{ textAlign: "center", fontSize: 15, lineHeight: 1.3, fontWeight: 800 }}>{p.name}</div>
                {firstChoices(last).map(([k, l]) => (
                  <button key={k} onClick={() => onFirst(k, p.id)} style={{ ...btn, minHeight: 38, padding: 0, fontSize: 14, fontWeight: 700 }}>{l}</button>
                ))}
              </div>
            ) : (
              <button key={p.pos} disabled={!asking} onClick={() => onWho(p.id)}
                style={{ ...btn, minHeight: 68, fontSize: 18, fontWeight: 800, color: C.ink, cursor: asking ? "pointer" : "default",
                  border: asking ? `2px solid ${C.ink}` : "2px solid transparent" }}>
                {p.name}
              </button>
            )))}
          </div>
          )}
          {first && (
            <button onClick={() => onFirst("none")} style={{ ...btn, width: "100%", marginTop: 8, minHeight: 48, fontWeight: 700 }}>
              {last.serving ? "不確定，下一球" : "沒有接發或不確定，下一球"}
            </button>
          )}
          {asking && (
            <div className="flex gap-2" style={{ marginTop: 8 }}>
              {last.end === "usGift" && <button onClick={() => onWho(TEAM)} style={{ ...btn, flex: 1, minHeight: 48, fontWeight: 800, border: `2px solid ${C.ink}` }}>全隊</button>}
              <button onClick={() => onWho(null)} style={{ ...btn, flex: 1, minHeight: 48, fontWeight: 700 }}>不確定</button>
              {bench.length > 0 && <button onClick={() => setOthers(match.rallies.length)} style={{ ...btn, flex: 1, minHeight: 48, fontWeight: 700 }}>不在上面</button>}
            </div>
          )}
          {waiting && !over && (
            <button onClick={onSkip} style={{ ...primary, width: "100%", marginTop: 8, minHeight: 52, fontSize: 16 }}>先跳過，記下一球</button>
          )}
          {asking && !over && <div style={{ ...hint, marginTop: 6, textAlign: "center" }}>等一下補：{later} 球</div>}
          {showOthers && (
            <div className="flex gap-1 flex-wrap" style={{ marginTop: 8 }}>
              {bench.map((e) => <button key={e.id} onClick={() => onWho(e.id)} style={{ ...btn, minHeight: 44 }}>{e.name || "？"}</button>)}
            </div>
          )}
        </div>
        {side("對方得分", QUICK_LOSE, "lose")}
      </div>

      {!waiting && !over && (
        <button onClick={onSub} style={{ ...btn, width: "100%", marginTop: 12, minHeight: 46, fontSize: 15, fontWeight: 700 }}>換人</button>
      )}
      {!waiting && later > 0 && <div style={{ ...hint, marginTop: 8, textAlign: "center" }}>還有 {later} 球沒點是誰，有空再到下面「記過的球」補。</div>}
      {last && (
        <button onClick={() => onStar(match.rallies.length - 1)} aria-pressed={!!last.star}
          style={{ ...btn, width: "100%", marginTop: 12, minHeight: 46, fontSize: 15, fontWeight: 700, ...(last.star ? { background: "#FBF0CF", border: "1px solid #D9A621" } : {}) }}>
          <span style={{ color: "#D9A621", fontSize: 20 }}>{last.star ? "★" : "☆"}</span> {last.star ? "已標記剛才這一球" : "標記剛才這一球"}
        </button>
      )}
      <button onClick={onUndo} disabled={!undoLabel} style={{ ...btn, width: "100%", marginTop: 12, minHeight: 46, opacity: undoLabel ? 1 : 0.4 }}>
        ← 上一步{undoLabel ? `：退回「${undoLabel}」` : ""}
      </button>
      <div style={{ ...hint, marginTop: 6, textAlign: "center" }}>按錯了就按上一步。更前面記錯的，在下面「記過的球」點那一球改。不知道是誰，就按「不確定」。</div>
    </div>
  );
}
