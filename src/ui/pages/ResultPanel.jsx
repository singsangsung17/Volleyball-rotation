import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { QUICK, TEAM, groupOf, whoOf, summaryOf, conclusionOf } from "../../domain/match/quick.js";
import { countedSets } from "../../domain/match/game.js";
import { clock } from "../../domain/match/match.js";
import { btn, card, title, hint, pick } from "../theme.js";

const TILES = [
  ["usKill", C.green], ["oppMiss", C.green], ["usGift", C.red], ["themKill", C.red],
];

export function ResultPanel({ sets, onWho, onStar, tagOf = () => "" }) {
  const counted = countedSets(sets);
  const [only, setOnly] = useState(null);
  const [open, setOpen] = useState(null);
  const use = only === null ? counted : sets.filter((x) => x._i === only);
  const rows = (use.length ? use : counted).flatMap((x) => {
    let us = 0, them = 0;
    return x.rallies.map((ra, j) => {
      if (ra.won) us += 1; else them += 1;
      return { ...ra, _set: x, _ri: j, _us: us, _them: them };
    });
  });
  if (!rows.length) return null;
  const s = summaryOf(rows);
  const names = Object.assign({}, ...sets.map((x) => x.names || {}));
  const nameOf = (id) => (id === "__none" || !id ? "不確定" : id === TEAM ? "全隊" : id === "__libero" ? "自由球員" : names[id] || "已離隊");
  const stars = rows.flatMap((ra, i) => (ra.star ? [i] : []));
  const unsure = s.groups.usUnsure.length + s.groups.themUnsure.length;
  const most = Math.max(1, ...TILES.map(([k]) => s.groups[k].length));
  const people = Object.entries(s.players).sort(([a, x], [b, y]) =>
    (a === "__none") - (b === "__none") || (a === TEAM) - (b === TEAM) || (y.usKill.length - y.usGift.length) - (x.usKill.length - x.usGift.length));
  const toggle = (key, list) => setOpen(open && open.key === key ? null : { key, list });
  const cell = (id, k, list) => (
    <td style={{ textAlign: "right", padding: 0 }}>
      <button disabled={!list.length} onClick={() => toggle(`${id}/${k}`, list)} aria-label={`${nameOf(id)}：${QUICK[k].label} ${list.length} 球`}
        style={{ ...btn, border: "none", background: open && open.key === `${id}/${k}` ? C.paper : "none", fontSize: 15, fontWeight: 700, minWidth: 48 }}>
        {list.length}
      </button>
    </td>
  );
  return (
    <div style={card}>
      <div className="flex items-center gap-1 flex-wrap" style={{ marginBottom: 10 }}>
        <div style={{ ...title, marginRight: 8 }}>分數丟在哪</div>
        {sets.length > 1 && (
          <>
            <button onClick={() => { setOnly(null); setOpen(null); }} style={pick(only === null)}>整場</button>
            {sets.map((x) => (
              <button key={x._i} onClick={() => { setOnly(x._i); setOpen(null); }} style={pick(only === x._i)}>第 {x.setNo} 局{tagOf(x)}</button>
            ))}
          </>
        )}
      </div>
      <div style={{ fontSize: 16, fontWeight: 800, lineHeight: 1.6 }}>{conclusionOf(s)}</div>
      <div style={{ ...hint, marginBottom: 12 }}>用 {s.total} 球算的，得 {s.us} 分、失 {s.them} 分。點數字看是哪幾球。</div>

      <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(auto-fit, minmax(135px, 1fr))" }}>
        {TILES.map(([k, col]) => (
          <button key={k} onClick={() => toggle(k, s.groups[k])} aria-label={`${QUICK[k].label} ${s.groups[k].length} 分`}
            style={{ ...btn, textAlign: "left", borderColor: open && open.key === k ? C.ink : C.edge }}>
            <span style={{ display: "block", fontSize: 13, fontWeight: 700 }}>{QUICK[k].label}</span>
            <span style={{ display: "block", fontSize: 30, fontWeight: 800, color: col }}>{s.groups[k].length}</span>
            <span style={{ display: "block", height: 6, borderRadius: 3, background: C.paper }}>
              <span style={{ display: "block", height: 6, borderRadius: 3, background: col, width: `${(s.groups[k].length / most) * 100}%` }} />
            </span>
          </button>
        ))}
      </div>
      {unsure > 0 && (
        <button onClick={() => toggle("unsure", [...s.groups.usUnsure, ...s.groups.themUnsure].sort((a, b) => a - b))} style={{ ...btn, marginTop: 8 }}>
          不知道怎麼來的：{unsure} 分
        </button>
      )}

      {stars.length > 0 && (
        <button onClick={() => toggle("star", stars)} aria-pressed={!!open && open.key === "star"} style={{ ...btn, marginTop: 8, marginLeft: unsure > 0 ? 6 : 0, fontWeight: 700 }}>
          <span style={{ color: "#D9A621" }}>★</span> 標記的球：{stars.length} 球
        </button>
      )}

      {open && open.list.length > 0 && (
        <div style={{ marginTop: 12, padding: 12, borderRadius: 10, background: C.paper }}>
          <div style={{ fontWeight: 800, marginBottom: 4 }}>這 {open.list.length} 球</div>
          {open.list.map((i) => {
            const ra = rows[i];
            const g = groupOf(ra);
            const canFix = ra._set.input !== "draw" && QUICK[g].ask;
            return (
              <div key={`${ra._set._i}-${ra._ri}`} className="flex items-center gap-2 flex-wrap" style={{ fontSize: 13, padding: "5px 0", borderTop: `1px solid ${C.edge}` }}>
                <button onClick={() => onStar(ra._set._i, ra._ri)} aria-pressed={!!ra.star} aria-label={`標記第 ${ra._set.setNo} 局第 ${ra._ri + 1} 球`}
                  style={{ ...btn, border: "none", background: "none", padding: "2px 6px", fontSize: 20, lineHeight: 1, color: ra.star ? "#D9A621" : C.muted }}>{ra.star ? "★" : "☆"}</button>
                <span>第 {ra._set.setNo} 局第 {ra._ri + 1} 球</span>
                <b>{ra._us}：{ra._them}</b>
                <span>第 {ra.rot + 1} 輪</span>
                {Number.isFinite(ra.sec) && <span>影片 {clock(ra.sec * 1000)}</span>}
                <span style={{ color: ra.won ? C.green : C.red, fontWeight: 700 }}>{QUICK[g].label}</span>
                {canFix ? (
                  <select value={ra.who || ""} aria-label={`第 ${ra._set.setNo} 局第 ${ra._ri + 1} 球是誰`}
                    onChange={(ev) => onWho(ra._set._i, ra._ri, ev.target.value || null)} style={{ ...btn, padding: "4px 8px" }}>
                    <option value="">不確定</option>
                    {g === "usGift" && <option value={TEAM}>全隊</option>}
                    {Object.entries(ra._set.names || {}).map(([id, n]) => <option key={id} value={id}>{n}</option>)}
                  </select>
                ) : QUICK[g].ask && <span>{nameOf(whoOf(ra))}</span>}
              </div>
            );
          })}
        </div>
      )}

      <div style={{ ...title, fontSize: 15, marginTop: 18 }}>每個人</div>
      {people.length === 0 ? <div style={hint}>還沒有點過名字。</div> : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
            <thead>
              <tr style={{ color: C.muted, fontSize: 12 }}>
                <th style={{ textAlign: "left", padding: "6px 0" }}>名字</th>
                <th style={{ textAlign: "right" }}>打下</th><th style={{ textAlign: "right" }}>能改</th>
                <th style={{ textAlign: "right" }}>打下減能改</th><th style={{ textAlign: "right" }}>難球</th>
              </tr>
            </thead>
            <tbody>
              {people.map(([id, p]) => (
                <tr key={id} style={{ borderTop: `1px solid ${C.edge}` }}>
                  <td style={{ fontWeight: 800 }}>{nameOf(id)}</td>
                  {cell(id, "usKill", p.usKill)}{cell(id, "usGift", p.usGift)}
                  <td style={{ textAlign: "right", fontWeight: 800 }}>{p.usKill.length - p.usGift.length}</td>
                  {cell(id, "themKill", p.themKill)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
      <div style={{ ...hint, marginTop: 4 }}>「難球」是對方打下來、球落在這個人那裡，不算這個人失誤。</div>

      <div style={{ ...title, fontSize: 15, marginTop: 18, marginBottom: 6 }}>每一輪</div>
      <div style={{ display: "grid", gap: 6, gridTemplateColumns: "repeat(auto-fit, minmax(92px, 1fr))" }}>
        {s.rots.map((r, i) => (
          <div key={i} style={{ background: C.paper, borderRadius: 10, padding: "8px 10px" }}>
            <div style={{ fontSize: 12, color: C.muted }}>第 {i + 1} 輪</div>
            <div style={{ fontWeight: 800 }}>得 {r.won}・失 {r.lost}</div>
            <div style={{ fontSize: 12, fontWeight: 700, color: r.won > r.lost ? C.green : r.won < r.lost ? C.red : C.muted }}>
              {r.won === r.lost ? "平手" : r.won > r.lost ? `淨贏 ${r.won - r.lost}` : `淨輸 ${r.lost - r.won}`}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
