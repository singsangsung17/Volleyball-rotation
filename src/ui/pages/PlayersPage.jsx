import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { levelsOf } from "../../domain/match/rating.js";
import { btn, primary, card, field, title, hint, pick } from "../theme.js";
import { PlayerForm } from "../components/PlayerForm.jsx";
import { PersonView } from "./PersonView.jsx";
import { AbilityView } from "./AbilityView.jsx";
import { PositionView } from "./PositionView.jsx";

const LIMIT = 20;
const VIEWS = [["person", "看人"], ["ability", "看項目"], ["position", "看位置"]];

export function PlayersPage({ roster, sets, games, zoneOf, onAdd, onAddNames, onPatch, onRemove, onNext }) {
  const [bulk, setBulk] = useState("");
  const [view, setView] = useState("person");
  const [who, setWho] = useState(null);
  const [item, setItem] = useState("srv");
  const levelOf = levelsOf(roster, sets);
  const full = roster.length >= LIMIT;
  const addNames = () => { onAddNames(bulk); setBulk(""); };
  const openPerson = (id) => { setWho(id); setView("person"); };
  const openItem = (k) => { setItem(k); setView("ability"); };
  return (
    <div style={{ display: "grid", gap: 12, gridTemplateColumns: "minmax(0, 1fr)" }}>
      <div style={card}>
        <div style={title}>新增球員</div>
        {full ? <div style={{ ...hint, marginTop: 6 }}>一隊最多 {LIMIT} 人。</div> : (
          <div style={{ marginTop: 12 }}>
            <PlayerForm roster={roster} submitLabel="新增球員" onSubmit={onAdd} />
            <div className="flex gap-2" style={{ marginTop: 14, paddingTop: 14, borderTop: `1px solid ${C.edge}` }}>
              <input value={bulk} onChange={(ev) => setBulk(ev.target.value)} aria-label="一次貼多個名字"
                placeholder="一次貼多個名字，用空白或逗號分開" style={{ ...field, flex: 1 }} />
              <button onClick={addNames} disabled={!bulk.trim()} style={{ ...btn, opacity: bulk.trim() ? 1 : 0.4 }}>一次新增</button>
            </div>
          </div>
        )}
      </div>

      <div style={card}>
        <div className="flex items-center justify-between" style={{ marginBottom: 12 }}>
          <div style={title}>球員<span style={{ ...hint, fontWeight: 400, marginLeft: 8 }}>{roster.length} 人</span></div>
          <button onClick={onNext} style={primary}>下一步：排陣容</button>
        </div>
        <div className="flex gap-1" style={{ marginBottom: 14 }}>
          {VIEWS.map(([k, l]) => (
            <button key={k} onClick={() => setView(k)} aria-pressed={view === k} style={{ ...pick(view === k), flex: 1, fontSize: 15 }}>{l}</button>
          ))}
        </div>
        {roster.length === 0 ? <div style={hint}>還沒有球員，先在上面新增。</div> : (
          <>
            {view === "person" && (
              <PersonView roster={roster} sets={sets} levelOf={levelOf} games={games} who={who} setWho={setWho} zoneOf={zoneOf}
                onPatch={onPatch} onRemove={onRemove} onItem={openItem} />
            )}
            {view === "ability" && <AbilityView roster={roster} sets={sets} item={item} setItem={setItem} onPerson={openPerson} />}
            {view === "position" && <PositionView roster={roster} levelOf={levelOf} onItem={openItem} onPerson={openPerson} />}
          </>
        )}
      </div>
    </div>
  );
}
