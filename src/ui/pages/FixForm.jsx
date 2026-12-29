import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { courtAt } from "../../domain/match/court.js";
import { findFix } from "../../domain/match/fix.js";
import { btn, primary, card, hint, pick } from "../theme.js";

const NEVER = "never";

export function FixForm({ match, roster, onFix, onClose }) {
  const [us, setUs] = useState(match.us);
  const [them, setThem] = useState(match.them);
  const [serving, setServing] = useState(match.serving);
  const served = match.serving || match.rallies.some((ra) => ra.serving);
  const [slot, setSlot] = useState(served ? match.rot : NEVER);
  const [bad, setBad] = useState(false);
  const now = courtAt(match);
  const nameOf = (id) => (roster.find((e) => e.id === id) || {}).name || "？";
  const change = (run) => { setBad(false); run(); };
  const canNever = !serving && us === 0;
  const chosen = slot === NEVER && !canNever ? null : slot;
  const same = us === match.us && them === match.them && serving === match.serving && (chosen === NEVER ? !served : chosen === match.rot);
  const submit = () => {
    const ops = findFix(match, { us, them, serving, rot: chosen === NEVER ? 0 : chosen, ...(chosen === NEVER ? { never: true } : {}) });
    if (ops) onFix(ops); else setBad(true);
  };
  const row = (label, value, set) => (
    <div className="flex items-center gap-2" style={{ marginTop: 8 }}>
      <b style={{ flex: 1, fontSize: 16 }}>{label}</b>
      <button disabled={value === 0} onClick={() => change(() => set(value - 1))} aria-label={`${label}少 1 分`} style={{ ...btn, width: 52, height: 52, fontSize: 24, fontWeight: 800, opacity: value === 0 ? 0.4 : 1 }}>−</button>
      <span aria-label={`${label}幾分`} style={{ minWidth: 52, textAlign: "center", fontSize: 32, fontWeight: 800 }}>{value}</span>
      <button disabled={value >= 99} onClick={() => change(() => set(value + 1))} aria-label={`${label}多 1 分`} style={{ ...btn, width: 52, height: 52, fontSize: 24, fontWeight: 800 }}>＋</button>
    </div>
  );
  return (
    <div role="group" aria-label="照場上改" style={{ display: "grid", gap: 12 }}>
      <div style={{ fontSize: 20, fontWeight: 800 }}>看一下場上，現在是怎樣？</div>
      <div style={{ ...card, padding: 12 }}>
        <b style={{ fontSize: 15 }}>記分板幾分？</b>
        {row("我們", us, setUs)}
        {row("對方", them, setThem)}
      </div>
      <div style={{ ...card, padding: 12 }}>
        <b style={{ fontSize: 15 }}>現在誰發球？</b>
        <div className="flex gap-2" style={{ marginTop: 8 }}>
          {[[true, "我們發球"], [false, "對方發球"]].map(([s, l]) => (
            <button key={l} onClick={() => change(() => setServing(s))} aria-pressed={serving === s} style={{ ...pick(serving === s), flex: 1, minHeight: 48, fontSize: 16, fontWeight: 700 }}>{l}</button>
          ))}
        </div>
        <div style={{ fontSize: 15, fontWeight: 800, margin: "14px 0 8px" }}>{serving ? "是誰在發球？" : "我們上一個發球的是誰？"}</div>
        <div style={{ display: "grid", gap: 6, gridTemplateColumns: "repeat(3, 1fr)", padding: 8, borderRadius: 12, background: C.court }}>
          {[4, 3, 2, 5, 6, 1].map((pos) => {
            const s = (pos - 1 + match.rot) % 6;
            const on = chosen === s;
            return (
              <button key={pos} onClick={() => change(() => setSlot(s))} aria-pressed={on} aria-label={`${nameOf(now[s])}發球`}
                style={{ ...btn, minHeight: 56, fontSize: 18, fontWeight: 800, background: on ? C.ink : C.panel, color: on ? C.paper : C.ink }}>{nameOf(now[s])}</button>
            );
          })}
        </div>
        {canNever && <button onClick={() => change(() => setSlot(NEVER))} aria-pressed={chosen === NEVER} style={{ ...pick(chosen === NEVER), width: "100%", marginTop: 8, minHeight: 46 }}>我們還沒發過球</button>}
        <div style={{ ...hint, marginTop: 8 }}>發球的人不在上面的話，是場上換過人，先回去按「換人」。</div>
      </div>
      {bad && <div role="alert" style={{ fontSize: 14, fontWeight: 700, color: C.red, lineHeight: 1.7 }}>照規則，這個比分不會輪到這個人發球。再看一次記分板和發球的人。</div>}
      <button disabled={same || chosen === null} onClick={submit} style={{ ...primary, minHeight: 52, fontSize: 17, opacity: same || chosen === null ? 0.4 : 1 }}>
        {chosen === null ? "先點發球的人" : same ? "跟現在記的一樣" : "照這樣改"}
      </button>
      <button onClick={onClose} style={{ ...btn, minHeight: 46 }}>不用改，回去記分</button>
    </div>
  );
}

export function FixedNote({ match, server, lines, onGo, onUndo }) {
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div role="status" style={{ textAlign: "center", padding: 12, borderRadius: 12, fontSize: 17, fontWeight: 800, color: "#fff", background: C.green }}>改好了，跟場上一樣</div>
      <div style={{ textAlign: "center" }}>
        <div style={{ fontSize: 48, fontWeight: 800, lineHeight: 1.1 }} aria-label="比分">{match.us}：{match.them}</div>
        <div style={{ fontSize: 14, fontWeight: 700 }}>第 {match.rot + 1} 輪{match.winner ? "" : match.serving ? `・${server}發球` : "・對方發球"}</div>
      </div>
      <div style={{ ...card, padding: 12, lineHeight: 1.8 }}>
        <b>改了什麼</b>
        {lines.map((x) => <div key={x} style={{ fontSize: 14 }}>{x}</div>)}
      </div>
      <button onClick={onGo} style={{ ...primary, minHeight: 52, fontSize: 17 }}>{match.winner ? "這一局打完了，去核對" : "繼續記下一球"}</button>
      <button onClick={onUndo} style={{ ...btn, minHeight: 46 }}>← 不對，退回去</button>
    </div>
  );
}
