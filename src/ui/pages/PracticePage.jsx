import { useEffect, useRef, useState } from "react";
import { dateOf } from "../../domain/match/game.js";
import { WEEK, practiceOf, awayOn, comingDates, countLeft, dayText, daysTo, lastLeave, leaveOf, nextGameOf, pastDates, setLeave, weekdayOf } from "../../domain/practice/practice.js";
import { drillsOf, readyOn, showManagers, pubState, pubText, publish, squadName, squadsOn } from "../../domain/practice/squads.js";
import { holdTeams, isArranged } from "../../domain/practice/arrange.js";
import { isWaiting, setJob } from "../../domain/practice/jobs.js";
import { TALLY_ITEMS, countOn } from "../../domain/practice/tally.js";
import { BackHead } from "../components/BackHead.jsx";
import { Row } from "../components/Row.jsx";
import { Count, Drills, PlanEditor, TallyForm, WeekPick, WhoComes } from "./PracticeParts.jsx";
import { JobPanel } from "./JobPanel.jsx";
import { PubPanel } from "./PubPanel.jsx";
import { SquadPanel } from "./SquadPanel.jsx";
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
            <span style={{ display: "block", fontSize: 14, fontWeight: 400 }}>{label(d) || (n === 0 ? "今天" : n === 1 ? "明天" : n < 0 ? "練過了" : WEEK[weekdayOf(d)])}</span>
          </button>
        );
      })}
    </div>
  );
}

function Publish({ practice, roster, date, me, onPractice, onChoose }) {
  const [copied, setCopied] = useState(null);
  const state = pubState(practice, roster, date);
  const empty = !squadsOn(practice, roster, date).teams.length && !drillsOf(practice, date).length;
  const done = state === "same";
  const off = done || empty;
  const ready = readyOn(practice, date);
  const who = ready && (me && ready.id === me.id ? "你" : ready.name);
  const all = () => { setCopied(null); onPractice((p) => publish(p, roster, date)); };
  const copy = async () => {
    const text = pubText(practice.pubs[date], date, roster);
    try { await navigator.clipboard.writeText(text); setCopied("ok"); } catch { setCopied(text); }
  };
  return (
    <div style={{ marginTop: 14 }}>
      {ready && !done && <b style={{ display: "block", fontSize: 16 }}>{who}排好了，學妹{state === "none" ? "還看不到" : "看到的還是舊的"}</b>}
      <div style={note}>{ready && !done ? "已經給管理層看了。沒問題就發布。" : state === "none" ? (empty ? "寫好練什麼，或分好隊，就可以發布。" : "還沒發布，學妹看到的是「還在排」。") : done ? "已經發布，大家看得到。" : "發布以後又改過，大家看到的還是舊的。"}</div>
      <button disabled={off} onClick={ready ? all : onChoose} style={{ ...act, marginTop: 8, opacity: off ? 0.4 : 1 }}>{done ? "發布好了" : ready ? "發布給大家看" : state === "none" ? "發布" : "再發布一次"}</button>
      {practice.pubs[date] && <button onClick={copy} style={{ ...plainBtn, marginTop: 8 }}>{copied === "ok" ? "✓ 複製好了" : "複製文字貼到群組"}</button>}
      {copied && copied !== "ok" && <textarea readOnly rows={5} value={copied} aria-label="發布的文字" style={{ ...field, marginTop: 8 }} />}
    </div>
  );
}

function ChooseWho({ onManagers, onAll }) {
  return (
    <>
      <div style={{ fontSize: 25, fontWeight: 800 }}>要給誰看？</div>
      <button onClick={onManagers} style={{ ...plainBtn, marginTop: 16 }}>先給管理層看</button>
      <div style={{ ...note, marginTop: 6 }}>學妹還看不到，之後再發布。</div>
      <button onClick={onAll} style={{ ...act, marginTop: 22 }}>發布給大家看</button>
      <div style={{ ...note, marginTop: 6 }}>學妹打開就看得到。</div>
    </>
  );
}

const TITLES = { who: "誰會來", drills: "練什麼", squads: "分隊和站位", tally: "記顆數" };

