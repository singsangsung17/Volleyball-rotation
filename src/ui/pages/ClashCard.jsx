import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { clashFixes } from "../../domain/match/pairs.js";
import { btn, card, hint, pick } from "../theme.js";

export function ClashCard({ clash, byOf, may, mine, onFix }) {
  const { sets, at, serve } = clash;
  const able = sets.filter((x) => may(x) && x.input === "quick");
  const [side, setSide] = useState(null);
  const [sure, setSure] = useState(false);
  const x = able.find((y) => y.squad === side) || able.find(mine) || able[0];
  const teamText = (y) => `第 ${y.squad} 隊`;
  const who = (y) => (mine(y) ? "你" : byOf(y) || "");
  const said = (y) => `${who(y) || teamText(y)}${y.rallies[at] ? `記第 ${y.rallies[at].won ? y.squad : y.vs} 隊得分` : "沒有這一球"}`;
  return (
    <div role="alert" style={card}>
      <div style={{ fontSize: 20, fontWeight: 800 }}>兩邊的比分不一樣</div>
      {sets.map((y) => <div key={y.squad} className="flex" style={{ borderBottom: `1px solid ${C.edge}`, padding: "10px 0", fontSize: 16 }}><b style={{ flex: 1 }}>{who(y) ? `${who(y)}記的` : ""}{teamText(y)}</b>{y.us}：{y.them}</div>)}
      <div style={{ background: C.paper, borderRadius: 10, padding: 12, marginTop: 12 }}>
        <b style={{ fontSize: 16 }}>{serve ? "兩邊記的先發球不一樣" : `從第 ${at + 1} 球開始不同`}</b>
        <div style={hint}>{serve ? `兩邊都記成${sets[0].rallies[0].serving ? "自己那一隊先發球" : "對方先發球"}。` : `${said(sets[0])}，${said(sets[1])}。`}</div>
      </div>
      {sure ? <div style={{ ...hint, marginTop: 10 }}>先留著兩份，各算各隊的。</div> : x ? (
        <>
          {able.length > 1 && <div role="group" aria-label="改哪一隊的" className="flex gap-2" style={{ marginTop: 12 }}>{able.map((y) => <button key={y.squad} aria-pressed={x === y} onClick={() => setSide(y.squad)} style={{ ...pick(x === y), flex: 1, minHeight: 44, fontSize: 15 }}>改{teamText(y)}的</button>)}</div>}
          {clashFixes(x, sets.find((y) => y !== x), clash).map((f) => <button key={f.key} onClick={() => onFix(x, sets.find((y) => y !== x), f.key)} style={{ ...btn, width: "100%", minHeight: 48, fontSize: 16, marginTop: 8 }}>{mine(x) ? f.label : f.label.replace(/^我/, "")}</button>)}
          <button onClick={() => setSure(true)} style={{ ...btn, width: "100%", minHeight: 48, fontSize: 16, marginTop: 8 }}>{mine(x) ? "我記的沒錯" : "先不改"}</button>
        </>
      ) : <div style={{ ...hint, marginTop: 10 }}>請記的人或管理員打開這裡改。</div>}
    </div>
  );
}
