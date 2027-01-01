import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { LATELY, TALLY_ITEMS, tallyTrend } from "../../domain/practice/tally.js";
import { receiveOf, serveOf } from "../../domain/match/skill.js";
import { dayText } from "../../domain/practice/practice.js";
import { Spark } from "../components/Spark.jsx";
import { choose, flat, link, note } from "../theme.js";

const inGame = { serve: ["發球成功率", (id, sets) => serveOf(id, sets).ok], receive: ["接發到位率", (id, sets) => receiveOf(id, sets).good] };
const CLEAR = 10;

export function MyProgress({ player, sets }) {
  const [key, setKey] = useState(() => (TALLY_ITEMS.find(([k]) => tallyTrend(player, k).dots.length) || TALLY_ITEMS[0])[0]);
  const [all, setAll] = useState(false);
  const [, label, good] = TALLY_ITEMS.find(([k]) => k === key);
  const { dots, now, before, enough } = tallyTrend(player, key);
  const late = [...dots].reverse();
  const best = late.reduce((a, d) => (!a || d.ok / d.n > a.ok / a.n ? d : a), null);
  const [name, calc] = inGame[key];
  const match = calc(player.id, sets);
  const line = (d, tag) => (
    <div key={d.date + tag} className="flex items-baseline" style={{ gap: 10, borderBottom: `1px solid ${C.edge}`, padding: "9px 0", fontSize: 16 }}>
      <span style={{ flex: 1 }}>{tag && <b style={{ marginRight: 8 }}>{tag}</b>}{dayText(d.date)}</span><span>{good} <b>{d.ok}／{d.n}</b></span>
    </div>
  );
  return (
    <div style={flat}>
      <h1 style={{ fontSize: 18, fontWeight: 800, margin: 0 }}>我練習的變化</h1>
      <div style={note}>只有你、管理員和教練看得到。</div>
      <div className="flex" style={{ gap: 6, marginTop: 12 }}>{TALLY_ITEMS.map(([k, l]) => <button key={k} aria-pressed={key === k} onClick={() => { setKey(k); setAll(false); }} style={{ ...choose(key === k), flex: 1, minHeight: 46, fontSize: 16 }}>{l}</button>)}</div>
      {!dots.length ? (
        <div style={{ marginTop: 18 }}><b style={{ fontSize: 17 }}>還沒有{label}的紀錄</b><div style={note}>練習時測完，管理員記好就會出現在這裡。</div></div>
      ) : (
        <>
          <div className="flex items-center" style={{ gap: 8, marginTop: 14 }}>
            <div style={{ flex: 1 }}>
              <b style={{ fontSize: 18 }}>{enough ? `${now.pct - before.pct >= CLEAR ? "進步了，" : ""}最近 ${LATELY} 次 ${now.pct}%` : `記了 ${dots.length} 次`}</b>
              <div style={note}>{enough ? `之前 ${before.pct}%` : `記滿 ${LATELY * 2} 次，就看得到跟之前比。`}</div>
            </div>
            <Spark dots={dots} label={`我的${label}`} />
          </div>
          <div style={{ marginTop: 8 }}>
            {(all ? late : late.slice(0, LATELY)).map((d) => line(d, ""))}
            {dots.length > LATELY && !all && line(best, "最好的一次")}
          </div>
          {dots.length > LATELY && <button onClick={() => setAll(!all)} style={{ ...link, minHeight: 44 }}>{all ? "收起來" : `看全部 ${dots.length} 次`}</button>}
        </>
      )}
      <div style={{ ...note, marginTop: 8 }}>{match.total ? `比賽的${name} ${match.pct}%（${match.total} 球）` : `比賽還沒有記到${label}。`}</div>
    </div>
  );
}
