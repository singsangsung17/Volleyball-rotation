import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { LOST_LABEL, WORTH_BALLS, WORTH_LABEL, drillFirst, lostOf, recentOf, worthOf } from "../../domain/match/worth.js";
import { dayText } from "../../domain/practice/practice.js";
import { firstUp } from "../../domain/practice/first.js";
import { TrendPanel } from "./TrendPanel.jsx";
import { ACCENT, btn, choose, flat, link, note } from "../theme.js";

const ASKS = [["lost", "丟在哪裡"], ["worth", "先練什麼"], ["first", "誰先上"]];
const DRILL = { receive: "接發", serve: "發球" };
const SURE_BALLS = 30;
const head = { fontSize: 19, fontWeight: 800, lineHeight: 1.4 };
const row = { borderTop: `1px solid ${C.edge}`, padding: "12px 0", fontSize: 16 };

function Bars({ rows }) {
  const most = Math.max(...rows.map((r) => r.size), 0.01);
  return rows.map((r) => (
    <div key={r.label} style={row}>
      <div className="flex"><b style={{ flex: 1 }}>{r.label}</b><b>{r.text}</b></div>
      <div style={{ height: 8, marginTop: 6, width: `${(r.size / most) * 100}%`, background: r.quiet ? "#AEB9C6" : ACCENT, borderRadius: "0 4px 4px 0" }} />
    </div>
  ));
}

function Lost({ recent, all, games }) {
  const [more, setMore] = useState(false);
  const lost = lostOf(recent.sets);
  return (<>
    <div style={flat}>
      <div style={head}>每局丟 {Math.round(lost.all)} 分，{Math.round(lost.trained)} 分可以靠練習減少</div>
      <div style={{ ...note, marginBottom: 10 }}>最近 {recent.times} 次，共 {recent.sets.length} 局，每局平均。練習時記的比賽也算。</div>
      <Bars rows={lost.rows.map((r) => ({ label: LOST_LABEL[r.key], size: r.per, text: `${r.per.toFixed(1)} 分`, quiet: ["hard", "unsure"].includes(r.key) }))} />
      <button aria-expanded={more} onClick={() => setMore(!more)} style={{ ...link, width: "100%", minHeight: 44, borderTop: `1px solid ${C.edge}`, borderRadius: 0 }}>{more ? "收起來" : "看最近的變化和每一輪"}</button>
    </div>
    {more && <div style={{ marginTop: 12 }}><TrendPanel sets={all} games={games} heading="全隊比賽趨勢" /></div>}
  </>);
}

function Worth({ recent, odds, next, onDrill, onSee }) {
  const { enough, balls, rows, top } = worthOf(recent.sets, odds);
  if (!enough) return <div style={flat}><div style={head}>還不夠算</div><div style={note}>最近的比賽記了 {balls} 球，記滿 {WORTH_BALLS} 球就會比哪一項最划算。</div></div>;
  const drill = DRILL[drillFirst({ rows })];
  const done = drill && next && next.drills.includes(drill);
  return (
    <div style={flat}>
      <div style={head}>{top.length ? `先練${top.map((k) => WORTH_LABEL[k]).join("和")}` : "最近沒有送分"}</div>
      <div style={{ ...note, marginBottom: 10 }}>假設每一項的失誤都少四分之一，每局會多幾分。{top.length > 1 && "前面幾項差不多，先練哪個都可以。"}</div>
      <Bars rows={rows.map((r) => ({ label: WORTH_LABEL[r.key], size: r.gain, text: `約 ${r.gain.toFixed(1)} 分` }))} />
      {drill && onDrill && next && (
        <div style={{ borderTop: `1px solid ${C.edge}`, paddingTop: 12 }}>
          {done
            ? <div className="flex items-center"><span style={{ flex: 1, fontSize: 16 }}>{dayText(next.date)}的練習有{drill}了</span><button onClick={onSee} style={{ ...btn, minHeight: 44, fontSize: 15, color: ACCENT, fontWeight: 700 }}>去看</button></div>
            : <button onClick={() => onDrill(next.date, drill)} style={{ ...btn, width: "100%", minHeight: 48, fontSize: 16, color: ACCENT, fontWeight: 700 }}>把{drill}放進 {dayText(next.date)}的練習</button>}
        </div>
      )}
      {drill && onDrill && !next && <div style={{ ...note, borderTop: `1px solid ${C.edge}`, paddingTop: 12 }}>排好練習日，就可以把{drill}放進下次練習。</div>}
    </div>
  );
}

function First({ roster, mode, values }) {
  const [open, setOpen] = useState(null);
  const rows = firstUp(roster, mode, values);
  return (
    <div style={flat}>
      <div style={head}>照比賽的表現排</div>
      <div style={{ ...note, marginBottom: 10 }}>只有管理層看得到。寫「差不多」的人，誰先上都可以。</div>
      {rows.map(({ pos, people, first, near, fresh }) => (
        <div key={pos} style={{ borderTop: `1px solid ${C.edge}` }}>
          <button aria-expanded={open === pos} aria-label={`${pos}的排序`} onClick={() => setOpen(open === pos ? null : pos)} className="flex items-center" style={{ ...btn, width: "100%", minHeight: 50, border: "none", borderRadius: 0, background: "none", padding: "8px 0", gap: 10, textAlign: "left", fontSize: 16 }}>
            <span style={{ ...note, width: 36 }}>{pos}</span>
            <b style={{ flex: 1 }}>{first.map((x) => x.name).join("、") || "還沒有資料"}</b>
            <span style={{ ...note, textAlign: "right" }}>{near.length > 0 && `${near.slice(0, 2).map((x) => x.name).join("、")}${near.length > 2 ? "等" : ""}差不多`}</span>
          </button>
          {open === pos && (
            <div style={{ ...note, padding: "0 0 10px 46px" }}>
              {people.map((x, i) => <div key={x.id}>{i + 1}. {x.name}，在場 {x.balls} 球{x.balls < SURE_BALLS ? "，還不準" : ""}{x.sure === 1 ? "，第二志願或還在練" : ""}</div>)}
              {fresh.length > 0 && <div>還沒有比賽資料：{fresh.join("、")}</div>}
            </div>
          )}
        </div>
      ))}
      {!rows.length && <div style={{ ...row, ...note }}>到「球員」勾每個人會打的位置，這裡就會排出來。</div>}
    </div>
  );
}

export function GameAnalysis({ roster, all, games, mode, values, next, onDrill, onSee }) {
  const [ask, setAsk] = useState("lost");
  const recent = recentOf(all, games);
  if (!recent.sets.length) return <div style={flat}><b style={{ fontSize: 17 }}>還沒有比賽的紀錄</b><div style={note}>在「比賽」記過一局，這裡就看得到分數丟在哪裡、先練什麼、誰先上。</div></div>;
  return (<>
    <div role="group" aria-label="想知道什麼" className="flex" style={{ gap: 6, marginBottom: 12 }}>
      {ASKS.map(([k, l]) => <button key={k} aria-pressed={ask === k} onClick={() => setAsk(k)} style={{ ...choose(ask === k), flex: 1, minHeight: 46, padding: "8px 4px", fontSize: 16 }}>{l}</button>)}
    </div>
    {ask === "lost" && <Lost recent={recent} all={all} games={games} />}
    {ask === "worth" && <Worth recent={recent} odds={values.odds} next={next} onDrill={onDrill} onSee={onSee} />}
    {ask === "first" && <First roster={roster} mode={mode} values={values} />}
  </>);
}
