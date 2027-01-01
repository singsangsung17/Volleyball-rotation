import { useState } from "react";
import { C, MODE_LABEL } from "../../foundation/constants.js";
import { lastDay, pubState, pubText, publish, reuseLast, setCount, setRecord, squadName, squadsOn, toggleSquad } from "../../domain/practice/squads.js";
import { btn, primary, card, field, title, hint, pick } from "../theme.js";

const chip = { ...btn, minHeight: 42, fontSize: 15, fontWeight: 700 };

export function PublishCard({ practice, roster, date, onPractice }) {
  const [copied, setCopied] = useState(null);
  const state = pubState(practice, roster, date);
  const pub = practice.pubs[date];
  const copy = async () => {
    const text = pubText(pub, date, roster);
    try { await navigator.clipboard.writeText(text); setCopied("ok"); } catch { setCopied(text); }
  };
  return (
    <div id="step-publish" style={card}>
      <div style={hint}>{state === "none" ? "還沒發布，大家只看到「還在排」。" : state === "same" ? "已經發布，大家看得到。" : "發布以後又改過，大家看到的還是舊的。"}</div>
      <button disabled={state === "same"} onClick={() => { setCopied(null); onPractice((p) => publish(p, roster, date)); }} style={{ ...primary, width: "100%", minHeight: 50, fontSize: 16, marginTop: 8, opacity: state === "same" ? 0.4 : 1 }}>{state === "none" ? "發布給大家看" : state === "same" ? "✓ 發布好了" : "再發布一次"}</button>
      {pub && <button onClick={copy} style={{ ...btn, width: "100%", minHeight: 44, marginTop: 8 }}>{copied === "ok" ? "✓ 複製好了" : "複製文字貼到群組"}</button>}
      {copied && copied !== "ok" && <textarea readOnly rows={5} value={copied} aria-label="發布的文字" style={{ ...field, marginTop: 8 }} />}
    </div>
  );
}

