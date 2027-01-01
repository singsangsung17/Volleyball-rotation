import { useState } from "react";
import { C, MODE_LABEL } from "../../foundation/constants.js";
import { lastDay, reuseLast, setCount, setRecord, squadName, squadsOn, toggleSquad } from "../../domain/practice/squads.js";
import { act, btn, card, choose, field, hint, note as small, plainBtn, sub } from "../theme.js";

const chip = { ...btn, minHeight: 44, fontSize: 16 };

export function SquadPanel({ practice, roster, date, lineup, manage, onPractice, onLineup, stampOf = () => null }) {
  const [open, setOpen] = useState(null);
  const { teams, record } = squadsOn(practice, roster, date);
  const nameOf = (id) => (roster.find((e) => e.id === id) || {}).name || "？";
  const nameChip = (id, key) => <button key={key + id} disabled={!manage} aria-pressed={open === id} onClick={() => setOpen(open === id ? null : id)} style={{ ...chip, ...(open === id ? choose(true) : {}) }}>{nameOf(id)}</button>;
  const mover = open && roster.some((e) => e.id === open) && (
    <div role="group" aria-label={`${nameOf(open)}在哪一隊`} style={{ background: C.paper, borderRadius: 10, padding: 10, marginTop: 8 }}>
      <b style={{ fontSize: 16 }}>{nameOf(open)}在哪一隊？</b>
      <div style={small}>人不夠可以選兩隊。都不選就是記錄。</div>
      <div className="flex gap-1" style={{ marginTop: 6 }}>
        {teams.map((t, i) => <button key={i} aria-pressed={t.ids.includes(open)} aria-label={`${nameOf(open)}${squadName(i)}`} onClick={() => onPractice((p) => toggleSquad(p, date, i, open))} style={{ ...chip, ...choose(t.ids.includes(open)), flex: 1, fontSize: 16 }}>{squadName(i)}</button>)}
      </div>
    </div>
  );
  const inTeam = teams.findIndex((t) => t.ids.includes(open));
  return (
    <>
      {manage && (
        <div className="flex" style={{ gap: 6 }}>
          {[1, 2, 3].map((n) => <button key={n} aria-pressed={teams.length === n} onClick={() => onPractice((p) => setCount(p, date, n, lineup))} style={{ ...choose(teams.length === n), flex: 1, minHeight: 46, fontSize: 16 }}>{n} 隊</button>)}
        </div>
      )}
      <div style={{ ...small, marginTop: 8 }}>{teams.length === 0 ? (manage ? "先選要分成幾隊。" : "還在排。") : manage ? "點名字，選在哪一隊。" : ""}</div>
      {manage && teams.length === 0 && lastDay(practice, date) && <button onClick={() => onPractice((p) => reuseLast(p, date))} style={{ ...plainBtn, marginTop: 8 }}>照上次的分隊和陣容</button>}
      {teams.map((t, i) => {
        const empty = t.lineup.court.filter((id) => !id).length;
        return (
          <div key={i} role="group" aria-label={squadName(i)}>
            <div style={sub}>{squadName(i)} <span style={{ ...small, fontWeight: 400 }}>{t.ids.length} 人，{MODE_LABEL[t.lineup.mode] || "還沒選陣形"}</span>{stampOf(i) && <span style={{ float: "right", color: C.muted, fontSize: 12, fontWeight: 400, lineHeight: 2 }}>{stampOf(i)}</span>}</div>
            <div className="flex flex-wrap" style={{ gap: 8 }}>{t.ids.map((id) => nameChip(id, i))}</div>
            {inTeam === i && mover}
            {t.away.length > 0 && <div role="alert" style={{ color: C.red, fontSize: 14.5, fontWeight: 700, marginTop: 8 }}>{t.away.map(nameOf).join("、")}請假了，那一格空出來了。</div>}
            {t.note && <div style={{ ...small, marginTop: 6 }}>提醒：{t.note}</div>}
            {manage && t.ids.length > 0 && <button onClick={() => onLineup(i)} style={{ ...(empty ? act : plainBtn), marginTop: 10 }}>{empty ? `排${squadName(i)}的站位，還空 ${empty} 格` : `看${squadName(i)}的站位和提醒`}</button>}
          </div>
        );
      })}
      {teams.length > 0 && (
        <div role="group" aria-label="記錄">
          <div style={sub}>記錄</div>
          {record.length === 0 && <div style={small}>每個人都分到隊了。</div>}
          {record.map((r) => (
            <div key={r.id} className="flex items-center gap-2" style={{ marginTop: 8 }}>
              {nameChip(r.id, "r")}
              <input disabled={!manage} aria-label={`${nameOf(r.id)}記什麼`} value={r.note} maxLength={40} placeholder="記什麼，可以不填" onChange={(ev) => { const { value } = ev.target; onPractice((p) => setRecord(p, date, r.id, value)); }} style={{ ...field, flex: 1 }} />
            </div>
          ))}
          {inTeam < 0 && mover}
        </div>
      )}
    </>
  );
}

export function SquadNote({ i, value, onNote, onRecord }) {
  return (
    <div style={{ borderTop: `1px solid ${C.edge}`, marginTop: 14, paddingTop: 4 }}>
      <div style={sub}>給{squadName(i)}的提醒</div>
      <input value={value} maxLength={120} onChange={(ev) => onNote(ev.target.value)} aria-label="給這一隊的提醒" placeholder="例如：接發先喊再動" style={field} />
      <div style={{ ...small, marginTop: 10 }}>這裡排的只用在這次練習，不會改到比賽的陣容。</div>
      <button onClick={onRecord} style={{ ...plainBtn, marginTop: 10 }}>記這一隊的比賽</button>
    </div>
  );
}

export function SquadBar({ i, date, note, seeOnly, recording, onRecord, onFormal, onBack }) {
  return (
    <div className="no-print" style={{ ...card, marginBottom: 8, padding: 12 }}>
      <div className="flex items-center gap-2"><b style={{ flex: 1 }}>{date}練習・{squadName(i)}</b><button onClick={onBack} style={btn}>回到練習</button></div>
      {seeOnly ? (note && <div style={{ fontSize: 14, marginTop: 6 }}>提醒：{note}</div>) : <div style={{ ...hint, marginTop: 4 }}>這裡排的只給這次練習用，不會改到正式陣容。</div>}
      <div className="flex gap-2" style={{ marginTop: 8 }}>
        {recording ? <button onClick={onFormal} style={btn}>改用正式陣容</button> : <button onClick={onRecord} style={btn}>記這一隊的比賽</button>}
      </div>
    </div>
  );
}
