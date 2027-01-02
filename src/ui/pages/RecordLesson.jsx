import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { QUICK_LOSE, QUICK_WIN } from "../../domain/match/quick.js";
import { LESSON, MEANS, nameOfEnd } from "../recordLesson.js";
import { act, link, note } from "../theme.js";

const WIN = QUICK_WIN.filter((k) => MEANS[k]);
const LOSE = QUICK_LOSE.filter((k) => MEANS[k]);
const toneOf = (k) => (WIN.includes(k) ? C.green : C.red);
const big = { fontSize: 25, fontWeight: 800, lineHeight: 1.3 };

function HowTo({ onGo }) {
  return (
    <>
      <div style={note}>一球結束才按，通常按兩下。</div>
      <b style={{ display: "block", fontSize: 16, marginTop: 14 }}>第 1 下：這一分怎麼來的</b>
      {[...WIN, ...LOSE].map((k) => (
        <div key={k} className="flex items-center" style={{ gap: 10, marginTop: 8 }}>
          <b style={{ flex: "none", width: 108, padding: "9px 0", borderRadius: 8, textAlign: "center", fontSize: 16, color: "#fff", background: toneOf(k) }}>{nameOfEnd(k)}</b>
          <span style={{ fontSize: 16, lineHeight: 1.5 }}>{MEANS[k]}</span>
        </div>
      ))}
      <b style={{ display: "block", fontSize: 16, marginTop: 16 }}>第 2 下：點是誰</b>
      <div style={note}>來不及看就按「先跳過，記下一球」，打完再補。真的不知道就按「不確定」，不要猜。按「我們能改」會多問一題：怎麼失誤的。</div>
      <b style={{ display: "block", fontSize: 16, marginTop: 16 }}>最後：發球或接發怎麼樣</b>
      <div style={note}>有看到再按。沒看到就按「不確定，下一球」。</div>
      <button onClick={onGo} style={{ ...act, marginTop: 16 }}>練習 {LESSON.length} 球</button>
      <div style={{ ...note, marginTop: 6 }}>練習的不會存進去，按錯沒關係。</div>
    </>
  );
}

export function RecordLesson({ onDone }) {
  const [at, setAt] = useState(-1);
  const [said, setSaid] = useState(null);
  const go = (n) => { setAt(n); setSaid(null); window.scrollTo(0, 0); };
  if (at < 0) return <HowTo onGo={() => go(0)} />;
  if (at >= LESSON.length) {
    return (
      <>
        <div style={big}>練完了</div>
        <div style={{ fontSize: 16, marginTop: 4 }}>要教別人的話，把手機給她，從第 1 球開始練。</div>
        <button onClick={() => go(0)} style={{ ...act, marginTop: 16 }}>從第 1 球再練一次</button>
        <button onClick={onDone} style={{ ...link, minHeight: 44 }}>回到記錄</button>
      </>
    );
  }
  const q = LESSON[at];
  const right = said === q.end;
  return (
    <>
      <div style={note}>練習第 {at + 1} 球，共 {LESSON.length} 球</div>
      <div style={{ background: C.paper, borderRadius: 10, padding: 16, marginTop: 8, fontSize: 20, fontWeight: 700, lineHeight: 1.5 }}>{q.ball}</div>
      <b style={{ display: "block", fontSize: 16, marginTop: 16 }}>要按哪一個？</b>
      <div role="group" aria-label="要按哪一個" style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 8 }}>
        {[WIN[0], LOSE[0], WIN[1], LOSE[1]].map((k) => (
          <button key={k} disabled={!!said} onClick={() => setSaid(k)}
            style={{ minHeight: 68, border: "none", borderRadius: 10, fontFamily: "inherit", fontSize: 19, fontWeight: 700, color: "#fff", background: toneOf(k), cursor: said ? "default" : "pointer", opacity: said && k !== q.end ? 0.3 : 1 }}>{nameOfEnd(k)}</button>
        ))}
      </div>
      {said ? (
        <>
          <div role="status" style={{ marginTop: 16 }}>
            <b style={{ display: "block", fontSize: 20, color: right ? C.green : C.red }}>{right ? `對，是「${nameOfEnd(q.end)}」` : `你按「${nameOfEnd(said)}」，這一球是「${nameOfEnd(q.end)}」`}</b>
            <div style={{ fontSize: 16, lineHeight: 1.6 }}>{q.why}</div>
          </div>
          <button onClick={() => go(at + 1)} style={{ ...act, marginTop: 12 }}>{at + 1 < LESSON.length ? "下一球" : "練完了"}</button>
        </>
      ) : <button onClick={() => go(-1)} style={{ ...link, minHeight: 44, marginTop: 6 }}>回去看怎麼記</button>}
    </>
  );
}
