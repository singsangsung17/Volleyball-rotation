import { useEffect, useRef, useState } from "react";
import { dateOf } from "../../domain/match/game.js";
import { WEEK, practiceOf, awayOn, comingDates, countLeft, dayText, daysTo, lastLeave, leaveOf, nextGameOf, pastDates, weekdayOf } from "../../domain/practice/practice.js";
import { drillsOf, FOCUS, lostOn, readyOn, showManagers, pubState, pubText, publish, squadName, squadsOn } from "../../domain/practice/squads.js";
import { powerAt } from "../../domain/practice/arrange.js";
import { isWaiting, setJob } from "../../domain/practice/jobs.js";
import { chooseRecord, comesOn, dropPick, flipLeave, openSlots, picksOn, recordersOf, setPick, sideOf, withHelpers, withPicks } from "../../domain/practice/picks.js";
import { POSITIONS } from "../../domain/team/ability.js";
import { TALLY_ITEMS, countOn } from "../../domain/practice/tally.js";
import { teamOn } from "../../domain/practice/rank.js";
import { BackHead } from "../components/BackHead.jsx";
import { Row } from "../components/Row.jsx";
import { SendButton } from "../components/SendButton.jsx";
import { Count, Drills, PlanEditor, TallyForm, WeekPick, WhoComes } from "./PracticeParts.jsx";
import { JobPanel } from "./JobPanel.jsx";
import { PairPick } from "./PairPick.jsx";
import { PubPanel } from "./PubPanel.jsx";
import { AssignRecord, HelperAsk, SideList } from "./SidePick.jsx";
import { SquadPanel } from "./SquadPanel.jsx";
import { C } from "../../foundation/constants.js";
import { act, choose, field, flat, link, note, plainBtn } from "../theme.js";

const stampText = (x, today) => {
  if (!x) return null;
  const day = dateOf(x.at);
  const when = day === today ? new Date(x.at).toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit", hour12: false }) : dayText(day).split("（")[0];
  return `${x.name} ${when}`;
};

function DateStrip({ dates, date, today, label, onPick }) {
  const box = useRef(null);
  useEffect(() => {
    const el = box.current && box.current.querySelector("[aria-pressed=true]");
    if (el) box.current.scrollLeft = el.offsetLeft - box.current.offsetLeft - 4;
  }, [date, dates.length]);
  return (
    <div ref={box} role="group" aria-label="哪一次練習" className="flex" style={{ gap: 6, overflowX: "auto", paddingBottom: 6 }}>
      {dates.map((d) => {
        const n = daysTo(today, d);
        return (
          <button key={d} aria-pressed={d === date} aria-label={dayText(d)} onClick={() => onPick(d)} style={{ ...choose(d === date), flex: "1 0 62px", minHeight: 54, padding: "4px 2px" }}>
            <span style={{ display: "block", fontSize: 17 }}>{dayText(d).split("（")[0]}</span>
            <span style={{ display: "block", fontSize: 14, fontWeight: 400, ...(label(d) === "缺人" ? { color: C.red, fontWeight: 700 } : {}) }}>{label(d) || (n === 0 ? "今天" : n === 1 ? "明天" : n < 0 ? "練過了" : WEEK[weekdayOf(d)])}</span>
          </button>
        );
      })}
    </div>
  );
}

function Lost({ practice, roster, date, onFix }) {
  const lost = lostOn(practice, roster, date);
  const nameOf = (id) => roster.find((e) => e.id === id).name || "？";
  return (
    <div style={{ marginTop: 14 }}>
      <div role="alert" style={{ color: C.red, fontSize: 16, fontWeight: 700, lineHeight: 1.6 }}>
        {lost.map((x) => <div key={x.id}>{nameOf(x.id)}請假了，{squadName(x.team)}少 1 個{x.role || "人"}</div>)}
      </div>
      {practice.pubs[date] && <div style={note}>大家看到的還是原本的隊伍。補好人再發一次。</div>}
      <button onClick={onFix} style={{ ...act, marginTop: 8 }}>去補人</button>
    </div>
  );
}

