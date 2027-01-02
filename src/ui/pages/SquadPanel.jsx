import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { adviceOf, arrangeWith, changeMode, fillGaps, gapsOn, goalOf, holdTeams, isArranged, keepByHand, keepTeams, mustOn, placeAt, planOn, secondSay, secondTeam, setGoal, shakyOf, swapPeople, turnSquad } from "../../domain/practice/arrange.js";
import { dayOf, drillsOf, publish, pubState, sameNote, squadName, squadsOn } from "../../domain/practice/squads.js";
import { helpText, isWaiting, jobTrouble, setJob, spotsOf, whatText } from "../../domain/practice/jobs.js";
import { picksOn } from "../../domain/practice/picks.js";
import { reasonOf } from "../../domain/practice/reason.js";
import { byFit, canFill, canPlay, tagOf } from "../../domain/practice/positions.js";
import { roleOfSeat } from "../../domain/team/seats.js";
import { CourtBox, CourtTools, ModeSelect } from "../components/CourtBox.jsx";
import { DragArea } from "../components/DragArea.jsx";
import { SendButton } from "../components/SendButton.jsx";
import { PickFirst } from "./PickFirst.jsx";
import { ACCENT, act, btn, card, field, GRAB, held, hint, link, note as small, plainBtn, SOFT, sub, target } from "../theme.js";

const FULL = 6;
const Why = ({ lines }) => {
  const [open, setOpen] = useState(false);
  const list = lines.filter(Boolean);
  return list.length > 0 && (
    <div>
      <button aria-expanded={open} onClick={() => setOpen(!open)} style={{ ...link, minHeight: 44 }}>為什麼這樣排</button>
      {open && list.map((x) => <div key={x} style={small}>{x}</div>)}
    </div>
  );
};
const NO_SERVING = { scoreOf: () => 0, sayOf: () => null };
const GOALS = [["game", "練比賽"], ["fun", "打開心"]];
const plain = { border: "none", background: "none", fontFamily: "inherit", color: C.ink, cursor: "pointer", minHeight: 44, padding: "4px 8px", margin: "0 -8px", borderRadius: 8, textAlign: "left", fontSize: 20, lineHeight: 1.25 };
const GoalTabs = ({ goal, manage, onGoal }) => (
  <div role="group" aria-label="這次為了什麼" className="flex" style={{ gap: 26, marginBottom: 10 }}>
    {GOALS.map(([k, l]) => (
      <button key={k} disabled={!manage} aria-pressed={goal === k} onClick={() => onGoal(k)}
        style={{ ...plain, margin: 0, padding: "4px 0", fontSize: 24, borderRadius: 0, borderBottom: `3px solid ${goal === k ? ACCENT : "transparent"}`, ...(goal === k ? { fontWeight: 700 } : { color: C.muted }) }}>{l}</button>
    ))}
  </div>
);
const grey = { fontSize: 15, color: C.muted };
const keyOf = (i) => (id, z) => (id ? `id:${id}` : `seat:${i}:${z}`);
const lookOf = (id, drag) => (!drag ? {} : drag.key === `id:${id}` ? held : drag.over === `id:${id}` ? target : {});
const idIn = (key) => (key.startsWith("id:") ? key.slice(3) : null);
const quick = { ...link, fontSize: 16, fontWeight: 700, minHeight: 44 };

