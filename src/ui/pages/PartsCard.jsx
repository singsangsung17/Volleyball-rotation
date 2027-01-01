import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { PARTS, bestPart, mainOf, matchedBalls, repairsOf, tallyOf, noteLabel } from "../../domain/match/parts.js";
import { btn, card, title, hint } from "../theme.js";

export function PartsCard({ parts, counted, roster, seeOnly, may, signOf, canReopen, onReopen, onRemove, onRepair }) {
  const [armed, setArmed] = useState(null);
  const nameOf = (id) => (id === "__libero" ? "自由球員" : (roster.find((e) => e.id === id) || {}).name || "不確定");
  if (!parts.length) return null;
  return (
    <div role="group" aria-label="分開記的項目" style={card}>
      <div style={title}>分開記的項目</div>
      <div style={hint}>照第幾球跟比分合在一起。合得起來的，下面的結果和每個人的數據會一起算。</div>
      {parts.map((x) => {
        const main = mainOf(x, counted);
        const n = matchedBalls(main, x);
        const mine = may(x);
        const rows = tallyOf(x).filter((r) => !seeOnly || mine || r.id === seeOnly);
        const used = bestPart(parts, x, x.part) === x;
        const state = !main ? "比分的那一份還沒存好，存好就會自動合起來。"
          : main.input !== "quick" ? "這一局的比分是用畫的記的，細項看畫記分析，這一份不合進去。"
            : !used ? "同一項有兩份，用球數多的那一份，這一份不算。"
              : n === x.balls.length ? `${n} 球都對上了${main.rallies.length > n ? `，比分有 ${main.rallies.length} 球，後面沒有記` : ""}。`
                : n ? `前 ${n} 球對上了。從第 ${n + 1} 球開始，得分的人跟比分那一份不一樣，後面的先不算。` : "跟比分那一份對不起來，先不算。看一下是不是同一局、先發球的是不是同一邊。";
        const good = main && main.input === "quick" && used && n === x.balls.length;
        return (
          <div key={x._i} style={{ borderTop: `1px solid ${C.edge}`, marginTop: 10, paddingTop: 10 }}>
            <div className="flex items-center gap-2 flex-wrap">
              <b style={{ flex: 1, minWidth: 120 }}>{x.squad ? `第 ${x.squad} 隊・` : ""}第 {x.setNo} 局・{PARTS[x.part].label}<span style={{ ...hint, display: "block", fontWeight: 400 }}>{x.balls.length} 球{signOf(x) ? `・${signOf(x)} 記的` : ""}</span></b>
              {mine && canReopen(x) && <button onClick={() => onReopen(x._i)} aria-label={`打開第 ${x.setNo} 局的${PARTS[x.part].label}來改`} style={btn}>打開來改</button>}
              {mine && <button onClick={() => { if (armed === x._i) { setArmed(null); onRemove(x._i); } else setArmed(x._i); }} aria-label={`刪除第 ${x.setNo} 局的${PARTS[x.part].label}`} style={{ ...btn, color: armed === x._i ? "#fff" : C.red, background: armed === x._i ? C.red : C.panel }}>{armed === x._i ? "確定刪除" : "刪除"}</button>}
            </div>
            <div style={{ fontSize: 13.5, fontWeight: 700, marginTop: 4, color: good ? C.green : C.ink }}>{state}</div>
            {mine && main && main.input === "quick" && used && n < x.balls.length && repairsOf(main, x).map((f) => (
              <button key={f.key} onClick={() => onRepair(x._i, f.balls)} style={{ ...btn, display: "block", width: "100%", textAlign: "left", minHeight: 44, marginTop: 6 }}>{f.label}<span style={hint}>（會對到第 {f.upTo} 球）</span></button>
            ))}
            {rows.map((r) => (
              <div key={`${r.serve}${r.id}`} className="flex gap-2" style={{ fontSize: 14, marginTop: 6 }}>
                <b style={{ minWidth: 64 }}>{nameOf(r.id)}{r.serve ? " 發球" : ""}</b>
                <span>{Object.entries(r.kinds).map(([k, c]) => `${noteLabel(x.part, { kind: k, serve: r.serve })} ${c}`).join("・")}</span>
              </div>
            ))}
            {rows.length === 0 && seeOnly && <div style={{ ...hint, marginTop: 4 }}>這一局沒有記到你。</div>}
          </div>
        );
      })}
    </div>
  );
}