function Publish({ practice, roster, date, me, onPractice, onManagers, onDrills }) {
  const [copied, setCopied] = useState(null);
  const state = pubState(practice, roster, date);
  const done = state === "same";
  const ready = readyOn(practice, date);
  const who = ready && (me && ready.id === me.id ? "你" : ready.name);
  const copy = async () => {
    const text = pubText(practice.pubs[date], date, roster);
    try { await navigator.clipboard.writeText(text); setCopied("ok"); } catch { setCopied(text); }
  };
  return (
    <div style={{ marginTop: 14 }}>
      {ready && !done && <b style={{ display: "block", fontSize: 16 }}>{who}排好了，學妹{state === "none" ? "還看不到" : "看到的還是舊的"}</b>}
      <div style={note}>{ready && !done ? "已經給管理層看了。沒問題就發給大家。" : state === "none" ? "學妹還看不到。" : done ? (me ? "已經發給大家了。" : "還沒有開「大家的連結」，學妹看不到。先複製文字貼到群組。") : "發出去以後又改過，大家看到的還是舊的。"}</div>
      {!done && <div style={{ marginTop: 8 }}><SendButton ask={!practice.pubs[date] && !drillsOf(practice, date).length} onDrills={onDrills} onSend={() => { setCopied(null); onPractice((p) => publish(p, roster, date)); }}>{state === "none" ? "發給大家" : "再發一次給大家"}</SendButton></div>}
      {!done && !ready && <button onClick={onManagers} style={{ ...link, minHeight: 44 }}>先給管理層看</button>}
      {practice.pubs[date] && <button onClick={copy} style={{ ...plainBtn, marginTop: 8 }}>{copied === "ok" ? "✓ 複製好了" : "複製文字貼到群組"}</button>}
      {copied && copied !== "ok" && <textarea readOnly rows={5} value={copied} aria-label="發給大家的文字" style={{ ...field, marginTop: 8 }} />}
    </div>
  );
}

const TITLES = { who: "誰會來", drills: "練什麼", squads: "分隊和站位", tally: "記顆數", side: "場邊的人" };