export function SquadPanel({ practice: stored, roster, date, lineup, manage, levelOf = () => 0, serving = NO_SERVING, values = null, missOf = () => ({ part: 0, total: 0 }), lateOf = missOf, onPractice, onLineup, onJob = () => {}, onSent = () => {}, onDrills = () => {}, stampOf = () => null, newsOf = () => "" }) {
  const [sel, setSel] = useState(null);
  const [more, setMore] = useState([]);
  const [asking, setAsking] = useState(false);
  const { scoreOf, sayOf } = serving;
  const hold = (p) => holdTeams(p, roster, date, lineup, levelOf, scoreOf, values);
  const saved = isArranged(stored, date);
  if (!manage && !saved) return <div style={small}>還在排。</div>;
  const pickGoal = (k) => {
    setSel(null);
    setMore([]);
    setAsking(k === "game" && saved && goalOf(stored, date) !== "game" && !(dayOf(stored, date).kept || {}).game);
    if (k !== "game" || (saved && ((dayOf(stored, date).kept || {}).game || goalOf(stored, date) === "game"))) onPractice((p) => setGoal(p, roster, date, lineup, k, levelOf, scoreOf, values));
  };
  const plan = manage && (asking || !saved) ? planOn(stored, roster, date, lineup) : null;
  if (plan && plan.people.length) {
    const used = saved && goalOf(stored, date) === "game" ? dayOf(stored, date).teams[0].lineup.mode : plan.mode;
    return (
      <>
        <GoalTabs goal="game" manage onGoal={pickGoal} />
        <PickFirst people={plan.people} start={mustOn(stored, date)} mode={used} onCancel={saved ? () => setAsking(false) : null}
          onDone={(pick) => { onPractice((p) => arrangeWith(p, roster, date, lineup, pick, levelOf, scoreOf, values)); setAsking(false); window.scrollTo(0, 0); }} />
      </>
    );
  }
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
    ...help.map((x) => [x.id, { x, tag: x.do === "ball" ? "在旁邊練球" : "幫忙練陣型", text: helpText(x) }]),
    ...record.filter((r) => !isWaiting(r)).map((x) => [x.id, { x, tag: "記錄", text: x.what ? `記${squadName(x.team)}，${whatText(x.what)}` : x.note }]),
  ]);
  const off = [...new Set([...teams.flatMap((t) => t.ids.filter((id) => !seated.includes(id))), ...record.filter(isWaiting).map((r) => r.id), ...Object.keys(jobs)])];
  const waiting = off.filter((id) => !jobs[id]);
  const picked = [...seated, ...off].includes(sel) ? sel : null;
  const gap = sel && sel.z !== undefined ? sel : null;
  const group = picked && waiting.includes(picked) ? [picked, ...more.filter((id) => id !== picked && waiting.includes(id))] : picked ? [picked] : [];
  const many = group.length > 1;
  const spot = gap ? (gap.z === "libero" ? "自由" : roleOfSeat((teams[gap.i] || { lineup: {} }).lineup, gap.z))
    : teams.map((t) => (t.lineup.liberoId === picked ? "自由" : t.lineup.court.includes(picked) ? roleOfSeat(t.lineup, t.lineup.court.indexOf(picked)) : "")).find(Boolean) || "";
  const wanted = (picked && seated.includes(picked)) || gap ? spot : "";
  const who = (id) => roster.find((e) => e.id === id) || {};
  const shown = wanted ? byFit(off.map(who), wanted).map((e) => e.id) : off;
  const fits = wanted && shown.some((id) => canPlay(who(id), wanted));
  const away = teams.flatMap((t) => t.away);
  const picks = picksOn(practice, date);
  const wish = (id) => !jobs[id] && waiting.includes(id) && picks[id] && { learn: "自己選：學習", ball: "自己選：練球", record: "自己選：記錄" }[picks[id].do];
  const holes = manage ? gapsOn(practice, roster, date) : [];
  const must = manage && goal === "game" ? mustOn(practice, date).filter((id) => seated.includes(id)) : [];
  const shaky = must.length && teams[0] ? shakyOf(teams[0].lineup, must, lateOf) : null;
  const odd = teams.flatMap((t) => t.lineup.court.flatMap((id, z) => (must.includes(id) && roleOfSeat(t.lineup, z) && !canFill(who(id), roleOfSeat(t.lineup, z)) ? [`${nameOf(id)}還沒勾會打${roleOfSeat(t.lineup, z)}，先放這裡，可以拖去換。`] : [])));
  const people = seated.length + off.length;
  const advice = manage && goal === "game" && teams[0] ? adviceOf(planOn(practice, roster, date, lineup), teams[0].lineup, missOf) : null;
  const opener = ({ court }) => (manage && court[0] && sayOf(court[0]) && court.every((id) => !id || scoreOf(id) <= scoreOf(court[0])) ? `${nameOf(court[0])}先發球：${sayOf(court[0])}。` : null);
  const reason = manage && goal === "game" && values && teams[0] ? reasonOf(teams[0], [...off, ...teams.slice(1).flatMap((t) => seated.filter((id) => t.ids.includes(id)))].map(who), roster, values, must) : null;
  const together = sameNote(teams);
  const sayOfMode = (t) => (manage && goal === "game" ? secondSay([...t.ids.filter((id) => seated.includes(id)), ...waiting].map(who), teams[0].lineup.mode, t.lineup) : null);
  const state = saved ? pubState(practice, roster, date) : "none";
  const save = (fn) => { onPractice((p) => fn(hold(p))); setSel(null); setMore([]); };
  const edit = (ids, fn) => save((p) => ids.reduce((q, id) => setJob(q, date, id, null), keepByHand(p, date, fn(dayOf(p, date).teams), goal)));
  const tap = (id) => {
    if (gap) { edit([id].filter((x) => off.includes(x)), (ts) => placeAt(ts, id, gap.i, gap.z)); return; }
    if (picked && waiting.includes(picked) && waiting.includes(id)) {
      const rest = group.includes(id) ? group.filter((x) => x !== id) : [...group, id];
      setSel(rest[0] || null);
      setMore(rest.slice(1));
      return;
    }
    if (many) { setMore([]); setSel(id); return; }
    if (!picked || (off.includes(picked) && off.includes(id)) || picked === id) { setSel(picked === id ? null : id); return; }
    edit([id, picked].filter((x) => off.includes(x)), (ts) => swapPeople(ts, picked, id));
  };
  const drop = (from, to) => {
    const [a, b] = [idIn(from), idIn(to)];
    if (b && off.includes(a) && off.includes(b)) return;
    const [, i, z] = to.split(":");
    edit([a, b].filter((x) => off.includes(x)), (ts) => (b ? swapPeople(ts, a, b) : placeAt(ts, a, Number(i), z === "libero" ? z : Number(z))));
  };
  const person = (id, drag) => {
    const bad = jobs[id] && jobTrouble(jobs[id].x, teams, nameOf);
    return (
      <button key={id} data-drag={keyOf(0)(id)} disabled={!manage} aria-pressed={group.includes(id)} aria-label={[nameOf(id), ...(jobs[id] ? [bad ? "要重選" : jobs[id].tag] : [])].join(" ")} aria-description={tagOf(who(id))} onClick={() => tap(id)} style={{ ...plain, ...(manage ? GRAB : {}), ...(group.includes(id) ? { background: SOFT, fontWeight: 700 } : {}), ...lookOf(id, drag) }}>
        {nameOf(id)}{tagOf(who(id)) && <span style={{ ...grey, display: "block", fontSize: 14, fontWeight: 400, ...(wanted && canFill(who(id), wanted) ? { color: ACCENT } : {}) }}>{tagOf(who(id), wanted)}</span>}{jobs[id] && <span style={{ ...grey, display: "block", ...(bad ? { color: C.red } : {}) }}>{bad ? "要重選" : jobs[id].tag}</span>}{wish(id) && <span style={{ ...grey, display: "block", fontSize: 14, fontWeight: 400 }}>{wish(id)}</span>}
      </button>
    );
  };
  const shape = (fn) => save((p) => keepTeams(p, date, fn(dayOf(p, date).teams), goal));
  const open = (i, k) => { onPractice(hold); onLineup(i, k); };
  const job = picked && jobs[picked];
  const assist = () => (teams.length === 1 ? save((p) => group.reduce((q, id) => setJob(q, date, id, { do: "form", team: 0 }), p)) : toJob("form"));
  const toJob = (kind) => { onPractice(hold); onJob(kind, group); };
  if (!people) return <div style={small}>{roster.some((e) => e.name) ? "這次沒有人會來。" : "先到「球員」加名字。"}</div>;
  return (
    <DragArea active={manage} canStart={(key) => !!idIn(key)} onDrop={drop} textOf={(key) => nameOf(idIn(key))}>{(drag) => (<>
      <GoalTabs goal={goal} manage={manage} onGoal={pickGoal} />
      {away.length > 0 && <div role="alert" style={{ color: C.red, fontSize: 16, fontWeight: 700, marginBottom: 10 }}>{away.map(nameOf).join("、")}請假了。{waiting.length > 0 && "可以自己點人補，也可以讓系統補。"}</div>}
      {teams.map((t, i) => (
        <div key={i} role="group" aria-label={squadName(i)} style={i ? { borderTop: `1px solid ${C.edge}`, marginTop: 10, paddingTop: 12 } : {}}>
          {teams.length > 1 && <b style={{ display: "block", fontSize: 18 }}>{squadName(i)}</b>}
          <ModeSelect mode={t.lineup.mode} disabled={!manage} onMode={(k) => shape((ts) => changeMode(ts, i, k, roster, levelOf, scoreOf, goal === "game" ? values : null))} />
          {(i === 0 ? advice : sayOfMode(t)) && <div role="note" style={{ ...small, margin: "-4px 0 10px" }}>{i === 0 ? advice : sayOfMode(t)}</div>}
          <CourtBox lineup={t.lineup} nameOf={nameOf} picked={picked} gap={gap && gap.i === i ? gap.z : null} keyOf={manage ? keyOf(i) : null} drag={drag} tagFor={(id) => tagOf(who(id))} kept={must}
            onTap={manage ? tap : null} onGap={manage ? (z) => (picked ? edit([picked].filter((x) => off.includes(x)), (ts) => placeAt(ts, picked, i, z)) : setSel(gap && gap.i === i && gap.z === z ? null : { i, z })) : null} />
          {i === 0 && manage && goal === "game" && (
            <div className="flex items-center" style={{ gap: 8, minHeight: 44 }}>
              {must.length > 0 && <><span aria-hidden="true" style={{ width: 18, height: 18, flexShrink: 0, borderRadius: 5, background: SOFT, border: `1px solid ${ACCENT}55` }} /><span style={{ ...small, flex: 1 }}>你點的人，系統不會換掉</span></>}
              <button onClick={() => { setSel(null); setMore([]); setAsking(true); window.scrollTo(0, 0); }} style={{ ...link, minHeight: 44 }}>{must.length ? "改我點的人" : "先點一定要上的人"}</button>
            </div>
          )}
          {i === 0 && shaky && <div role="note" style={{ background: C.paper, borderRadius: 10, padding: "10px 12px", margin: "8px 0", fontSize: 16 }}>{nameOf(shaky.id)}最近 {shaky.games} 場接發比較不穩，要不要換你決定。</div>}
          {i === 0 && odd.map((x) => <div key={x} role="note" style={small}>{x}</div>)}
          {i === 0 && manage && <div style={small}>按住名字拖到另一格，兩個人就交換。</div>}
          <Why lines={[i === 0 && reason, opener(t.lineup)]} />
          {manage && <CourtTools lineup={t.lineup} onTurn={(step) => shape((ts) => turnSquad(ts, i, step))} onSwap={(a, b) => shape((ts) => swapPeople(ts, a, b))} onSheet={() => open(i, "sheet")} onMore={() => open(i, "setup")} news={saved ? newsOf(t.lineup, i) : ""} onNews={() => open(i, "moves")} />}
          {t.note && !together && <div style={small}>提醒：{t.note}</div>}
          {stampOf(i) && <div style={{ color: C.muted, fontSize: 12 }}>{stampOf(i)}</div>}
        </div>
      ))}
      {together && <div style={{ ...small, borderTop: `1px solid ${C.edge}`, marginTop: 10, paddingTop: 10 }}>每一隊的提醒：{together}</div>}
      {off.length > 0 && (
        <div role="group" aria-label="還沒上場" style={{ borderTop: `1px solid ${C.edge}`, marginTop: 12, paddingTop: 8 }}>
          <div className="flex items-center justify-between" style={{ minHeight: 44 }}>
            <span style={{ ...grey, fontSize: 16 }}>還沒上場{wanted && (fits ? `，會打${wanted}的在前面` : `，沒有人會打${wanted}`)}</span>
            {manage && goal === "game" && teams.length === 1 && waiting.length >= FULL && !picked && <button onClick={() => save((p) => keepTeams(p, date, [...dayOf(p, date).teams, secondTeam(roster, dayOf(p, date).teams, waiting, levelOf, scoreOf, values)], goal))} style={{ ...link, minHeight: 44 }}>湊第 2 隊</button>}
          </div>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fill, minmax(76px, 1fr))", justifyItems: "start", alignItems: "start", rowGap: 4 }}>{shown.map((id) => person(id, drag))}</div>
        </div>
      )}
      {manage && goal === "game" && teams.length > 1 && !picked && <button onClick={() => save((p) => keepByHand(p, date, dayOf(p, date).teams.slice(0, -1), goal))} style={link}>不要第 {teams.length} 隊了</button>}
      {manage && (
        <div role="group" aria-label="下一步" style={{ position: sel ? "sticky" : "static", bottom: "calc(66px + env(safe-area-inset-bottom))", zIndex: 30, background: sel ? "#F3F6F9" : C.panel, borderTop: sel ? `1px solid ${C.edge}` : "none", margin: "14px -16px -16px", padding: sel ? "12px 16px" : "8px 16px 16px", borderRadius: "0 0 14px 14px" }}>
          {picked ? (
            <>
              {job && <div style={{ fontSize: 16 }}>{nameOf(picked)}：{jobTrouble(job.x, teams, nameOf) || job.text}</div>}
              <div style={{ fontSize: 17 }}>{many ? `選了 ${group.length} 個人：${group.map(nameOf).join("、")}` : `再點一個${off.includes(picked) ? "場上的" : ""}人，就跟${nameOf(picked)}對調。`}</div>
              {!many && waiting.length > 1 && waiting.includes(picked) && <div style={small}>要一起安排，就再點其他還沒上場的人。</div>}
              {off.includes(picked) && (
                <div className="flex flex-wrap" style={{ columnGap: 24 }}>
                  <button onClick={() => toJob("learn")} style={quick}>學習</button>
                  <button onClick={() => toJob("record")} style={quick}>記錄</button>
                  <button onClick={assist} style={quick}>幫忙練陣型</button>
                  {job && <button onClick={() => save((p) => setJob(p, date, picked, null))} style={{ ...quick, color: C.muted }}>先不安排</button>}
                </div>
              )}
            </>
          ) : gap ? <div style={{ fontSize: 17 }}>點一個名字，就排進這一格。</div> : holes.length > 0 && waiting.length > 0 ? (
            <button onClick={() => save((p) => fillGaps(p, roster, date, levelOf, goal === "game" ? values : null))} style={act}>{holes.length > 1 ? `讓系統補這 ${holes.length} 格` : "讓系統補這一格"}</button>
          ) : (
            <SendButton done={state === "same"} ask={!practice.pubs[date] && !drillsOf(practice, date).length} onDrills={() => { onPractice(hold); onDrills(); }} onSend={() => { save((p) => publish(p, roster, date)); onSent(); }}>{state === "same" ? "發給大家了" : state === "changed" ? "再發一次給大家" : "發給大家"}</SendButton>
          )}
        </div>
      )}
    </>)}</DragArea>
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
