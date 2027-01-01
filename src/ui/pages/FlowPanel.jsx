import { useState } from "react";
import { C, ZONE_NAME } from "../../foundation/constants.js";
import { beginFlow, stepFlow, zoneAt } from "../../domain/match/flow.js";
import { btn, card, title, hint, pick } from "../theme.js";

const VIEWS = [["d3", "左邊打"], ["d2", "中間打"], ["d1", "右邊打"]];

export function FlowPanel({ court, nameOf, mySlot, draw }) {
  const [hist, setHist] = useState([beginFlow(true)]);
  const [def, setDef] = useState(null);
  const now = hist[hist.length - 1];
  const last = now.rallies[0];
  const begin = (weServe) => { setHist([beginFlow(weServe)]); setDef(null); };
  const step = (won) => { setHist([...hist, stepFlow(now, won)]); setDef(null); };
  const server = nameOf(court[now.rot % 6]);
  const said = !last ? (now.serving ? `我們先發球，${server}先發。` : `對方先發球，我們先接發，開局先退一格。拿到發球權轉一格，${nameOf(court[0])}第一個發球。`)
    : last.won ? (last.serving ? `我們得分，${server}繼續發球，不用轉。` : `我們得分，轉一格，換${server}發球。`)
      : last.serving ? "對方得分，換對方發球，我們接發，先不用轉。" : "對方得分，我們繼續接發，不用轉。";
  const zone = mySlot >= 0 ? zoneAt(mySlot, now.rot) : null;
  return (
    <div style={card}>
      <div style={title}>一球一球走一遍</div>
      <div className="flex gap-2" style={{ marginTop: 10 }}>
        {[[true, "先發球"], [false, "先接發"]].map(([s, l]) => <button key={l} aria-pressed={hist[0].serving === s} onClick={() => begin(s)} style={{ ...pick(hist[0].serving === s), flex: 1, minHeight: 46, fontSize: 16, fontWeight: 700 }}>{l}</button>)}
      </div>
      <div role="status" style={{ fontSize: 17, fontWeight: 800, marginTop: 12 }}>{said}</div>
      <div style={hint}>第 {now.rot + 1} 輪{zone ? `・你在 ${zone} 號位（${ZONE_NAME[zone].split("・")[0]}）${zone === 1 && now.serving ? "，換你發球" : ""}` : ""}</div>
      <div style={{ maxWidth: 340, margin: "10px auto" }}>{draw(def || (now.serving ? "serve" : "recv"), now.rot, now.serving)}</div>
      <div style={hint}>看站位</div>
      <div className="flex gap-1 flex-wrap" style={{ marginTop: 4 }}>
        <button aria-pressed={!def} onClick={() => setDef(null)} style={pick(!def)}>{now.serving ? "發球時" : "接發時"}</button>
        {VIEWS.map(([k, l]) => <button key={k} aria-pressed={def === k} onClick={() => setDef(k)} style={pick(def === k)}>防守：對方{l}</button>)}
      </div>
      <div style={{ ...hint, marginTop: 12 }}>這一球誰得分？按了就看下一球。</div>
      <div className="flex gap-2" style={{ marginTop: 4 }}>
        <button onClick={() => step(true)} style={{ ...btn, flex: 1, minHeight: 52, fontSize: 16, fontWeight: 800, color: "#fff", background: C.green }}>我們得分</button>
        <button onClick={() => step(false)} style={{ ...btn, flex: 1, minHeight: 52, fontSize: 16, fontWeight: 800, color: "#fff", background: C.red }}>對方得分</button>
      </div>
      <button disabled={hist.length < 2} onClick={() => { setHist(hist.slice(0, -1)); setDef(null); }} style={{ ...btn, width: "100%", minHeight: 44, marginTop: 8, opacity: hist.length < 2 ? 0.4 : 1 }}>← 上一球</button>
    </div>
  );
}