export function PracticePage({ team, games, me, start = null, at = null, lineup, levelOf, serving, values, missOf, lateOf, worth = null, onPractice, onGames, onLineup, onOpen, onRecord = () => {}, onTally, onBalls, onAnalysis, whoDid = () => null, newsOf, helpers = [], roundOn = () => null }) {
  const [today] = useState(() => dateOf());
  const practice = practiceOf(team);
  const { plan } = practice;
  const manage = !me || me.role === "captain";
  const helper = !!me && me.role === "helper";
  const member = !!me && (me.role === "member" || helper);
  const game = nextGameOf(games, team.id, today);
  const coming = comingDates(plan, today, game);
  const dates = member ? coming : [...pastDates(practice, today), ...coming];
  const [view, setView] = useState(at || (manage && !dates.length ? "first" : null));
  const [chosen, setChosen] = useState(start);
  const [peek, setPeek] = useState(false);
  const [job, setJobAt] = useState(null);
  const [from, setFrom] = useState(0);
  useEffect(() => { if (from && !job) window.scrollTo(0, from); }, [from, job]);
  const date = dates.includes(chosen) ? chosen : coming[0] || dates[dates.length - 1];
  const people = team.roster.filter((e) => e.name);
  const by = { id: me ? me.id : "me", name: me ? me.name : "" };
  const onLeave = (id, d, away) => onPractice((p) => flipLeave(p, id, d, away ? { ...by, own: !!me && (me.playerId === id || (helper && me.id === id)), at: Date.now() } : null, { ...by, at: Date.now() }));
  const onPlan = (fn) => onPractice((p) => ({ ...p, plan: fn(p.plan) }));
  const go = (v) => { setView(v); window.scrollTo(0, 0); };
  const top = <Count game={game} left={game ? countLeft(plan, today, game.date) : 0} />;

  if (manage && view === "first") {
    return (
      <div style={flat}>
        <div style={{ fontSize: 25, fontWeight: 800 }}>每週哪幾天練習？</div>
        <WeekPick plan={plan} onPlan={onPlan} />
        <div style={{ ...note, marginTop: 10 }}>選一次就好，之後會自動排出每次練習。臨時加練或停練，可以再改。</div>
        <button disabled={!plan.week.length} onClick={() => go(null)} style={{ ...act, marginTop: 20, opacity: plan.week.length ? 1 : 0.4 }}>好了</button>
        <button onClick={() => go("plan")} style={link}>沒有固定，一天一天加</button>
      </div>
    );
  }
  if (manage && view === "plan") return <div style={flat}><BackHead text="練習日" onBack={() => go(null)} /><PlanEditor plan={plan} today={today} dates={coming} onPlan={onPlan} /></div>;
  if (!date) {
    return (
      <div style={flat}>{top}<b style={{ fontSize: 18 }}>還沒有排練習日</b>
        {manage ? <button onClick={() => go("first")} style={{ ...act, marginTop: 12 }}>排練習日</button> : <div style={note}>管理員排好以後，會出現在這裡。</div>}
        
      </div>
    );
  }

  const strip = (label) => <DateStrip dates={dates} date={date} today={today} label={label} onPick={setChosen} />;
  const picks = picksOn(practice, date);
  const sentPub = practice.pubs[date] && practice.pubs[date].teams.length ? practice.pubs[date] : null;
  const full = withPicks(sentPub || { teams: [{ ids: [] }, { ids: [] }], record: [] }, picks);
  const nameOf = (id) => (withHelpers(team.roster, picks).find((e) => e.id === id) || helpers.find((e) => e.id === id) || {}).name || "？";
  const isHelper = (id) => !team.roster.some((e) => e.id === id);
  const choosePick = (id, pick) => onPractice((p) => setPick(p, date, id, { ...pick, ...(isHelper(id) ? { name: nameOf(id) === "？" && me ? me.name : nameOf(id) } : {}) }));
  const powerOf = (id, spot) => (POSITIONS[spot] && levelOf ? powerAt({ id }, spot, levelOf) : 0);
  const myRecord = recordersOf(full).find((r) => me && r.id === (helper ? me.id : me.playerId));
  const startRecord = (i, what) => { if (i === null) go("pair"); else onRecord(date, i, what); };
  if (view === "pair" && sentPub && sentPub.teams.length > 2) return <div style={flat}><BackHead text={`${dayText(date)}記錄`} onBack={() => go(null)} /><PairPick teams={sentPub.teams} r={myRecord || { side: 0, what: "all" }} round={roundOn(date)} onGo={(i, more) => onRecord(date, i, (myRecord || { what: "all" }).what, more)} /></div>;
  const pubbed = (id) => <PubPanel key={date} pub={practice.pubs[date]} roster={team.roster} picks={picks} powerOf={powerOf} onPick={id && date >= today ? (x) => choosePick(id, x) : null} playerId={id} away={!!(id && leaveOf(practice, id, date))} onOpen={(i, k) => onOpen(date, i, k)} onRecord={startRecord} />;
  if (peek) return <div style={flat}><BackHead text="大家看到的樣子" onBack={() => setPeek(false)} />{top}{strip(() => "")}{pubbed(me && me.playerId)}</div>;
  if (helper && view === "assign" && sentPub) return <div style={flat}><BackHead text="誰來記錄" onBack={() => go(null)} /><AssignRecord pub={full} me={me} nameOf={nameOf} onPick={choosePick} /></div>;
  if (helper) {
    const mine = picks[me.id];
    return (
      <div style={flat}>
        {top}{strip((d) => (comesOn(practice, me.id, d) === false ? "不會來" : ""))}
        <HelperAsk date={dayText(date)} id={me.id} comes={comesOn(practice, me.id, date)} pick={mine ? mine.do : ""} pub={full} ready={!!sentPub}
          onComes={(yes) => onLeave(me.id, date, !yes)} onDo={(k) => choosePick(me.id, k === "record" ? chooseRecord(full) : { do: k })} onAssign={() => go("assign")} onRecord={(r) => startRecord(r.team === undefined ? null : r.team, r.what, r)} />
        {pubbed(null)}
      </div>
    );
  }
  if (member) {
    const away = me.playerId && leaveOf(practice, me.playerId, date);
    return (
      <div style={flat}>
        {top}{strip((d) => (me.playerId && leaveOf(practice, me.playerId, d) ? "請假" : ""))}
        {sentPub && me.playerId && !away ? (
          <div className="flex items-center" style={{ fontSize: 16 }}><span style={{ flex: 1 }}>你這次會來</span><button onClick={() => onLeave(me.playerId, date, true)} style={{ ...link, minHeight: 44 }}>改成請假</button></div>
        ) : me.playerId ? (
          <div role="group" aria-label={`${dayText(date)}會不會來`} className="flex gap-2" style={{ marginTop: 8 }}>
            {[[false, "會來"], [true, "請假"]].map(([k, l]) => <button key={l} aria-pressed={!!away === k} onClick={() => onLeave(me.playerId, date, k)} style={{ ...choose(!!away === k), flex: 1, minHeight: 46, fontSize: 16 }}>{l}</button>)}
          </div>
        ) : <div style={{ ...note, marginTop: 8 }}>你的連結沒有對到名單上的人，請管理員從名單上點你的名字，產生新的連結。</div>}
        {!(sentPub && me.playerId && !away) && <div style={{ ...note, marginTop: 6 }}>之後的也可以先填。同學看不到誰請假，只有管理員和教練看得到。</div>}
        {pubbed(me.playerId)}
      </div>
    );
  }

  if (view === "squads" && manage && job) {
    return (
      <div style={flat}>
        <JobPanel key={job.ids[0]} practice={practice} roster={team.roster} date={date} ids={job.ids} kind={job.kind} start={job.way} onBack={() => setJobAt(null)}
          onDone={(x, ids, way) => {
            const rest = job.ids.filter((id) => !ids.includes(id));
            onPractice((p) => ids.reduce((q, id) => dropPick(setJob(q, date, id, x), date, id), p));
            setJobAt(rest.length ? { ...job, ids: rest, way } : null);
            window.scrollTo(0, 0);
          }} />
      </div>
    );
  }
  const helperText = (id) => {
    const comes = comesOn(practice, id, date);
    return comes === false ? "不會來" : comes === null ? "還沒回" : { rest: "會來，想休息", record: "會來，幫忙記錄" }[(picks[id] || {}).do] || "會來";
  };
  if (TITLES[view] && (view !== "side" || sentPub)) {
    const roster = people.filter((e) => !leaveOf(practice, e.id, date) || TALLY_ITEMS.some(([k]) => countOn([e], date, k)));
    return (
      <div style={flat}>
        <BackHead text={`${dayText(date)}${TITLES[view]}`} onBack={() => go(null)} />
        {view === "who" && <WhoComes practice={practice} people={people} date={date} lineup={lineup} manage={manage} mayFlip={(id) => manage || me.playerId === id} onLeave={onLeave} />}
        {view === "drills" && <Drills worth={worth} practice={practice} people={people.filter((e) => !leaveOf(practice, e.id, date))} date={date} lineup={lineup} manage={manage} onPractice={onPractice} />}
        {view === "squads" && <SquadPanel key={date} newsOf={newsOf} practice={practice} roster={team.roster} date={date} lineup={lineup} levelOf={levelOf} serving={serving} values={values} missOf={missOf} lateOf={lateOf} manage={manage} stampOf={(i) => stampText(whoDid([`squad${i + 1}@${date}`]), today)} onPractice={onPractice} onSent={() => go(null)} onDrills={() => go("drills")} onLineup={(i, k) => onLineup(date, i, k)} onJob={(kind, ids) => { setFrom(window.scrollY); setJobAt({ kind, ids }); window.scrollTo(0, 0); }} />}
        {view === "side" && sentPub && <SideList pub={full} nameOf={nameOf} manage={manage && date >= today} isAway={(id) => !!leaveOf(practice, id, date)} onPick={choosePick}
          helpers={helpers.map((h) => ({ ...h, text: helperText(h.id) }))} />}
        {view === "tally" && <TallyForm people={roster} date={date} manage={manage} onTally={onTally} onBalls={onBalls} onSee={onAnalysis} />}
        {manage && date >= today && view === "who" && <button onClick={() => go("drills")} style={{ ...act, marginTop: 24 }}>下一步：練什麼</button>}
        {manage && date >= today && view === "drills" && <button disabled={!drillsOf(practice, date).length} onClick={() => { onPractice((p) => publish(p, team.roster, date)); go(null); }} style={{ ...act, marginTop: 24, opacity: drillsOf(practice, date).length ? 1 : 0.4 }}>{practice.pubs[date] ? "再發一次給大家" : "發給大家"}</button>}
      </div>
    );
  }

  const away = awayOn(practice, people, date);
  const drills = drillsOf(practice, date).filter((d) => d.name !== FOCUS);
  const written = drillsOf(practice, date).length > 0;
  const { teams, record, learn, help } = squadsOn(practice, team.roster, date);
  const waiting = record.filter(isWaiting).length;
  const others = [["學習", learn.length], ["練球", help.filter((x) => x.do === "ball").length], ["幫忙練陣型", help.filter((x) => x.do === "form").length], ["記錄", record.length - waiting], ["還沒上場", waiting]].filter(([, n]) => n);
  const counted = TALLY_ITEMS.map(([k, l, good]) => [k === "serve" ? `${l}進` : `${l}${good}`, teamOn(people, date, k)]).filter(([, x]) => x);
  const lostAt = (d) => manage && d >= today && lostOn(practice, team.roster, d).length > 0;
  const asked = written || teams.length > 0 || people.some((e) => { const x = leaveOf(practice, e.id, date); return x && !x.own; });
  const todo = manage && date >= today ? [[asked, "who", "登記請假"], [written, "drills", "寫練什麼"], [teams.length, "squads", "分隊和站位"]].filter(([ok]) => !ok).map(([, k, l]) => [k, l]) : [];
  const main = date < today ? (counted.length ? null : ["tally", "記這次的顆數"]) : !written && !teams.length && !practice.pubs[date] ? todo[0] : null;
  const sent = !main && date >= today && !teams.length && pubState(practice, team.roster, date) === "same";
  const spare = openSlots(full);
  const side = sideOf(full, (id) => !!leaveOf(practice, id, date));
  const sideText = [spare.lack ? <b key="lack" style={{ color: C.red }}>還缺 {spare.lack} 個人記錄</b> : "記錄的人夠了", side.waiting.length ? `，${side.waiting.length} 人還沒選` : ""];
  const here = helpers.filter((h) => comesOn(practice, h.id, date));
  const empty = teams.reduce((n, t) => n + t.lineup.court.filter((id) => !id).length, 0);
  return (
    <div style={flat}>
      {top}{strip((d) => (lostAt(d) ? "缺人" : ""))}
      {todo.length > 0 && <div style={{ margin: "14px 0 4px" }}><div style={{ fontSize: 22, fontWeight: 800 }}>{dayText(date)}還有 {todo.length} 件沒弄</div><div style={{ fontSize: 16, marginTop: 2 }}>{todo.map(([, l]) => l).join("、")}</div></div>}
      <Row name="誰會來" text={`${away.length ? `${away.map((e) => e.name).join("、")}請假` : todo.some(([k]) => k === "who") ? "還沒有人登記請假" : "沒有人請假"}${here.length ? `，球經${here.map((h) => h.name).join("、")}會來` : ""}`} right={`${people.length - away.length} 人`} stamp={stampText(lastLeave(practice, people, date), today)} onClick={() => go("who")} />
      <Row name="練什麼" text={drills.length ? drills.map((d) => d.name).join("、") : written ? "只寫了要注意什麼" : "還沒寫"} right={drills.length ? `${drills.length} 項` : ""} stamp={drills.length ? stampText(whoDid([`drills@${date}`]), today) : null} onClick={() => go("drills")} />
      <Row name="分隊和站位" text={teams.length ? `${teams.map((t, i) => `${squadName(i)} ${t.ids.length} 人`).join("，")}${others.map(([l, n]) => `，${l} ${n} 人`).join("")}${empty ? "，還缺人" : ""}` : "還沒分隊"} right={teams.length ? `${teams.length} 隊` : ""} stamp={teams.length ? stampText(whoDid([1, 2, 3].map((n) => `squad${n}@${date}`).concat(date)), today) : null} onClick={() => go("squads")} />
      {sentPub && sentPub.teams.length > 0 && date >= today && <Row name="場邊的人" text={sideText} right={`記錄 ${spare.have}／${spare.need}`} onClick={() => go("side")} />}
      <Row name="記顆數" text={counted.length ? counted.map(([l, x]) => <span key={l} style={{ display: "block" }}>{l} {x.pct}%{x.than && `，${x.than}`}</span>) : "練完再記發球和接發"} right="" onClick={() => go("tally")} />
      {manage && (lostAt(date) ? <Lost practice={practice} roster={team.roster} date={date} onFix={() => go("squads")} /> : main ? <button onClick={() => go(main[0])} style={{ ...act, marginTop: 18 }}>{main[1]}</button>
        : <Publish key={date} practice={practice} roster={team.roster} date={date} me={me} onPractice={onPractice} onDrills={() => go("drills")} onManagers={() => onPractice((p) => showManagers(p, date, by))} />)}
      {manage && sent && <button onClick={() => go("squads")} style={{ ...act, marginTop: 14 }}>練到最後：分隊和站位</button>}
      <div className="flex flex-wrap" style={{ columnGap: 20, marginTop: 6 }}>
        {manage && <button onClick={() => go("plan")} style={link}>改練習日</button>}
        {manage && !game && <button onClick={onGames} style={link}>新增下一場比賽</button>}
        {practice.pubs[date] && <button onClick={() => setPeek(true)} style={link}>看大家看到的樣子</button>}
      </div>
    </div>
  );
}