export function PracticePage({ team, games, me, start = null, at = null, lineup, levelOf, onPractice, onGames, onLineup, onOpen, onRecord = () => {}, onTally, onBalls, onAnalysis, whoDid = () => null }) {
  const [today] = useState(() => dateOf());
  const practice = practiceOf(team);
  const { plan } = practice;
  const manage = !me || me.role === "captain";
  const member = !!me && me.role === "member";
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
  const onLeave = (id, d, away) => onPractice((p) => setLeave(p, id, d, away ? { ...by, own: !!me && me.playerId === id, at: Date.now() } : null, { ...by, at: Date.now() }));
  const onPlan = (fn) => onPractice((p) => ({ ...p, plan: fn(p.plan) }));
  const go = (v) => { setView(v); window.scrollTo(0, 0); };
  const top = <Count game={game} left={game ? countLeft(plan, today, game.date) : 0} manage={manage} onGames={onGames} />;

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
  const pubbed = (id) => <PubPanel pub={practice.pubs[date]} roster={team.roster} playerId={id} onOpen={(i, k) => onOpen(date, i, k)} onRecord={(i, what) => onRecord(date, i, what)} />;
  if (peek) return <div style={flat}><BackHead text="大家看到的樣子" onBack={() => setPeek(false)} />{top}{strip(() => "")}{pubbed(me && me.playerId)}</div>;
  if (member) {
    const away = me.playerId && leaveOf(practice, me.playerId, date);
    return (
      <div style={flat}>
        {top}{strip((d) => (me.playerId && leaveOf(practice, me.playerId, d) ? "請假" : ""))}
        {me.playerId ? (
          <div role="group" aria-label={`${dayText(date)}會不會來`} className="flex gap-2" style={{ marginTop: 8 }}>
            {[[false, "會來"], [true, "請假"]].map(([k, l]) => <button key={l} aria-pressed={!!away === k} onClick={() => onLeave(me.playerId, date, k)} style={{ ...choose(!!away === k), flex: 1, minHeight: 46, fontSize: 16 }}>{l}</button>)}
          </div>
        ) : <div style={{ ...note, marginTop: 8 }}>你的連結沒有對到名單上的人，請管理員從名單上點你的名字，產生新的連結。</div>}
        <div style={{ ...note, marginTop: 6 }}>之後的也可以先填。同學看不到誰請假，只有管理員和教練看得到。</div>
        {pubbed(me.playerId)}
      </div>
    );
  }

  if (manage && view === "publish") {
    const done = (fn) => { onPractice(fn); go(null); };
    return (
      <div style={flat}>
        <BackHead text={`${dayText(date)}發布`} onBack={() => go(null)} />
        <ChooseWho onManagers={() => done((p) => showManagers(p, date, by))} onAll={() => done((p) => publish(p, team.roster, date))} />
      </div>
    );
  }
  if (view === "squads" && manage && job) {
    return (
      <div style={flat}>
        <JobPanel key={job.ids[0]} practice={practice} roster={team.roster} date={date} ids={job.ids} kind={job.kind} start={job.way} onBack={() => setJobAt(null)}
          onDone={(x, ids, way) => {
            const rest = job.ids.filter((id) => !ids.includes(id));
            onPractice((p) => ids.reduce((q, id) => setJob(q, date, id, x), p));
            setJobAt(rest.length ? { ...job, ids: rest, way } : null);
            window.scrollTo(0, 0);
          }} />
      </div>
    );
  }
  if (TITLES[view]) {
    const roster = people.filter((e) => !leaveOf(practice, e.id, date) || TALLY_ITEMS.some(([k]) => countOn([e], date, k)));
    return (
      <div style={flat}>
        <BackHead text={`${dayText(date)}${TITLES[view]}`} onBack={() => { if (view === "squads" && manage && people.length && !isArranged(practice, date)) onPractice((p) => holdTeams(p, team.roster, date, lineup, levelOf)); go(null); }} />
        {view === "who" && <WhoComes practice={practice} people={people} date={date} manage={manage} mayFlip={(id) => manage || me.playerId === id} onLeave={onLeave} />}
        {view === "drills" && <Drills practice={practice} date={date} manage={manage} onPractice={onPractice} />}
        {view === "squads" && <SquadPanel key={date} practice={practice} roster={team.roster} date={date} lineup={lineup} levelOf={levelOf} manage={manage} stampOf={(i) => stampText(whoDid([`squad${i + 1}@${date}`]), today)} onPractice={onPractice} onLineup={(i) => onLineup(date, i)} onJob={(kind, ids) => { setFrom(window.scrollY); setJobAt({ kind, ids }); window.scrollTo(0, 0); }} />}
        {view === "tally" && <TallyForm people={roster} date={date} manage={manage} onTally={onTally} onBalls={onBalls} onSee={onAnalysis} />}
      </div>
    );
  }

  const away = awayOn(practice, people, date);
  const drills = drillsOf(practice, date);
  const { teams, record, learn, help } = squadsOn(practice, team.roster, date);
  const waiting = record.filter(isWaiting).length;
  const others = [["學習", learn.length], ["練球", help.filter((x) => x.do === "ball").length], ["幫忙練陣型", help.filter((x) => x.do === "form").length], ["記錄", record.length - waiting], ["還沒上場", waiting]].filter(([, n]) => n);
  const counted = TALLY_ITEMS.map(([k, l]) => [l, countOn(people, date, k)]).filter(([, n]) => n);
  const empty = teams.reduce((n, t) => n + t.lineup.court.filter((id) => !id).length, 0);
  return (
    <div style={flat}>
      {top}{strip(() => "")}
      <Row name="誰會來" text={away.length ? `${away.map((e) => e.name).join("、")}請假` : "沒有人請假"} right={`${people.length - away.length} 人`} stamp={stampText(lastLeave(practice, people, date), today)} onClick={() => go("who")} />
      <Row name="練什麼" text={drills.length ? drills.map((d) => d.name).join("、") : "還沒寫"} right={drills.length ? `${drills.length} 項` : ""} stamp={drills.length ? stampText(whoDid([`drills@${date}`]), today) : null} onClick={() => go("drills")} />
      <Row name="分隊和站位" text={teams.length ? `${teams.map((t, i) => `${squadName(i)} ${t.ids.length} 人`).join("，")}${others.map(([l, n]) => `，${l} ${n} 人`).join("")}${empty ? "，還缺人" : ""}` : "還沒分隊"} right={teams.length ? `${teams.length} 隊` : ""} stamp={teams.length ? stampText(whoDid([1, 2, 3].map((n) => `squad${n}@${date}`).concat(date)), today) : null} onClick={() => go("squads")} />
      <Row name="記顆數" text={counted.length ? counted.map(([l, n]) => `${l} ${n} 人`).join("，") : "練完再記發球和接發"} right="" onClick={() => go("tally")} />
      {manage && <Publish key={date} practice={practice} roster={team.roster} date={date} me={me} onPractice={onPractice} onChoose={() => go("publish")} />}
      <div className="flex" style={{ gap: 20, marginTop: 6 }}>
        {manage && <button onClick={() => go("plan")} style={link}>改練習日</button>}
        {practice.pubs[date] && <button onClick={() => setPeek(true)} style={link}>看大家看到的樣子</button>}
      </div>
    </div>
  );
}
