import { useState } from "react";
import { C, MODE_LABEL, MODE_TURN } from "../../foundation/constants.js";
import { arrange, fitOf, goalOf, holdTeams, isArranged, keepTeams, placeAt, rowsOf, secondTeam, setGoal, swapPeople } from "../../domain/practice/arrange.js";
import { dayOf, publish, pubState, squadName, squadsOn } from "../../domain/practice/squads.js";
import { helpText, isWaiting, jobTrouble, setJob, spotsOf, whatText } from "../../domain/practice/jobs.js";
import { ACCENT, act, btn, card, field, hint, link, note as small, plainBtn, SOFT, sub } from "../theme.js";

const FULL = 6;
const GOALS = [["game", "練比賽"], ["fun", "打開心"]];
const plain = { border: "none", background: "none", fontFamily: "inherit", color: C.ink, cursor: "pointer", minHeight: 44, padding: "4px 8px", margin: "0 -8px", borderRadius: 8, textAlign: "left", fontSize: 20, lineHeight: 1.25 };
const grey = { fontSize: 15, color: C.muted };
const quick = { ...link, fontSize: 16, fontWeight: 700, minHeight: 44 };

export function SquadPanel({ practice: stored, roster, date, lineup, manage, levelOf = () => 0, onPractice, onLineup, onJob = () => {}, onSent = () => {}, stampOf = () => null }) {
  const [sel, setSel] = useState(null);
  const hold = (p) => holdTeams(p, roster, date, lineup, levelOf);
  const saved = isArranged(stored, date);
  if (!manage && !saved) return <div style={small}>還在排。</div>;
  const practice = saved ? stored : hold(stored);
  const goal = goalOf(practice, date);
  const { teams, record, learn, help } = squadsOn(practice, roster, date);
  const nameOf = (id) => (roster.find((e) => e.id === id) || {}).name || "？";
  const seated = teams.flatMap((t) => [...t.lineup.court, t.lineup.liberoId]).filter(Boolean);
  const learnText = (x) => {
    const t = teams[x.team];
    const spot = t && (spotsOf(t, roster).find((y) => y.id === x.who) || {}).spot;
    return `學${spot || "站位"}，看${squadName(x.team)}的${nameOf(x.who)}${x.sub ? `，等一下換${nameOf(x.sub)}` : "，整場在場下"}`;
  };
  const jobs = Object.fromEntries([
    ...learn.map((x) => [x.id, { x, tag: "學習", text: learnText(x) }]),
    ...help.map((x) => [x.id, { x, tag: x.do === "ball" ? "練球" : "幫忙練陣型", text: helpText(x) }]),
    ...record.filter((r) => !isWaiting(r)).map((x) => [x.id, { x, tag: "記錄", text: x.what ? `記${squadName(x.team)}，${whatText(x.what)}` : x.note }]),
  ]);
  const off = [...new Set([...teams.flatMap((t) => t.ids.filter((id) => !seated.includes(id))), ...record.filter(isWaiting).map((r) => r.id), ...Object.keys(jobs)])];
  const waiting = off.filter((id) => !jobs[id]);
  const picked = [...seated, ...off].includes(sel) ? sel : null;
  const away = teams.flatMap((t) => t.away);
  const gaps = teams.some((t) => t.lineup.court.some((id) => !id));
  const people = seated.length + off.length;
  const turns = goal === "game" && teams[0] && teams[0].lineup.mode === MODE_TURN;
  const state = saved ? pubState(practice, roster, date) : "none";
  const save = (fn) => { onPractice((p) => fn(hold(p))); setSel(null); };
  const edit = (ids, fn) => save((p) => ids.reduce((q, id) => setJob(q, date, id, null), keepTeams(p, date, fn(dayOf(p, date).teams), goal)));
  const tap = (id) => {
    if (!picked || (off.includes(picked) && off.includes(id)) || picked === id) { setSel(picked === id ? null : id); return; }
    edit([id, picked].filter((x) => off.includes(x)), (ts) => swapPeople(ts, picked, id));
  };
  const person = (id, tag) => {
    const bad = jobs[id] && jobTrouble(jobs[id].x, teams, nameOf);
    return (
      <button key={id} disabled={!manage} aria-pressed={picked === id} onClick={() => tap(id)} style={{ ...plain, ...(picked === id ? { background: SOFT, fontWeight: 700 } : {}) }}>
        {nameOf(id)}{(tag || jobs[id]) && <span style={{ ...grey, ...(tag ? { marginLeft: 6 } : { display: "block" }), ...(bad ? { color: C.red } : {}) }}>{bad ? "要重選" : tag || jobs[id].tag}</span>}
      </button>
    );
  };
  const cell = (i, spot) => ({ id, z }) => (id ? person(id, goal === "fun" ? spot : "") : (
    <button key={`gap${z}`} disabled={!manage || !picked} aria-label={`${squadName(i)}${spot}空位`} onClick={() => edit([picked], (ts) => placeAt(ts, picked, i, z))} style={{ ...plain, fontSize: 16, color: picked ? ACCENT : z === "libero" ? C.muted : C.red }}>{picked ? "放這裡" : z === "libero" ? "沒有" : "缺人"}</button>
  ));
  const job = picked && jobs[picked];
  const assist = () => (teams.length === 1 ? save((p) => setJob(p, date, picked, { do: "form", team: 0 })) : toJob("form"));
  const toJob = (kind) => { onPractice(hold); onJob(kind, [picked]); };
  if (!people) return <div style={small}>{roster.some((e) => e.name) ? "這次沒有人會來。" : "先到「球員」加名字。"}</div>;
  return (
    <>
      <div role="group" aria-label="這次為了什麼" className="flex" style={{ gap: 26, marginBottom: 10 }}>
        {GOALS.map(([k, l]) => (
          <button key={k} disabled={!manage} aria-pressed={goal === k} onClick={() => save((p) => setGoal(p, roster, date, lineup, k, levelOf))}
            style={{ ...plain, margin: 0, padding: "4px 0", fontSize: 24, borderRadius: 0, borderBottom: `3px solid ${goal === k ? ACCENT : "transparent"}`, ...(goal === k ? { fontWeight: 700 } : { color: C.muted }) }}>{l}</button>
        ))}
      </div>
      <div style={goal === "fun" ? { display: "grid", gridTemplateColumns: `repeat(${teams.length}, minmax(0, 1fr))`, gap: 12 } : {}}>
        {teams.map((t, i) => (
          <div key={i} role="group" aria-label={squadName(i)}>
            {teams.length > 1 && <div style={{ ...grey, fontSize: 16, marginTop: i && goal === "game" ? 14 : 4 }}>{squadName(i)}</div>}
            {rowsOf(t).map(({ spot, cells }) => (goal === "fun" ? (
              <div key={spot} style={{ display: "grid", justifyItems: "start", gap: 2 }}>{cells.filter((c) => c.id || c.z !== "libero").map(cell(i, spot))}</div>
            ) : (
              <div key={spot} style={{ display: "grid", gridTemplateColumns: spot ? "68px 1fr 1fr" : "1fr 1fr 1fr", alignItems: "center", justifyItems: "start", padding: "5px 0", maxWidth: 360 }}>
                {spot && <span style={{ ...grey, fontSize: 17 }}>{spot}</span>}{cells.map(cell(i, spot))}
              </div>
            )))}
            {t.note && <div style={small}>提醒：{t.note}</div>}
            <button onClick={() => { onPractice(hold); onLineup(i); }} disabled={!manage} aria-label={`${squadName(i)}看站位`} style={{ ...link, minHeight: 44, lineHeight: 1.35 }}>{MODE_LABEL[t.lineup.mode] || "還沒選陣形"}，看站位</button>
            {stampOf(i) && <div style={{ color: C.muted, fontSize: 12 }}>{stampOf(i)}</div>}
          </div>
        ))}
      </div>
      {turns && <div style={small}>{roster.some((e) => fitOf(e, "舉球") >= 1) ? "會舉球的不到兩個人，先排輪舉。" : "還不知道誰會舉球，先排輪舉。到「球員」點人，勾會打的位置，就會照位置排。"}</div>}
      {away.length > 0 && <div role="alert" style={{ color: C.red, fontSize: 15, fontWeight: 700 }}>{away.map(nameOf).join("、")}請假了。點要補的人，再點「放這裡」。</div>}
      {manage && saved && (gaps || away.length > 0) && waiting.length > 0 && <button onClick={() => save((p) => keepTeams(p, date, arrange(p, roster, date, lineup, goal, levelOf), goal))} style={quick}>重新排一次</button>}
      {off.length > 0 && (
        <div role="group" aria-label="還沒上場" style={{ borderTop: `1px solid ${C.edge}`, marginTop: 12, paddingTop: 8 }}>
          <div className="flex items-center justify-between" style={{ minHeight: 44 }}>
            <span style={{ ...grey, fontSize: 16 }}>還沒上場</span>
            {manage && goal === "game" && teams.length === 1 && waiting.length >= FULL && !picked && <button onClick={() => save((p) => keepTeams(p, date, [...dayOf(p, date).teams, secondTeam(roster, dayOf(p, date).teams, waiting, levelOf)], goal))} style={{ ...link, minHeight: 44 }}>湊第 2 隊</button>}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(76px, 1fr))", justifyItems: "start", alignItems: "start", rowGap: 4 }}>{off.map((id) => person(id))}</div>
        </div>
      )}
      {manage && goal === "game" && teams.length > 1 && !picked && <button onClick={() => save((p) => keepTeams(p, date, dayOf(p, date).teams.slice(0, -1), goal))} style={link}>不要第 {teams.length} 隊了</button>}
      {manage && (
        <div role="group" aria-label="下一步" style={{ position: "sticky", bottom: "calc(66px + env(safe-area-inset-bottom))", zIndex: 30, background: picked ? "#F3F6F9" : C.panel, borderTop: picked ? `1px solid ${C.edge}` : "none", margin: "14px -16px -16px", padding: picked ? "12px 16px" : "8px 16px 16px", borderRadius: "0 0 14px 14px" }}>
          {picked ? (
            <>
              {job && <div style={{ fontSize: 16 }}>{nameOf(picked)}：{jobTrouble(job.x, teams, nameOf) || job.text}</div>}
              <div style={{ fontSize: 17 }}>再點一個{off.includes(picked) ? "場上的" : ""}人，就跟{nameOf(picked)}對調。</div>
              {off.includes(picked) && (
                <div className="flex flex-wrap" style={{ columnGap: 24 }}>
                  <button onClick={() => toJob("learn")} style={quick}>學習</button>
                  <button onClick={() => toJob("record")} style={quick}>記錄</button>
                  <button onClick={assist} style={quick}>幫忙練陣型</button>
                  {job && <button onClick={() => save((p) => setJob(p, date, picked, null))} style={{ ...quick, color: C.muted }}>先不安排</button>}
                </div>
              )}
            </>
          ) : (
            <button disabled={state === "same"} onClick={() => { save((p) => publish(p, roster, date)); onSent(); }} style={{ ...act, opacity: state === "same" ? 0.5 : 1 }}>{state === "same" ? "發給大家了" : state === "changed" ? "再發一次給大家" : "發給大家"}</button>
          )}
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
