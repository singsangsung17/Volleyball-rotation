import { useState } from "react";
import { C, ROLE_LIST, BODY } from "../../foundation/constants.js";
import { btn, primary, field } from "../theme.js";
import { Field } from "./Field.jsx";

const WISHES = [...ROLE_LIST, "自由"];
const HANDS = ["右手", "左手"];
const EMPTY = { name: "", number: "", wish1: "", wish2: "", hand: "", ...Object.fromEntries(BODY.map(([k]) => [k, ""])) };

const toFields = (d) => ({
  name: d.name.trim(), wish1: d.wish1, wish2: d.wish2, hand: d.hand,
  ...Object.fromEntries(["number", ...BODY.map(([k]) => k)].map((k) => [k, d[k].trim() === "" ? null : Number(d[k])])),
});
const toDraft = (e) => Object.fromEntries(Object.keys(EMPTY).map((k) => [k, e[k] === null || e[k] === undefined ? "" : String(e[k])]));
const problemOf = (d, roster, id) => {
  const name = d.name.trim();
  if (!name) return "請填名字";
  if (roster.some((e) => e.id !== id && e.name === name)) return `已經有「${name}」了`;
  if (d.number.trim() !== "") {
    const no = Number(d.number);
    if (!Number.isInteger(no) || no < 0 || no > 99) return "背號請填 0 到 99";
    const same = roster.find((e) => e.id !== id && e.number === no);
    if (same) return `背號 ${no} 已經是「${same.name || "？"}」的`;
  }
  const off = BODY.find(([k, , lo, hi]) => d[k].trim() !== "" && !(Number(d[k]) >= lo && Number(d[k]) <= hi));
  if (off) return `${off[1].split("（")[0]}請填 ${off[2]} 到 ${off[3]}`;
  if (d.wish1 && d.wish1 === d.wish2) return "第一和第二志願不能一樣";
  return null;
};

export function PlayerForm({ player, roster, submitLabel, onSubmit, onCancel }) {
  const [d, setD] = useState(player ? toDraft(player) : EMPTY);
  const id = player && player.id;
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
        <Field label="背號"><input value={d.number} onChange={set("number")} inputMode="numeric" style={field} /></Field>
        <Field label="第一志願">{choice("wish1", WISHES)}</Field>
        <Field label="第二志願">{choice("wish2", WISHES)}</Field>
        <Field label="慣用手">{choice("hand", HANDS)}</Field>
        {BODY.map(([k, label]) => (
          <Field key={k} label={label}><input value={d[k]} onChange={set(k)} style={field} /></Field>
        ))}
      </div>
      {err && <div role="alert" style={{ color: C.red, fontSize: 14, fontWeight: 700, marginTop: 8 }}>{err}</div>}
      <div className="flex gap-2" style={{ marginTop: 12 }}>
        <button type="submit" style={primary}>{submitLabel}</button>
        {onCancel && <button type="button" onClick={onCancel} style={btn}>取消</button>}
      </div>
    </form>
  );
}

