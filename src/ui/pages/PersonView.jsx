import { useState } from "react";
import { C, BODY } from "../../foundation/constants.js";
import { playerRecord, rankPlayers } from "../../domain/match/quick.js";
import { btn, primary, title, hint, pick, field } from "../theme.js";
import { PlayerForm } from "../components/PlayerForm.jsx";
import { PersonSkills } from "./PersonSkills.jsx";

const head = { ...title, fontSize: 15, marginTop: 20, marginBottom: 8 };
const box = { background: C.paper, borderRadius: 10, padding: "8px 10px" };
const COLS = [["sets", "局數"], ["kill", "打下"], ["gift", "送掉"], ["net", "打下減送掉"], ["lost", "被打下"]];

export function PersonView({ roster, sets, levelOf, games, who, setWho, zoneOf, onPatch, onRemove, onItem }) {
  const [editing, setEditing] = useState(false);
  const [listing, setListing] = useState(false);
  const [naming, setNaming] = useState(null);
  const [armed, setArmed] = useState(false);
  const at = Math.max(0, roster.findIndex((e) => e.id === who));
  const e = roster[at];
  const go = (id) => { setWho(id); setEditing(false); setArmed(false); setListing(false); setNaming(null); };
  const step = (d) => go(roster[(at + d + roster.length) % roster.length].id);
  const zone = zoneOf(e.id);
  const newName = (naming || "").trim();
  const nameBad = !newName ? "請填名字" : roster.some((x) => x.id !== e.id && x.name === newName) ? `已經有「${newName}」了` : null;
  const rename = (ev) => {
    ev.preventDefault();
    if (nameBad) return;
    onPatch(e.id, { name: newName });
    setNaming(null);
  };
  const facts = [
    ["背號", e.number], ["第一志願", e.wish1], ["第二志願", e.wish2], ["慣用手", e.hand],
    ...BODY.map(([k, label]) => [label, e[k]]),
  ];
  const rec = playerRecord(e.id, sets);
  const played = roster.filter((x) => playerRecord(x.id, sets).total.sets > 0);
  const rank = rankPlayers(played, sets).findIndex((x) => x.id === e.id) + 1;
  const rows = rec.games.map((g) => ({ ...g, game: games.find((x) => x.id === g.gameId) }))
    .sort((a, b) => ((a.game || {}).date < (b.game || {}).date ? 1 : -1));
  const cell = { textAlign: "right", padding: "8px 4px", whiteSpace: "nowrap" };
  return (
    <div>
      <div className="flex items-center gap-2" style={{ marginTop: 4 }}>
        <button onClick={() => step(-1)} aria-label="上一位" style={btn}>←</button>
        <div style={{ flex: 1, textAlign: "center" }}>
          <button onClick={() => setListing(!listing)} aria-expanded={listing} aria-label={`換人，現在是 ${e.name}`}
            style={{ ...btn, border: "none", background: "none", padding: 0, color: C.ink }}>
            <span style={{ fontSize: 26, fontWeight: 800 }}>{e.name || "還沒有名字"}</span>
            <sub style={{ fontSize: 13, color: C.muted, marginLeft: 6 }}>{at + 1}/{roster.length}</sub>
          </button>
          <button onClick={() => setNaming(naming === null ? e.name || "" : null)} aria-label={`改 ${e.name} 的名字`} aria-expanded={naming !== null}
            style={{ ...btn, padding: "2px 9px", marginLeft: 8, fontSize: 12 }}>改名</button>
          {zone > 0 && <div style={hint}>在場上 {zone} 號位</div>}
        </div>
        <button onClick={() => step(1)} aria-label="下一位" style={btn}>→</button>
      </div>
      {naming !== null && (
        <form onSubmit={rename} noValidate style={{ marginTop: 10 }}>
          <div className="flex gap-2">
            <input autoFocus value={naming} onChange={(ev) => setNaming(ev.target.value)} aria-label="新的名字" style={{ ...field, flex: 1 }} />
            <button type="submit" disabled={!!nameBad} style={{ ...primary, opacity: nameBad ? 0.4 : 1 }}>改好了</button>
            <button type="button" onClick={() => setNaming(null)} style={btn}>取消</button>
          </div>
          {nameBad && <div role="alert" style={{ color: C.red, fontSize: 13, fontWeight: 700, marginTop: 6 }}>{nameBad}</div>}
        </form>
      )}
      {listing && (
        <div className="flex gap-1 flex-wrap" role="group" aria-label="選一個人" style={{ marginTop: 10, justifyContent: "center" }}>
          {roster.map((x) => (
            <button key={x.id} onClick={() => go(x.id)} aria-pressed={x.id === e.id} style={pick(x.id === e.id)}>{x.name || "？"}</button>
          ))}
        </div>
      )}

      <div className="flex items-center justify-between" style={{ marginTop: 14, marginBottom: 8 }}>
        <div style={{ ...title, fontSize: 15 }}>資料</div>
        {!editing && (
          <div className="flex gap-1">
            <button onClick={() => { setEditing(true); setArmed(false); }} aria-label={`編輯 ${e.name}`} style={btn}>編輯</button>
            {!zone && (
              <button onClick={() => { if (armed) { onRemove(e.id); go(null); } else setArmed(true); }} aria-label={`刪除 ${e.name}`}
                style={{ ...btn, color: armed ? "#fff" : C.red, background: armed ? C.red : C.panel }}>
                {armed ? "確定刪除" : "刪除"}
              </button>
            )}
          </div>
        )}
      </div>
      {editing ? (
        <PlayerForm key={e.id} player={e} roster={roster} submitLabel="存起來"
          onSubmit={(f) => { onPatch(e.id, f); setEditing(false); }} onCancel={() => setEditing(false)} />
      ) : (
        <div style={{ display: "grid", gap: 6, gridTemplateColumns: "repeat(auto-fill, minmax(105px, 1fr))" }}>
          {facts.map(([l, v]) => (
            <div key={l} style={box}>
              <div style={{ fontSize: 12, color: C.muted }}>{l}</div>
              <div style={{ fontSize: 16, fontWeight: 800 }}>{v === null || v === undefined || v === "" ? "—" : v}</div>
            </div>
          ))}
        </div>
      )}
      <label style={{ display: "block", marginTop: 12 }}>
        <span style={{ display: "block", fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>一句話</span>
        <input value={e.note || ""} maxLength={100} onChange={(ev) => onPatch(e.id, { note: ev.target.value })}
          placeholder="例如：最近發球變穩了" style={{ ...field, width: "100%", boxSizing: "border-box" }} />
      </label>
      <PersonSkills e={e} roster={roster} sets={sets} levelOf={levelOf} onPatch={onPatch} onItem={onItem} />

      <div style={head}>比賽算出來的結果</div>
      {rec.total.sets === 0 ? <div style={hint}>還沒有比賽記錄。記完一局，這裡就會算出來。</div> : (
        <>
          <div style={{ display: "grid", gap: 6, gridTemplateColumns: "repeat(auto-fill, minmax(92px, 1fr))" }}>
            {COLS.map(([k, l]) => (
              <div key={k} style={box}>
                <div style={{ fontSize: 12, color: C.muted }}>{l}</div>
                <div style={{ fontSize: 22, fontWeight: 800 }}>{rec.total[k]}</div>
              </div>
            ))}
          </div>
          <div style={{ ...hint, marginTop: 6 }}>
            「打下減送掉」在有上場的 {played.length} 人裡排第 {rank}。「被打下」是對方打下來、球落在這個人那裡，不算失誤。
          </div>
          <div style={head}>比賽記錄</div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
              <thead>
                <tr style={{ color: C.muted, fontSize: 12 }}>
                  <th style={{ ...cell, textAlign: "left" }}>比賽</th>
                  {COLS.map(([k, l]) => <th key={k} style={cell}>{l}</th>)}
                </tr>
              </thead>
              <tbody>
                {rows.map((r) => (
                  <tr key={r.gameId || "none"} style={{ borderTop: `1px solid ${C.edge}` }}>
                    <td style={{ padding: "8px 4px", minWidth: 110 }}>
                      <b>{r.game ? r.game.name : "沒有比賽資料"}</b>
                      {r.game && <div style={hint}>{r.game.date}{r.game.opponent && `・對 ${r.game.opponent}`}</div>}
                    </td>
                    {COLS.map(([k]) => <td key={k} style={{ ...cell, fontWeight: 700 }}>{r[k]}</td>)}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      )}
    </div>
  );
}
