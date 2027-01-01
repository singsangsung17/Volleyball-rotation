import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { QUICK, TEAM, groupOf, whoOf, summaryOf, conclusionOf } from "../../domain/match/quick.js";
import { sameRounds } from "../../domain/match/court.js";
import { countedSets } from "../../domain/match/game.js";
import { clock } from "../../domain/match/match.js";
import { videoIdOf, canAlign, isAligned, replayFrom } from "../../domain/match/video.js";
import { ACCENT, btn, card, title, hint, pick, field } from "../theme.js";
import { Fold } from "../components/Fold.jsx";
import { ClipPlayer } from "../components/ClipPlayer.jsx";

const TILES = ["usKill", "oppMiss", "usGift", "themKill"];

export function ResultPanel({ sets, seeOnly = null, onWho, onStar, tagOf = () => "", videoOf = () => "", onAlign, mayAlign = () => true, children = null, after = null }) {
  const counted = countedSets(sets);
  const [only, setOnly] = useState(null);
  const [open, setOpen] = useState(null);
  const [watch, setWatch] = useState(null);
  const [lining, setLining] = useState(null);
  const [lined, setLined] = useState(null);
  const use = only === null ? counted : sets.filter((x) => x._i === only);
  const shown = use.length ? use : counted;
  const rounds = sameRounds(shown);
  const rows = shown.flatMap((x, k) => {
    let us = 0, them = 0;
    return rounds[k].map((ra, j) => {
      if (ra.won) us += 1; else them += 1;
      return { ...ra, _set: x, _ri: j, _us: us, _them: them };
    });
  });
  if (!rows.length) return children || after ? <div style={card}>{children}{after}</div> : null;
  const s = summaryOf(rows);
  const names = Object.assign({}, ...sets.map((x) => x.names || {}));
  const nameOf = (id) => (id === "__none" || !id ? "不確定" : id === TEAM ? "全隊" : id === "__libero" ? "自由球員" : names[id] || "已離隊");
  const stars = rows.flatMap((ra, i) => (ra.star ? [i] : []));
  const unsure = s.groups.usUnsure.length + s.groups.themUnsure.length;
  const people = Object.entries(s.players).filter(([id]) => !seeOnly || id === seeOnly).sort(([a, x], [b, y]) =>
    (a === "__none") - (b === "__none") || (a === TEAM) - (b === TEAM) || (y.usKill.length - y.usGift.length) - (x.usKill.length - x.usGift.length));
  const toggle = (key, list) => setOpen(open && open.key === key ? null : { key, list });
  const films = (onAlign ? (use.length ? use : counted) : [])
    .map((x) => ({ x, clip: videoIdOf(videoOf(x)) }))
    .filter(({ x, clip }) => clip && canAlign(x) && mayAlign(x))
    .map((f) => ({ ...f, done: isAligned(f.x, f.clip) }));
  const scoreAt = (x, i) => { const us = x.rallies.slice(0, i + 1).filter((ra) => ra.won).length; return `${us}：${i + 1 - us}`; };
  const line = lining && films.find(({ x }) => x._i === lining.i);
  const cell = (id, k, list) => (
    <td style={{ textAlign: "right", padding: 0 }}>
      <button disabled={!list.length} onClick={() => toggle(`${id}/${k}`, list)} aria-label={`${nameOf(id)}：${QUICK[k].label} ${list.length} 球`}
        style={{ ...btn, border: "none", background: open && open.key === `${id}/${k}` ? C.paper : "none", fontSize: 15, fontWeight: 700, minWidth: 48 }}>
        {list.length}
      </button>
    </td>
  );
  const inTable = !!open && open.key.includes("/");
  const top = s.rots.map((r, i) => ({ n: i + 1, d: r.won - r.lost })).sort((a, b) => b.d - a.d)[0];
  const bestText = top && top.d > 0 ? `第 ${top.n} 輪最好，淨贏 ${top.d}` : "";
  const ballList = open && open.list.length > 0 && (
        <div style={{ marginTop: 12, padding: 12, borderRadius: 10, background: C.paper }}>
          <div style={{ fontWeight: 800, marginBottom: 4 }}>這 {open.list.length} 球</div>
          {open.list.map((i) => {
            const ra = rows[i];
            const g = groupOf(ra);
            const canFix = ra._set.input !== "draw" && QUICK[g].ask && (!seeOnly || mayAlign(ra._set));
            return (
              <div key={`${ra._set._i}-${ra._ri}`} className="flex items-center gap-2 flex-wrap" style={{ fontSize: 14, padding: "5px 0", borderTop: `1px solid ${C.edge}` }}>
                <button onClick={() => onStar(ra._set._i, ra._ri)} aria-pressed={!!ra.star} aria-label={`標記第 ${ra._set.setNo} 局第 ${ra._ri + 1} 球`}
                  style={{ ...btn, border: "none", background: "none", padding: "2px 6px", fontSize: 20, lineHeight: 1, color: ra.star ? "#D9A621" : C.muted }}>{ra.star ? "★" : "☆"}</button>
                <span>第 {ra._set.setNo} 局第 {ra._ri + 1} 球</span>
                <b>{ra._us}：{ra._them}</b>
                <span>第 {ra.rot + 1} 輪</span>
                {Number.isFinite(ra.sec) && <span>影片 {clock(ra.sec * 1000)}</span>}
                {ra.clip && Number.isFinite(ra.sec) && (
                  <button onClick={() => { setLining(null); setWatch((w) => ({ n: w ? w.n + 1 : 1, clip: ra.clip, from: replayFrom(ra._set.rallies, ra._ri), text: `第 ${ra._set.setNo} 局第 ${ra._ri + 1} 球，${ra._us}：${ra._them}` })); }}
                    aria-label={`看第 ${ra._set.setNo} 局第 ${ra._ri + 1} 球的影片`} style={{ ...btn, padding: "4px 10px", fontWeight: 700 }}>▶ 看</button>
                )}
                <span style={{ color: ra.won ? C.green : C.red, fontWeight: 700 }}>{QUICK[g].label}</span>
                {canFix ? (
                  <select value={ra.who || ""} aria-label={`第 ${ra._set.setNo} 局第 ${ra._ri + 1} 球是誰`}
                    onChange={(ev) => onWho(ra._set._i, ra._ri, ev.target.value || null)} style={{ ...btn, padding: "4px 8px" }}>
                    <option value="">不確定</option>
                    {g === "usGift" && <option value={TEAM}>全隊</option>}
                    {Object.entries(ra._set.names || {}).map(([id, n]) => <option key={id} value={id}>{n}</option>)}
                  </select>
                ) : QUICK[g].ask && (!seeOnly || ra.won || whoOf(ra) === seeOnly) && <span>{nameOf(whoOf(ra))}</span>}
              </div>
            );
          })}
        </div>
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

      <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(2, minmax(0, 1fr))" }}>
        {TILES.map((k) => (
          <button key={k} onClick={() => toggle(k, s.groups[k])} aria-label={`${QUICK[k].label} ${s.groups[k].length} 分`}
            style={{ ...btn, textAlign: "left", borderColor: open && open.key === k ? ACCENT : C.edge }}>
            <span className="flex items-center" style={{ gap: 8 }}><span style={{ flex: 1, fontSize: 15 }}>{QUICK[k].label}</span><b style={{ fontSize: 24 }}>{s.groups[k].length}</b></span>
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

      {films.map(({ x, done }) => (
        <div key={x._i} className="flex items-center gap-2 flex-wrap" style={{ marginTop: 10, fontSize: 14 }}>
          <span style={{ flex: 1, minWidth: 160 }}>{done ? `第 ${x.setNo} 局的影片對好時間了。` : `第 ${x.setNo} 局有影片，對一次時間，就能直接跳到每一球。`}</span>
          <button onClick={() => { setWatch(null); setLined(null); setLining({ i: x._i, ri: x.rallies.findIndex((ra) => ra.at) }); }} aria-label={`第 ${x.setNo} 局${done ? "重新對時間" : "對時間"}`} style={{ ...btn, fontWeight: 700 }}>{done ? "重新對時間" : "對時間"}</button>
        </div>
      ))}
      {lined && <div role="status" style={{ marginTop: 10, padding: 10, borderRadius: 10, background: "#E3F1E6", fontSize: 14, fontWeight: 700 }}>{lined}</div>}
      {line && (
        <ClipPlayer key={`line-${line.x._i}`} clip={line.clip} from={0} markLabel="就是這裡" onClose={() => setLining(null)}
          onMark={(sec, length) => { onAlign(line.x._i, lining.ri, line.clip, sec, length); setLining(null); setLined("對好了。點 ★ 標記的球，再按「▶ 看」，影片就會跳到那一球。差太多的話，按「重新對時間」。"); }}>
          <div style={{ fontSize: 14, fontWeight: 700, lineHeight: 1.7 }}>
            把影片播到第 {line.x.setNo} 局第 {lining.ri + 1} 球打完、比分變成 {scoreAt(line.x, lining.ri)} 的時候，按「就是這裡」。
          </div>
          <label style={{ fontSize: 14 }}>這一球沒拍到，換一球來對
            <select value={lining.ri} onChange={(ev) => setLining({ ...lining, ri: Number(ev.target.value) })} style={{ ...field, marginTop: 4 }}>
              {line.x.rallies.map((ra, i) => ra.at && <option key={i} value={i}>第 {i + 1} 球，{scoreAt(line.x, i)}{ra.star ? " ★" : ""}</option>)}
            </select>
          </label>
        </ClipPlayer>
      )}
      {watch && (
        <ClipPlayer key={`watch-${watch.n}`} clip={watch.clip} from={watch.from} onClose={() => setWatch(null)}>
          <div style={{ fontSize: 14, fontWeight: 700 }}>{watch.text}</div>
        </ClipPlayer>
      )}

      {!inTable && ballList}
      {children}
      <div style={{ borderTop: children ? "none" : `1px solid ${C.edge}`, marginTop: children ? 0 : 16 }}>
      <Fold name="每個人" text={people.length ? `${people.length} 個人` : ""}>
      {people.length === 0 ? <div style={hint}>還沒有點過名字。</div> : (
        <div style={{ overflowX: "auto" }}>
          <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
            <thead>
              <tr style={{ color: C.muted, fontSize: 14 }}>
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
      {inTable && ballList}
      </Fold>
      <Fold name="每一輪" text={bestText}>
      <div style={{ display: "grid", gap: 6, gridTemplateColumns: "repeat(auto-fit, minmax(92px, 1fr))" }}>
        {s.rots.map((r, i) => (
          <div key={i} style={{ background: C.paper, borderRadius: 10, padding: "8px 10px" }}>
            <div style={{ fontSize: 14, color: C.muted }}>第 {i + 1} 輪</div>
            <div style={{ fontWeight: 800 }}>得 {r.won}・失 {r.lost}</div>
            <div style={{ fontSize: 14, fontWeight: 700, color: r.won > r.lost ? C.green : r.won < r.lost ? C.red : C.muted }}>
              {r.won === r.lost ? "平手" : r.won > r.lost ? `淨贏 ${r.won - r.lost}` : `淨輸 ${r.lost - r.won}`}
            </div>
          </div>
        ))}
      </div>
      </Fold>
      {after}
      </div>
    </div>
  );
}
