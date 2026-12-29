import { useState } from "react";
import { C, ROLE_LIST } from "../../foundation/constants.js";
import { btn, primary, card, field, title, hint } from "../theme.js";
import { Field } from "../components/Field.jsx";

const WISHES = [...ROLE_LIST, "自由"];
const HANDS = ["右手", "左手"];
const EMPTY = { name: "", wish1: "", wish2: "", height: "", hand: "" };
const LIMIT = 20;

const toFields = (d) => ({
  name: d.name.trim(), wish1: d.wish1, wish2: d.wish2, hand: d.hand, height: d.height === "" ? null : Number(d.height),
});
const problemOf = (d, roster, id) => {
  const name = d.name.trim();
  if (!name) return "請填名字";
  if (roster.some((e) => e.id !== id && e.name === name)) return `已經有「${name}」了`;
  if (d.height !== "" && !(Number(d.height) >= 100 && Number(d.height) <= 230)) return "身高請填 100 到 230 公分";
  if (d.wish1 && d.wish1 === d.wish2) return "第一和第二志願不能一樣";
  return null;
};

function PlayerForm({ start, roster, id, submitLabel, onSubmit, onCancel }) {
  const [d, setD] = useState(start);
  const [err, setErr] = useState(null);
  const set = (k) => (ev) => { setD({ ...d, [k]: ev.target.value }); setErr(null); };
  const submit = (ev) => {
    ev.preventDefault();
    const bad = problemOf(d, roster, id);
    if (bad) { setErr(bad); return; }
    onSubmit(toFields(d));
    if (!id) setD(EMPTY);
  };
  const choice = (k, list) => (
    <select value={d[k]} onChange={set(k)} style={field}>
      <option value="">還沒填</option>
      {list.map((x) => <option key={x} value={x}>{x}</option>)}
    </select>
  );
  return (
    <form onSubmit={submit}>
      <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(130px, 1fr))" }}>
        <Field label="名字" need><input value={d.name} onChange={set("name")} style={field} /></Field>
        <Field label="第一志願">{choice("wish1", WISHES)}</Field>
        <Field label="第二志願">{choice("wish2", WISHES)}</Field>
        <Field label="身高（公分）"><input value={d.height} onChange={set("height")} inputMode="numeric" style={field} /></Field>
        <Field label="慣用手">{choice("hand", HANDS)}</Field>
      </div>
      {err && <div role="alert" style={{ color: C.red, fontSize: 13, fontWeight: 700, marginTop: 8 }}>{err}</div>}
      <div className="flex gap-2" style={{ marginTop: 12 }}>
        <button type="submit" style={primary}>{submitLabel}</button>
        {onCancel && <button type="button" onClick={onCancel} style={btn}>取消</button>}
      </div>
    </form>
  );
}

export function PlayersPage({ roster, zoneOf, onAdd, onAddNames, onPatch, onRemove, onNext }) {
  const [editing, setEditing] = useState(null);
  const [armed, setArmed] = useState(null);
  const [bulk, setBulk] = useState("");
  const full = roster.length >= LIMIT;
  const addNames = () => { onAddNames(bulk); setBulk(""); };
  const facts = (e) => [
    e.wish1 && `第一志願 ${e.wish1}`, e.wish2 && `第二志願 ${e.wish2}`, e.height && `${e.height} 公分`, e.hand,
  ].filter(Boolean).join("・") || "還沒填資料";
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <div style={card}>
        <div style={title}>新增球員</div>
        {full ? <div style={{ ...hint, marginTop: 6 }}>一隊最多 {LIMIT} 人。</div> : (
          <div style={{ marginTop: 12 }}>
            <PlayerForm start={EMPTY} roster={roster} submitLabel="新增球員" onSubmit={onAdd} />
            <div className="flex gap-2" style={{ marginTop: 14, paddingTop: 14, borderTop: `1px solid ${C.edge}` }}>
              <input value={bulk} onChange={(ev) => setBulk(ev.target.value)} aria-label="一次貼多個名字"
                placeholder="一次貼多個名字，用空白或逗號分開" style={{ ...field, flex: 1 }} />
              <button onClick={addNames} disabled={!bulk.trim()} style={{ ...btn, opacity: bulk.trim() ? 1 : 0.4 }}>一次新增</button>
            </div>
          </div>
        )}
      </div>

      <div style={card}>
        <div className="flex items-center justify-between" style={{ marginBottom: 8 }}>
          <div style={title}>球員名單<span style={{ ...hint, fontWeight: 400, marginLeft: 8 }}>{roster.length} 人</span></div>
          <button onClick={onNext} style={primary}>下一步：排陣容</button>
        </div>
        {roster.length === 0 && <div style={hint}>還沒有球員，先在上面新增。</div>}
        {roster.map((e) => (
          <div key={e.id} style={{ borderTop: `1px solid ${C.edge}`, padding: "10px 0" }}>
            {editing === e.id ? (
              <PlayerForm id={e.id} roster={roster} submitLabel="存起來"
                start={{ name: e.name || "", wish1: e.wish1 || "", wish2: e.wish2 || "", height: e.height ? String(e.height) : "", hand: e.hand || "" }}
                onSubmit={(f) => { onPatch(e.id, f); setEditing(null); }} onCancel={() => setEditing(null)} />
            ) : (
              <div className="flex items-center gap-2">
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div style={{ fontSize: 16, fontWeight: 800 }}>{e.name || "還沒有名字"}</div>
                  <div style={hint}>{facts(e)}{zoneOf(e.id) ? `・在場上 ${zoneOf(e.id)} 號位` : ""}</div>
                </div>
                <button onClick={() => { setEditing(e.id); setArmed(null); }} aria-label={`編輯 ${e.name}`} style={btn}>編輯</button>
                {!zoneOf(e.id) && (
                  <button aria-label={`刪除 ${e.name}`}
                    onClick={() => { if (armed === e.id) { onRemove(e.id); setArmed(null); } else setArmed(e.id); }}
                    style={{ ...btn, color: armed === e.id ? "#fff" : C.red, background: armed === e.id ? C.red : C.panel }}>
                    {armed === e.id ? "確定刪除" : "刪除"}
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>
    </div>
  );
}
