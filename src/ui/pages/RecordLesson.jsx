import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { whatText } from "../../domain/practice/jobs.js";
import { LESSONS, lessonsFor } from "../recordLesson.js";
import { act, link, note, plainBtn } from "../theme.js";

const big = { fontSize: 25, fontWeight: 800, lineHeight: 1.3 };
const TONE = { win: C.green, lose: C.red };
const skin = (tone) => (tone ? { border: "none", background: TONE[tone], color: "#fff" } : { border: `2px solid ${C.edge}`, background: C.panel, color: C.ink });

function HowTo({ kind, onGo }) {
  const { lead, means, after, balls } = LESSONS[kind];
  return (
    <>
      <div style={big}>怎麼{whatText(kind)}？</div>
      <div style={note}>{lead}</div>
      {means.map((x) => (
        <div key={x.key} className="flex items-center" style={{ gap: 12, marginTop: 10 }}>
          <b style={{ ...skin(x.tone), flex: "none", width: 112, padding: "9px 0", borderRadius: 10, textAlign: "center", fontSize: 16 }}>{x.label}</b>
          <span style={{ fontSize: 16, lineHeight: 1.5 }}>{x.text}</span>
        </div>
      ))}
      <div style={{ fontSize: 16, marginTop: 16 }}><b>{after[0]}</b>{after[1]}</div>
      <button onClick={onGo} style={{ ...act, marginTop: 16 }}>練習 {balls.length} 球</button>
      <div style={{ ...note, marginTop: 6 }}>練習的不會存進去，按錯沒關係。</div>
    </>
  );
}

export function RecordLesson({ kind = "all", next = null, onNext = () => {}, onDone, back = "回到記錄" }) {
  const [at, setAt] = useState(-1);
  const [said, setSaid] = useState(null);
  const { means, order, balls } = LESSONS[kind];
  const go = (n) => { setAt(n); setSaid(null); };
  if (at < 0) return <HowTo kind={kind} onGo={() => go(0)} />;
  if (at >= balls.length) {
    return (
      <>
        <div style={big}>{whatText(kind)}練完了</div>
        {next && <button onClick={() => onNext(next)} style={{ ...act, marginTop: 16 }}>接著練{whatText(next)}</button>}
        <button onClick={onDone} style={next ? { ...plainBtn, marginTop: 10 } : { ...act, marginTop: 16 }}>{back}</button>
        <button onClick={() => go(0)} style={{ ...link, minHeight: 44 }}>再練一次</button>
      </>
    );
  }
  const [ball, end, why] = balls[at];
  const nameOf = (k) => means.find((x) => x.key === k).label;
  const list = order ? order.map((k) => means.find((x) => x.key === k)) : means;
  return (
    <>
      <div style={note}>第 {at + 1} 球，共 {balls.length} 球</div>
      <div style={{ background: C.paper, borderRadius: 10, padding: 16, marginTop: 8, fontSize: 20, fontWeight: 700, lineHeight: 1.5 }}>{ball}</div>
      <b style={{ display: "block", fontSize: 16, marginTop: 14 }}>要按哪一個？</b>
      <div role="group" aria-label="要按哪一個" style={{ display: "grid", gridTemplateColumns: list.length === 4 ? "1fr 1fr" : "1fr", gap: 10, marginTop: 8 }}>
        {list.map((x) => (
          <button key={x.key} disabled={!!said} onClick={() => setSaid(x.key)}
            style={{ ...skin(x.tone), ...(said && x.key === end && !x.tone ? { borderColor: C.green } : {}), minHeight: list.length === 4 ? 64 : 48, borderRadius: 10, fontFamily: "inherit", fontSize: 18, fontWeight: 700, cursor: said ? "default" : "pointer", opacity: said && x.key !== end ? 0.35 : 1 }}>{x.label}</button>
        ))}
      </div>
      {said ? (
        <>
          <div role="status" style={{ marginTop: 14 }}>
            <b style={{ display: "block", fontSize: 20, color: said === end ? C.green : C.red }}>{said === end ? `對，是「${nameOf(end)}」` : `你按「${nameOf(said)}」，這一球是「${nameOf(end)}」`}</b>
            <div style={{ fontSize: 16, lineHeight: 1.6 }}>{why}</div>
          </div>
          <button onClick={() => go(at + 1)} style={{ ...act, marginTop: 12 }}>{at + 1 < balls.length ? "下一球" : "練完了"}</button>
        </>
      ) : <button onClick={() => go(-1)} style={{ ...link, minHeight: 44, marginTop: 6 }}>回去看怎麼記</button>}
    </>
  );
}

export function LearnRecord({ what }) {
  const [kind, setKind] = useState(null);
  const kinds = lessonsFor(what);
  if (!kind) return <div className="flex gap-2" style={{ marginTop: 10 }}>{kinds.map((k) => <button key={k} onClick={() => setKind(k)} style={plainBtn}>怎麼{whatText(k)}</button>)}</div>;
  return (
    <div style={{ background: C.panel, border: `1px solid ${C.edge}`, borderRadius: 10, padding: 12, marginTop: 10 }}>
      <RecordLesson key={kind} kind={kind} next={kinds[kinds.indexOf(kind) + 1] || null} onNext={setKind} onDone={() => setKind(null)} back="學好了" />
      <button onClick={() => setKind(null)} style={{ ...link, minHeight: 44 }}>收起來</button>
    </div>
  );
}
