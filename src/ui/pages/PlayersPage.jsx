import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { FEW, levelsOf } from "../../domain/match/rating.js";
import { ROSTER_LIMIT, splitNames } from "../../domain/team/team.js";
import { learnsOf, playsOf } from "../../domain/practice/positions.js";
import { btn, tint, card, field, title, hint, pick, link } from "../theme.js";
import { PlayerForm } from "../components/PlayerForm.jsx";
import { ImportPlayers } from "./ImportPlayers.jsx";
import { PersonView } from "./PersonView.jsx";
import { AbilityView } from "./AbilityView.jsx";
import { ReachView } from "./ReachView.jsx";
import { PositionView } from "./PositionView.jsx";

const VIEWS = [["person", "看人"], ["ability", "看項目"], ["position", "看位置"]];

const placesOf = (e) => {
  const learns = learnsOf(e);
  const able = Object.values(e.able || {}).some(Boolean);
  const plays = able ? playsOf(e) : [e.role || "還沒勾"];
  return [["會打", plays], ["在練", learns], ["志願", [e.wish1, e.wish2].filter(Boolean)]].filter(([, list]) => list.length);
};

function Places({ e }) {
  return (
    <span style={{ display: "block", overflow: "hidden", marginTop: 2 }}>
      <span style={{ display: "flex", flexWrap: "wrap", marginLeft: -11, rowGap: 2 }}>
        {placesOf(e).map(([name, list]) => (
          <span key={name} data-place={name} style={{ ...hint, borderLeft: `1px solid ${C.muted}`, lineHeight: 1.3, padding: "0 10px", whiteSpace: "nowrap" }}>{name}：<span style={{ color: C.ink }}>{list.join("、")}</span></span>
        ))}
      </span>
    </span>
  );
}