export function SquadPanel({ practice, roster, date, lineup, manage, onPractice, onLineup }) {
  const [open, setOpen] = useState(null);
  const { teams, record } = squadsOn(practice, roster, date);
  const nameOf = (id) => (roster.find((e) => e.id === id) || {}).name || "？";
  const change = onPractice;
  const nameChip = (id, key) => <button key={key + id} disabled={!manage} aria-pressed={open === id} onClick={() => setOpen(open === id ? null : id)} style={{ ...chip, ...(open === id ? pick(true) : {}) }}>{nameOf(id)}</button>;
  const mover = open && roster.some((e) => e.id === open) && (
    <div role="group" aria-label={`${nameOf(open)}在哪一隊`} style={{ background: C.paper, borderRadius: 10, padding: 10, marginTop: 8 }}>
      <b>{nameOf(open)}在哪一隊？</b> <span style={hint}>人不夠可以選兩隊。都不選就是記錄。</span>
      <div className="flex gap-1 flex-wrap" style={{ marginTop: 6 }}>
        {teams.map((t, i) => <button key={i} aria-pressed={t.ids.includes(open)} aria-label={`${nameOf(open)}${squadName(i)}`} onClick={() => change((p) => toggleSquad(p, date, i, open))} style={{ ...chip, ...pick(t.ids.includes(open)), flex: 1 }}>{squadName(i)}</button>)}
      </div>
    </div>
  );
  const inTeam = teams.findIndex((t) => t.ids.includes(open));
  return (
    <>
      <div id="step-squads" style={card}>
        <div style={title}>分隊</div>
        {manage && (
          <div className="flex gap-1" style={{ marginTop: 8 }}>
            {[1, 2, 3].map((n) => <button key={n} aria-pressed={teams.length === n} onClick={() => change((p) => setCount(p, date, n, lineup))} style={{ ...pick(teams.length === n), flex: 1, minHeight: 44, fontWeight: 700 }}>{n} 隊</button>)}
          </div>
        )}
        {teams.length === 0 && <div style={{ ...hint, marginTop: 8 }}>{manage ? "先選要分成幾隊。" : "還在排。"}</div>}
        {manage && teams.length === 0 && lastDay(practice, date) && <button onClick={() => change((p) => reuseLast(p, date))} style={{ ...btn, marginTop: 8 }}>照上次的分隊和陣容</button>}
        {manage && teams.length > 0 && <div style={{ ...hint, marginTop: 8 }}>點名字，選在哪一隊。</div>}
      </div>
      {teams.map((t, i) => {
        const empty = t.lineup.court.filter((id) => !id).length;
        return (
          <div key={i} role="group" aria-label={squadName(i)} style={card}>
            <div className="flex items-center"><b style={{ flex: 1, fontSize: 16 }}>{squadName(i)}</b><span style={hint}>{t.ids.length} 人・{MODE_LABEL[t.lineup.mode] || "還沒選陣形"}</span></div>
            <div className="flex gap-1 flex-wrap" style={{ marginTop: 8 }}>{t.ids.map((id) => nameChip(id, i))}</div>
            {inTeam === i && mover}
            {t.away.length > 0 && <div role="alert" style={{ color: C.red, fontSize: 13, fontWeight: 700, marginTop: 8 }}>{t.away.map(nameOf).join("、")}請假了，那一格空出來了。</div>}
            {t.note && <div style={{ ...hint, marginTop: 6 }}>提醒：{t.note}</div>}
            {manage && t.ids.length > 0 && <button onClick={() => onLineup(i)} style={{ ...(empty ? primary : btn), marginTop: 10, minHeight: 44, width: "100%" }}>{empty ? `排${squadName(i)}的陣容，還空 ${empty} 格` : `${squadName(i)}的陣容和提醒`}</button>}
          </div>
        );
      })}
      {teams.length > 0 && (
        <div id="step-rest" role="group" aria-label="記錄" style={card}>
          <b style={{ fontSize: 16 }}>記錄</b>
          {record.length === 0 && <div style={hint}>每個人都分到隊了。</div>}
          {record.map((r) => (
            <div key={r.id} className="flex items-center gap-2" style={{ marginTop: 8 }}>
              {nameChip(r.id, "r")}
              <input disabled={!manage} aria-label={`${nameOf(r.id)}記什麼`} value={r.note} maxLength={40} placeholder="例如：記第 1 隊，第 2 局換上場" onChange={(ev) => change((p) => setRecord(p, date, r.id, ev.target.value))} style={{ ...field, flex: 1 }} />
            </div>
          ))}
          {inTeam < 0 && mover}
        </div>
      )}
      {manage && teams.length > 0 && <PublishCard practice={practice} roster={roster} date={date} onPractice={onPractice} />}
    </>
  );
}

export function SquadBar({ i, date, note, seeOnly, recording, onRecord, onFormal, onNote, onBack }) {
  return (
    <div className="no-print" style={{ ...card, borderColor: C.ink, marginBottom: 8, padding: 12 }}>
      <div className="flex items-center gap-2"><b style={{ flex: 1 }}>{date}練習・{squadName(i)}</b><button onClick={onBack} style={btn}>回到練習</button></div>
      {seeOnly ? (note && <div style={{ fontSize: 14, marginTop: 6 }}>提醒：{note}</div>) : (
        <>
          <div style={{ ...hint, marginTop: 4 }}>這裡排的只給這次練習用，不會改到正式陣容。</div>
          <input value={note} maxLength={120} onChange={(ev) => onNote(ev.target.value)} aria-label="給這一隊的提醒" placeholder="給這一隊的提醒，例如：接發先喊再動" style={{ ...field, marginTop: 8 }} />
        </>
      )}
      <div className="flex gap-2" style={{ marginTop: 8 }}>
        {recording ? <button onClick={onFormal} style={btn}>改用正式陣容</button> : <button onClick={onRecord} style={btn}>記這一隊的比賽</button>}
      </div>
    </div>
  );
}
