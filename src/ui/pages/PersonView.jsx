import { useState } from "react";
import { C, BODY } from "../../foundation/constants.js";
import { playerRecord, rankPlayers } from "../../domain/match/quick.js";
import { btn, title, hint, pick, field } from "../theme.js";
import { PlayerForm } from "../components/PlayerForm.jsx";
import { WishPick } from "./WishPick.jsx";
import { AblePick } from "./AblePick.jsx";
import { PersonSkills } from "./PersonSkills.jsx";
import { TrendPanel } from "./TrendPanel.jsx";
import { StarBalls } from "../components/StarBalls.jsx";

const head = { ...title, fontSize: 15, marginTop: 20, marginBottom: 8 };
const box = { background: C.paper, borderRadius: 10, padding: "8px 10px" };
const COLS = [["sets", "局數"], ["kill", "打下"], ["gift", "能改"], ["net", "打下減能改"], ["lost", "難球"]];

export function PersonView({ roster, sets, levelOf, games, who, setWho, keepWhy, locked = false, seeOnly = null, onPatch, onRemove, onItem, onWish }) {
  const [editing, setEditing] = useState(false);
  const [listing, setListing] = useState(false);
  const [armed, setArmed] = useState(false);
  const at = Math.max(0, roster.findIndex((e) => e.id === who));
  const e = roster[at];
  const go = (id) => { setWho(id); setEditing(false); setArmed(false); setListing(false); };
  const step = (d) => go(roster[(at + d + roster.length) % roster.length].id);
  const keep = locked ? null : keepWhy(e.id);
  const hidden = !!seeOnly && e.id !== seeOnly;
  const own = e.id === seeOnly;
  const facts = [
    ["背號", e.number], ...(own ? [] : [["第一志願", e.wish1], ["第二志願", e.wish2]]), ["慣用手", e.hand],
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
            <sub style={{ fontSize: 14, color: C.muted, marginLeft: 6 }}>{at + 1}/{roster.length}</sub>
          </button>
        </div>
        <button onClick={() => step(1)} aria-label="下一位" style={btn}>→</button>
      </div>
      {listing && (
        <div className="flex gap-1 flex-wrap" role="group" aria-label="選一個人" style={{ marginTop: 10, justifyContent: "center" }}>
          {roster.map((x) => (
            <button key={x.id} onClick={() => go(x.id)} aria-pressed={x.id === e.id} style={pick(x.id === e.id)}>{x.name || "？"}</button>
          ))}
        </div>
      )}

      {own && onWish && <WishPick key={e.id} player={e} onWish={(f) => onWish(e.id, f)} />}
      <div className="flex items-center justify-between" style={{ marginTop: 14, marginBottom: 8 }}>
        <div style={{ ...title, fontSize: 15 }}>資料</div>
        {!editing && !locked && (
          <div className="flex gap-1">
            <button onClick={() => { setEditing(true); setArmed(false); }} aria-label={`改 ${e.name} 的名字和資料`} style={btn}>改名字和資料</button>
            {!keep && (
              <button onClick={() => { if (armed) { onRemove(e.id); go(null); } else setArmed(true); }} aria-label={`刪除 ${e.name}`}
                style={{ ...btn, color: armed ? "#fff" : C.red, background: armed ? C.red : C.panel }}>
                {armed ? "確定刪除" : "刪除"}
              </button>
            )}
          </div>
        )}
      </div>
      {keep && !editing && <div style={{ ...hint, marginBottom: 8 }}>{keep}</div>}
      {editing ? (
        <PlayerForm key={e.id} player={e} roster={roster} submitLabel="存起來"
          onSubmit={(f) => { onPatch(e.id, f); setEditing(false); }} onCancel={() => setEditing(false)} />
      ) : (
        <div style={{ display: "grid", gap: 6, gridTemplateColumns: "repeat(auto-fill, minmax(105px, 1fr))" }}>
          {facts.slice(0, hidden ? 1 : facts.length).map(([l, v]) => (
            <div key={l} style={box}>
              <div style={{ fontSize: 14, color: C.muted }}>{l}</div>
              <div style={{ fontSize: 16, fontWeight: 800 }}>{v === null || v === undefined || v === "" ? "—" : v}</div>
            </div>
          ))}
        </div>
      )}
      {!editing && !hidden && !own && e.wishAt && <div style={{ color: C.muted, fontSize: 12, marginTop: 4 }}>志願 {new Date(e.wishAt).toLocaleDateString("zh-TW", { month: "numeric", day: "numeric" })} 改過</div>}
      {!editing && !seeOnly && !locked && <AblePick player={e} onPick={(able) => onPatch(e.id, { able })} />}
      {!hidden && <label style={{ display: "block", marginTop: 12 }}>
        <span style={{ display: "block", fontSize: 14, fontWeight: 700, marginBottom: 4 }}>一句話</span>
        <input value={e.note || ""} maxLength={100} readOnly={locked} onChange={(ev) => onPatch(e.id, { note: ev.target.value })}
          placeholder="例如：最近發球變穩了" style={{ ...field, width: "100%", boxSizing: "border-box" }} />
      </label>}
      {!hidden && <PersonSkills e={e} roster={roster} sets={sets} levelOf={levelOf} alone={!!seeOnly} onPatch={locked ? null : onPatch} onItem={onItem} />}

      {!hidden && rec.total.sets > 0 && <div style={{ marginTop: 20 }}><TrendPanel sets={sets} games={games} playerId={e.id} heading={e.id === seeOnly ? "跟之前的自己比" : `${e.name}的趨勢`} /></div>}
      {!hidden && <StarBalls sets={sets} games={games} playerId={e.id} heading={e.id === seeOnly ? "我的好球" : `${e.name}的好球`} />}

      {!hidden && <div style={head}>比賽算出來的結果</div>}
      {hidden ? null : rec.total.sets === 0 ? <div style={hint}>還沒有比賽記錄。記完一局，這裡就會算出來。</div> : (
        <>
          <div style={{ display: "grid", gap: 6, gridTemplateColumns: "repeat(auto-fill, minmax(92px, 1fr))" }}>
            {COLS.map(([k, l]) => (
              <div key={k} style={box}>
                <div style={{ fontSize: 14, color: C.muted }}>{l}</div>
                <div style={{ fontSize: 22, fontWeight: 800 }}>{rec.total[k]}</div>
              </div>
            ))}
          </div>
          <div style={{ ...hint, marginTop: 6 }}>
            {!seeOnly && `「打下減能改」在有上場的 ${played.length} 人裡排第 ${rank}。`}「難球」是對方打下來、球落在這個人那裡，不算失誤。
          </div>
          <div style={head}>比賽記錄</div>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: 14 }}>
              <thead>
                <tr style={{ color: C.muted, fontSize: 14 }}>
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
