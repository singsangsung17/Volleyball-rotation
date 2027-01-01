import { C } from "../../foundation/constants.js";
import { onCourt } from "../../domain/rotation/rotation.js";
import { PARTS, choicesOf, followed, noteLabel, partDone } from "../../domain/match/parts.js";
import { SOFT_EDGE, btn, primary, card, hint } from "../theme.js";

export function PartRecord({ match, lineup, liberoId, roster, server, undoLabel, onNote, onEnd, onUndo, onSub, onFix, onSave }) {
  const { part } = match;
  const notes = match.notes || [];
  const over = partDone(match);
  const won = followed(match);
  const serve = part === "recv" && match.serving;
  const nameOf = (id) => (id === "__libero" ? "自由球員" : (roster.find((e) => e.id === id) || {}).name || "？");
  const people = onCourt(lineup, match.rot, match.serving)
    .filter((s) => part !== "blk" || [4, 3, 2].includes(s.pos))
    .map((s) => ({ pos: s.pos, id: s.lib ? liberoId || "__libero" : s.e.id }));
  const say = (list) => list.map((n) => `${nameOf(n.who)} ${noteLabel(part, n)}`).join("、") || "沒有記";
  const undo = <button onClick={onUndo} disabled={!undoLabel} style={{ ...btn, width: "100%", minHeight: 46, opacity: undoLabel ? 1 : 0.4 }}>← 上一步{undoLabel ? `：退回「${undoLabel}」` : ""}</button>;
  const before = match.rallies.map((ra, i) => ({ ra, i })).slice(-3).reverse();
  const head = (
    <div style={{ textAlign: "center" }}>
      <div style={{ fontSize: 44, fontWeight: 800, lineHeight: 1.1 }} aria-label="比分">{match.us}：{match.them}</div>
      <div style={{ fontSize: 14, fontWeight: 700 }}>{over ? "這一局記完了" : `第 ${match.rallies.length + 1} 球・${match.serving ? `${server ? server.name || "？" : "？"}發球` : "對方發球"}`}</div>
      {!over && won !== undefined && <div style={{ fontSize: 14, fontWeight: 700, color: won ? C.green : C.red }}>這一球是{won ? "我們" : "對方"}得分</div>}
    </div>
  );
  if (over) {
    return (
      <div style={{ display: "grid", gap: 12 }}>
        {head}
        {!match.follow && <div style={{ textAlign: "center", fontSize: 18, fontWeight: 800 }}>記分板也是 {match.us}：{match.them} 嗎？</div>}
        <button onClick={onSave} style={{ ...primary, minHeight: 56, fontSize: 18 }}>{match.follow ? "存起來" : "一樣，存起來"}</button>
        {!match.follow && <button onClick={onFix} style={{ ...btn, minHeight: 48, fontWeight: 700 }}>不一樣</button>}
        {undo}
      </div>
    );
  }
  return (
    <div style={{ display: "grid", gap: 12 }}>
      {head}
      <div>
        <div style={{ textAlign: "center", fontSize: 17, fontWeight: 800, marginBottom: 8 }}>{serve ? "我們發球，對方一傳呢？" : part === "recv" ? "誰接發？接得怎麼樣？" : part === "atk" ? "誰攻擊？" : "誰攔網？"}</div>
        {serve ? (
          <div style={{ display: "grid", gap: 8, gridTemplateColumns: "1fr 1fr" }}>
            {choicesOf(match).map(([k, l]) => <button key={k} aria-pressed={notes.some((n) => n.kind === k)} onClick={() => onNote({ who: server ? server.id : null, kind: k, serve: true })} style={{ ...btn, minHeight: 60, fontSize: 17, fontWeight: 800, border: `2px solid ${SOFT_EDGE}`, ...(notes.some((n) => n.kind === k) ? { background: C.ink, color: C.paper } : {}) }}>{l}</button>)}
          </div>
        ) : (
          <div style={{ display: "grid", gap: 6, gridTemplateColumns: "repeat(3, 1fr)", padding: 8, borderRadius: 12, background: C.court }}>
            {people.map((p) => (
              <div key={p.pos} role="group" aria-label={`${nameOf(p.id)}${PARTS[part].label}`} style={{ display: "grid", gap: 4, padding: 4, borderRadius: 10, background: C.panel }}>
                <div style={{ textAlign: "center", fontSize: 15, fontWeight: 800 }}>{nameOf(p.id)}</div>
                {choicesOf(match).map(([k, l]) => <button key={k} onClick={() => onNote({ who: p.id, kind: k })} style={{ ...btn, minHeight: 44, padding: 0, fontSize: 14, fontWeight: 700 }}>{l}</button>)}
              </div>
            ))}
          </div>
        )}
      </div>
      <div role="status" style={{ textAlign: "center", fontSize: 14, fontWeight: 700 }}>這一球：{say(notes)}</div>
      {won !== undefined ? <button onClick={() => onEnd(won)} style={{ ...primary, minHeight: 60, fontSize: 18 }}>下一球</button> : <><div className="flex gap-2">
        {[[true, "我們得分", C.green], [false, "對方得分", C.red]].map(([won, l, col]) => <button key={l} onClick={() => onEnd(won)} style={{ ...btn, flex: 1, minHeight: 60, fontSize: 18, fontWeight: 800, color: "#fff", background: col }}>{l}</button>)}
      </div>
      <div style={{ ...hint, textAlign: "center" }}>沒有{PARTS[part].label}也要按誰得分，才對得上是第幾球。{choicesOf(match).filter(([k]) => ["v", "x", "ace", "miss"].includes(k)).map(([, l]) => `「${l}」`).join("")}按了就直接算一分。</div>
      <div className="flex gap-2">
        {[["換人", onSub], ["比分不對", onFix]].map(([l, run]) => <button key={l} disabled={notes.length > 0} onClick={run} style={{ ...btn, flex: 1, minHeight: 46, fontWeight: 700, opacity: notes.length ? 0.4 : 1 }}>{l}</button>)}
      </div></>}
      {undo}
      {before.length > 0 && <div style={{ ...card, padding: 12 }}>{before.map(({ ra, i }) => <div key={i} style={{ fontSize: 14, lineHeight: 1.9 }}>第 {i + 1} 球・<b style={{ color: ra.won ? C.green : C.red }}>{ra.won ? "我們得分" : "對方得分"}</b>・{say(ra.notes || [])}</div>)}</div>}
    </div>
  );
}
