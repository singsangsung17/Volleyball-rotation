import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { QUICK, TEAM, needsName } from "../../domain/match/quick.js";
import { entriesAt } from "../../domain/match/court.js";
import { onCourt } from "../../domain/rotation/rotation.js";
import { replayFrom } from "../../domain/match/video.js";
import { ClipPlayer } from "../components/ClipPlayer.jsx";
import { btn, primary, card, hint } from "../theme.js";

export function EndCheck({ match, undoLabel, onSave, onFix, onUndo }) {
  const score = `${match.us}：${match.them}`;
  return (
    <div style={{ display: "grid", gap: 12, textAlign: "center" }}>
      <div style={{ fontSize: 16, fontWeight: 800 }}>第 {match.setNo} 局打完了，{match.winner === "us" ? "我們贏" : "對方贏"}</div>
      <div>
        <div style={{ fontSize: 60, fontWeight: 800, lineHeight: 1.1 }} aria-label="比分">{score}</div>
        <div style={hint}>我們：對方</div>
      </div>
      <div style={{ fontSize: 20, fontWeight: 800 }}>記分板也是 {score} 嗎？</div>
      <button onClick={onSave} style={{ ...primary, minHeight: 60, fontSize: 18 }}>一樣，存起來</button>
      <button onClick={onFix} style={{ ...btn, minHeight: 52, fontSize: 16, fontWeight: 700 }}>不一樣</button>
      <button onClick={onUndo} disabled={!undoLabel} style={{ ...btn, minHeight: 46, opacity: undoLabel ? 1 : 0.4 }}>← 上一步{undoLabel ? `：退回「${undoLabel}」` : ""}</button>
    </div>
  );
}

export function NameLater({ set, roster, saved, onWho, onClose }) {
  const [todo] = useState(() => set.rallies.flatMap((ra, i) => (needsName(ra) ? [i] : [])));
  const [n, setN] = useState(0);
  const [others, setOthers] = useState(false);
  const [film, setFilm] = useState(false);
  const i = todo[n];
  const ra = set.rallies[i];
  const head = saved && <div role="status" style={{ textAlign: "center", padding: 12, borderRadius: 12, fontSize: 17, fontWeight: 800, color: "#fff", background: C.green }}>第 {set.setNo} 局存好了</div>;
  if (!ra) {
    return (
      <div style={{ display: "grid", gap: 12 }}>
        {head}
        <div style={{ ...card, textAlign: "center", fontSize: 17, fontWeight: 800 }}>都問完了</div>
        <button onClick={onClose} style={{ ...primary, minHeight: 52, fontSize: 17 }}>看結果</button>
      </div>
    );
  }
  const byId = Object.fromEntries(roster.map((e) => [e.id, e]));
  const spots = onCourt(entriesAt(set, i, byId), ra.rot, ra.serving);
  const people = spots.map((s) => {
    const id = s.lib ? set.liberoId || "__libero" : (s.e || {}).id;
    return { pos: s.pos, id, name: id === "__libero" ? "自由球員" : (byId[id] || {}).name || (set.names || {})[id] || "？" };
  });
  const rest = roster.filter((e) => !people.some((p) => p.id === e.id));
  const us = set.rallies.slice(0, i + 1).filter((x) => x.won).length;
  const next = () => { setN(n + 1); setOthers(false); setFilm(false); };
  const answer = (who) => { onWho(i, who); next(); };
  return (
    <div style={{ display: "grid", gap: 12 }}>
      {head}
      <div style={card}>
        <div className="flex items-baseline justify-between"><b>有 {todo.length} 球還沒點是誰</b><span style={hint}>第 {n + 1} 球，共 {todo.length} 球</span></div>
        <div style={{ fontSize: 15, marginTop: 8 }}>比分變成 <b>{us}：{i + 1 - us}</b> 的那一球，{QUICK[ra.end].label}。</div>
        {ra.clip && Number.isFinite(ra.sec) && !film && <button onClick={() => setFilm(true)} style={{ ...btn, marginTop: 8, fontWeight: 700 }}>▶ 看</button>}
        {film && <ClipPlayer key={i} clip={ra.clip} from={replayFrom(set.rallies, i)} onClose={() => setFilm(false)}><div style={{ fontSize: 14, fontWeight: 700 }}>第 {i + 1} 球</div></ClipPlayer>}
        <div style={{ textAlign: "center", fontSize: 20, fontWeight: 800, margin: "14px 0 8px" }}>{QUICK[ra.end].ask}</div>
        <div style={{ display: "grid", gap: 6, gridTemplateColumns: "repeat(3, 1fr)", padding: 8, borderRadius: 12, background: C.court }}>
          {people.map((p) => (
            <button key={p.pos} disabled={!p.id} onClick={() => answer(p.id)} style={{ ...btn, minHeight: 64, fontSize: 18, fontWeight: 800 }}>{p.name}</button>
          ))}
        </div>
        <div className="flex gap-2" style={{ marginTop: 8 }}>
          {ra.end === "usGift" && <button onClick={() => answer(TEAM)} style={{ ...btn, flex: 1, minHeight: 48, fontWeight: 700 }}>全隊</button>}
          {rest.length > 0 && <button onClick={() => setOthers(!others)} style={{ ...btn, flex: 1, minHeight: 48 }}>不在上面</button>}
          <button onClick={() => answer(null)} style={{ ...btn, flex: 1, minHeight: 48, fontWeight: 700 }}>不記得，下一球</button>
        </div>
        {others && <div className="flex gap-1 flex-wrap" style={{ marginTop: 8 }}>{rest.map((e) => <button key={e.id} onClick={() => answer(e.id)} style={{ ...btn, minHeight: 44 }}>{e.name || "？"}</button>)}</div>}
      </div>
      <button onClick={onClose} style={{ ...btn, minHeight: 48, fontSize: 15 }}>之後再點</button>
    </div>
  );
}