export function PlayersPage({ roster, sets, games, keepWhy, locked = false, seeOnly = null, onAdd, onAddNames, onImport, onPatch, onRemove }) {
  const [adding, setAdding] = useState(roster.length === 0);
  const [bulk, setBulk] = useState("");
  const [view, setView] = useState("person");
  const [who, setWho] = useState(null);
  const [item, setItem] = useState("srv");
  const levelOf = levelsOf(roster, sets, 0, FEW);
  const full = roster.length >= ROSTER_LIMIT;
  const [added, setAdded] = useState(null);
  const addNames = () => {
    const cut = splitNames(bulk, roster);
    setAdded(cut); onAddNames(bulk); setBulk("");
    if (!cut.same.length && !cut.over.length) setAdding(false);
  };
  const [form, setForm] = useState(false);
  const [done, setDone] = useState(null);
  const openPerson = (id) => { setWho(id); setView("person"); };
  const openItem = (k) => { setItem(k); setView("ability"); };
  return (
    <div style={{ display: "grid", gap: 12, gridTemplateColumns: "minmax(0, 1fr)" }}>
      {!locked && adding && <div style={card}>
        {form ? (
          <ImportPlayers roster={roster} onCancel={() => setForm(false)}
            onImport={(plan) => { onImport(plan.apply); setDone({ added: plan.added, updated: plan.updated }); setForm(false); }} />
        ) : (<>
        <div className="flex items-center justify-between gap-2">
          <div style={title}>新增球員</div>
          <div className="flex gap-1"><button onClick={() => { setForm(true); setDone(null); setAdded(null); }} style={btn}>從表單匯入</button><button onClick={() => setAdding(false)} style={btn}>收起來</button></div>
        </div>
        {done && (
          <div role="status" style={{ marginTop: 10, padding: 10, borderRadius: 10, background: "#FBF0CF", fontSize: 14 }}>
            匯入好了：{[done.added && `新增 ${done.added} 人`, done.updated && `補了 ${done.updated} 人的資料`].filter(Boolean).join("，")}。
          </div>
        )}
        {full ? <div style={{ ...hint, marginTop: 6 }}>一隊最多 {ROSTER_LIMIT} 人。</div> : (
          <div style={{ marginTop: 12 }}>
            <b style={{ fontSize: 14 }}>一次貼全隊的名字</b>
            <div className="flex gap-2" style={{ marginTop: 6 }}>
              <input value={bulk} onChange={(ev) => setBulk(ev.target.value)} aria-label="一次貼多個名字"
                placeholder="一次貼多個名字，用空白或逗號分開" style={{ ...field, flex: 1 }} />
              <button onClick={addNames} disabled={!bulk.trim()} style={{ ...btn, opacity: bulk.trim() ? 1 : 0.4 }}>一次新增</button>
            </div>
            <div style={{ borderTop: `1px solid ${C.edge}`, margin: "14px 0", paddingTop: 14 }}><b style={{ fontSize: 14 }}>或是一個一個加，可以填背號和身高</b></div>
            <PlayerForm roster={roster} submitLabel="新增球員" onSubmit={onAdd} />
          </div>
        )}
        {added && (added.same.length > 0 || added.over.length > 0) && (
          <div role="status" style={{ marginTop: 10, padding: 10, borderRadius: 10, background: "#FBF0CF", fontSize: 14 }}>
            加了 {added.add.length} 個人。
            {added.same.length > 0 && <div>名單上已經有：{added.same.join("、")}</div>}
            {added.over.length > 0 && <div>一隊最多 {ROSTER_LIMIT} 人，這些沒有加進去：{added.over.join("、")}</div>}
          </div>
        )}
        </>)}
      </div>}

      <div style={card}>
        <div className="flex items-center gap-1 flex-wrap" style={{ marginBottom: 12 }}>
          <div style={{ ...title, flex: 1 }}>{seeOnly ? "我的" : "球員"}<span style={{ ...hint, fontWeight: 400, marginLeft: 8 }}>{seeOnly ? "" : `${roster.length} 人`}</span></div>
          {!locked && !adding && <button onClick={() => setAdding(true)} style={{ ...tint, minHeight: 44, fontSize: 15 }}>＋ 新增</button>}
        </div>
        {locked && <div style={{ ...hint, marginBottom: 12 }}>名單由管理員改。{seeOnly && "身體數值和個人數據，只有本人、管理員和教練看得到。"}</div>}
        {!seeOnly && view !== "reach" && <div className="flex gap-1" style={{ marginBottom: 14 }}>
          {VIEWS.map(([k, l]) => (
            <button key={k} onClick={() => { setView(k); setWho(null); }} aria-pressed={view === k} style={{ ...pick(view === k), flex: 1, fontSize: 15 }}>{l}</button>
          ))}
        </div>}
        {roster.length === 0 ? <div style={hint}>還沒有球員，{locked ? "等管理員新增。" : "先在上面新增。"}</div> : (
          <>
            {view === "reach" && (<>
              <button onClick={() => setView("person")} style={{ ...btn, marginBottom: 14 }}>← 所有球員</button>
              <ReachView roster={roster} onPatch={onPatch} />
            </>)}
            {view === "person" && !seeOnly && !locked && !roster.some((e) => e.id === who) && (
              <button onClick={() => setView("reach")} style={{ ...link, minHeight: 44 }}>防守範圍，全隊一起設定 ›</button>
            )}
            {view === "person" && !seeOnly && !roster.some((e) => e.id === who) && roster.map((e) => (
              <button key={e.id} onClick={() => setWho(e.id)} aria-label={`看${e.name || "？"}`} className="flex items-center gap-2"
                style={{ ...btn, width: "100%", border: "none", borderTop: `1px solid ${C.edge}`, borderRadius: 0, background: "none", textAlign: "left", padding: "10px 2px" }}>
                <span style={{ flex: 1 }}><b style={{ fontSize: 17 }}>{e.name || "還沒有名字"}</b>{Number.isInteger(e.number) && <span style={{ ...hint, marginLeft: 8 }}>#{e.number}</span>}<Places e={e} /></span>
                <span aria-hidden style={{ color: C.muted, fontSize: 18 }}>›</span>
              </button>
            ))}
            {view === "person" && (!!seeOnly || roster.some((e) => e.id === who)) && (<>
              {!seeOnly && <button onClick={() => setWho(null)} style={{ ...btn, marginBottom: 10 }}>← 所有球員</button>}
              <PersonView roster={roster} sets={sets} levelOf={levelOf} games={games} who={who || seeOnly} locked={locked} seeOnly={seeOnly} setWho={setWho} keepWhy={keepWhy}
                onPatch={onPatch} onRemove={onRemove} onItem={seeOnly ? null : openItem} />
            </>)}
            {view === "ability" && <AbilityView roster={roster} sets={sets} item={item} setItem={setItem} onPerson={openPerson} />}
            {view === "position" && <PositionView roster={roster} sets={sets} levelOf={levelOf} onPerson={openPerson} />}
          </>
        )}
      </div>
    </div>
  );
}
