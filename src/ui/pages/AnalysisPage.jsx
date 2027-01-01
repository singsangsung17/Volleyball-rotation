import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { LATELY, TALLY_ITEMS, tallyTrend } from "../../domain/practice/tally.js";
import { receiveOf, serveOf } from "../../domain/match/skill.js";
import { dayText } from "../../domain/practice/practice.js";
import { Spark } from "../components/Spark.jsx";
import { TrendPanel } from "./TrendPanel.jsx";
import { act, btn, choose, flat, note } from "../theme.js";

const inGame = { serve: ["發球成功率", (id, sets) => serveOf(id, sets).ok], receive: ["接發到位率", (id, sets) => receiveOf(id, sets).good] };

export function AnalysisPage({ roster, sets, games, all, seeOnly = null, onRecord }) {
  const [view, setView] = useState("practice");
  const [key, setKey] = useState("serve");
  const [open, setOpen] = useState(seeOnly);
  const [, label, good] = TALLY_ITEMS.find(([k]) => k === key);
  const people = roster.filter((e) => (seeOnly ? e.id === seeOnly : e.name));
  const rows = people.map((e) => ({ e, ...tallyTrend(e, key) })).filter((r) => r.dots.length);
  const [name, calc] = inGame[key];
  const tabs = !seeOnly && (
    <div role="group" aria-label="看什麼變化" className="flex" style={{ gap: 6, marginBottom: 12 }}>
      {[["practice", "練習的變化"], ["game", "全隊比賽趨勢"]].map(([k, l]) => <button key={k} aria-pressed={view === k} onClick={() => setView(k)} style={{ ...choose(view === k), flex: 1, minHeight: 46, fontSize: 16 }}>{l}</button>)}
    </div>
  );
  if (!seeOnly && view === "game") return <>{tabs}<TrendPanel sets={all} games={games} heading="全隊比賽趨勢" /></>;
  return (<>
    {tabs}
    <div style={flat}>
      {seeOnly && <h1 style={{ fontSize: 18, fontWeight: 800, margin: 0 }}>我練習的變化</h1>}
      <div style={note}>{seeOnly ? "只有你、管理員和教練看得到。" : "學妹只看得到自己的。"}</div>
      <div className="flex" style={{ gap: 6, marginTop: 12 }}>{TALLY_ITEMS.map(([k, l]) => <button key={k} aria-pressed={key === k} onClick={() => setKey(k)} style={{ ...choose(key === k), flex: 1, minHeight: 46, fontSize: 16 }}>{l}</button>)}</div>
      {!rows.length && (
        <div style={{ marginTop: 18 }}>
          <b style={{ fontSize: 17 }}>還沒有{label}的紀錄</b>
          <div style={note}>{seeOnly ? "練習時測完，管理員記好就會出現在這裡。" : "練完在「練習」點「記顆數」，這裡就看得到。"}</div>
          {onRecord && <button onClick={onRecord} style={{ ...act, marginTop: 12 }}>去記顆數</button>}
        </div>
      )}
      <div style={{ marginTop: 8 }}>
        {rows.map(({ e, dots, now, before, enough }) => {
          const last = dots[dots.length - 1];
          const match = calc(e.id, sets);
          return (
            <div key={e.id} style={{ borderBottom: `1px solid ${C.edge}`, padding: "10px 0" }}>
              <button aria-expanded={open === e.id} aria-label={`${e.name}的${label}`} onClick={() => setOpen(open === e.id ? null : e.id)} className="flex items-center" style={{ ...btn, width: "100%", minHeight: 48, border: "none", background: "none", padding: 0, gap: 8, textAlign: "left" }}>
                <span style={{ flex: 1 }}><b style={{ display: "block", fontSize: 17 }}>{e.name}</b><span style={note}>{enough ? `之前 ${before.pct}%，最近 ${now.pct}%` : `記了 ${dots.length} 次`}</span></span>
                <Spark dots={dots} label={`${e.name}的${label}`} />
                <b style={{ minWidth: 62, textAlign: "right", fontSize: 18 }}>{last.ok}／{last.n}</b>
              </button>
              {open === e.id && (
                <div style={{ ...note, marginTop: 6 }}>
                  {[...dots].reverse().map((d) => <div key={d.date}>{dayText(d.date)} {good} {d.ok}／{d.n}</div>)}
                  <div>{match.total ? `比賽的${name} ${match.pct}%（${match.total} 球）` : `比賽還沒有記到${label}。`}</div>
                </div>
              )}
            </div>
          );
        })}
      </div>
      {rows.length > 0 && <div style={{ ...note, marginTop: 12 }}>右邊的數字是最後一次{good}幾顆。一次的顆數少，會高高低低，記滿 {LATELY * 2} 次才拿最近 {LATELY} 次跟之前比。</div>}
    </div>
  </>);
}
