import { useEffect, useRef, useState } from "react";
import { C } from "../../foundation/constants.js";
import { dateOf } from "../../domain/match/game.js";
import { WEEK, practiceOf, awayOn, comingDates, countLeft, dayText, daysTo, leaveOf, nextGameOf, pastDates, setLeave, weekdayOf } from "../../domain/practice/practice.js";
import { drillsOf, pubState, pubText, publish, squadName, squadsOn } from "../../domain/practice/squads.js";
import { TALLY_ITEMS, countOn } from "../../domain/practice/tally.js";
import { BackHead } from "../components/BackHead.jsx";
import { Count, Drills, PlanEditor, TallyForm, WeekPick, WhoComes } from "./PracticeParts.jsx";
import { PubPanel } from "./PubPanel.jsx";
import { SquadPanel } from "./SquadPanel.jsx";
import { act, btn, choose, field, flat, link, note, plainBtn } from "../theme.js";

function DateStrip({ dates, date, today, label, onPick }) {
  const box = useRef(null);
  useEffect(() => {
    const el = box.current && box.current.querySelector("[aria-pressed=true]");
    if (el) box.current.scrollLeft = el.offsetLeft - box.current.offsetLeft - 4;
  }, [date]);
  return (
    <div ref={box} role="group" aria-label="哪一次練習" className="flex" style={{ gap: 6, overflowX: "auto", paddingBottom: 6 }}>
      {dates.map((d) => {
        const n = daysTo(today, d);
        return (
          <button key={d} aria-pressed={d === date} aria-label={dayText(d)} onClick={() => onPick(d)} style={{ ...choose(d === date), flex: "1 0 62px", minHeight: 54, padding: "4px 2px" }}>
            <span style={{ display: "block", fontSize: 17 }}>{dayText(d).split("（")[0]}</span>
            <span style={{ display: "block", fontSize: 12.5, fontWeight: 400 }}>{label(d) || (n === 0 ? "今天" : n === 1 ? "明天" : n < 0 ? "練過了" : WEEK[weekdayOf(d)])}</span>
          </button>
        );
      })}
    </div>
  );
}

const Row = ({ name, text, right, onClick }) => (
  <button onClick={onClick} className="flex items-center" style={{ ...btn, width: "100%", minHeight: 66, border: "none", borderBottom: `1px solid ${C.edge}`, borderRadius: 0, background: "none", padding: "10px 0", textAlign: "left", gap: 10 }}>
    <span style={{ flex: 1, minWidth: 0 }}><b style={{ display: "block", fontSize: 18 }}>{name}</b><span style={{ ...note, display: "block" }}>{text}</span></span>
    <span style={{ color: C.muted, fontSize: 16, whiteSpace: "nowrap" }}>{right} <span aria-hidden>›</span></span>
  </button>
);

function Publish({ practice, roster, date, onPractice }) {
  const [copied, setCopied] = useState(null);
  const state = pubState(practice, roster, date);
  const empty = !squadsOn(practice, roster, date).teams.length && !drillsOf(practice, date).length;
  const done = state === "same";
  const off = done || empty;
  const copy = async () => {
    const text = pubText(practice.pubs[date], date, roster);
    try { await navigator.clipboard.writeText(text); setCopied("ok"); } catch { setCopied(text); }
  };
  return (
    <div style={{ marginTop: 14 }}>
      <div style={note}>{state === "none" ? (empty ? "寫好練什麼，或分好隊，就可以發布。" : "還沒發布，學妹看到的是「還在排」。") : done ? "已經發布，大家看得到。" : "發布以後又改過，大家看到的還是舊的。"}</div>
      <button disabled={off} onClick={() => { setCopied(null); onPractice((p) => publish(p, roster, date)); }} style={{ ...act, marginTop: 8, opacity: off ? 0.4 : 1 }}>{state === "none" ? "發布給大家看" : done ? "發布好了" : "再發布一次"}</button>
      {practice.pubs[date] && <button onClick={copy} style={{ ...plainBtn, marginTop: 8 }}>{copied === "ok" ? "✓ 複製好了" : "複製文字貼到群組"}</button>}
      {copied && copied !== "ok" && <textarea readOnly rows={5} value={copied} aria-label="發布的文字" style={{ ...field, marginTop: 8 }} />}
    </div>
  );
}

const TITLES = { who: "誰會來", drills: "練什麼", squads: "分隊和站位", tally: "記顆數" };

export function PracticePage({ team, games, me, start = null, at = null, lineup, onPractice, onGames, onLineup, onOpen, onTally, onBalls, onAnalysis, own = false, onFormal }) {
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
  const date = dates.includes(chosen) ? chosen : coming[0] || dates[dates.length - 1];
  const people = team.roster.filter((e) => e.name);
  const by = { id: me ? me.id : "me", name: me ? me.name : "" };
  const onLeave = (id, d, away) => onPractice((p) => setLeave(p, id, d, away ? { ...by, own: !!me && me.playerId === id } : null));
  const onPlan = (fn) => onPractice((p) => ({ ...p, plan: fn(p.plan) }));
  const go = (v) => { setView(v); window.scrollTo(0, 0); };
  const top = <Count game={game} left={game ? countLeft(plan, today, game.date) : 0} manage={manage} onGames={onGames} />;
  const formal = onFormal && (
    <div style={{ marginTop: 20 }}>
      <b style={{ fontSize: 16 }}>{own ? "你試排的陣容" : "平常的陣容"}</b>
      <div className="flex gap-2" style={{ marginTop: 8 }}>
        <button onClick={() => onFormal("flow")} style={plainBtn}>一球一球走</button>
        <button onClick={() => onFormal("sheet")} style={plainBtn}>六輪全圖和試排</button>
      </div>
    </div>
  );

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
        {!manage && formal}
      </div>
    );
  }

  const strip = (label) => <DateStrip dates={dates} date={date} today={today} label={label} onPick={setChosen} />;
  const pubbed = (id) => <PubPanel pub={practice.pubs[date]} roster={team.roster} playerId={id} onOpen={(i, k) => onOpen(date, i, k)} />;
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
        {pubbed(me.playerId)}{formal}
      </div>
    );
  }

  if (TITLES[view]) {
    const roster = people.filter((e) => !leaveOf(practice, e.id, date) || TALLY_ITEMS.some(([k]) => countOn([e], date, k)));
    return (
      <div style={flat}>
        <BackHead text={`${dayText(date)}${TITLES[view]}`} onBack={() => go(null)} />
        {view === "who" && <WhoComes practice={practice} people={people} date={date} manage={manage} mayFlip={(id) => manage || me.playerId === id} onLeave={onLeave} />}
        {view === "drills" && <Drills practice={practice} date={date} manage={manage} onPractice={onPractice} />}
        {view === "squads" && <SquadPanel practice={practice} roster={team.roster} date={date} lineup={lineup} manage={manage} onPractice={onPractice} onLineup={(i) => onLineup(date, i)} />}
        {view === "tally" && <TallyForm people={roster} date={date} manage={manage} onTally={onTally} onBalls={onBalls} onSee={onAnalysis} />}
      </div>
    );
  }

  const away = awayOn(practice, people, date);
  const drills = drillsOf(practice, date);
  const { teams, record } = squadsOn(practice, team.roster, date);
  const counted = TALLY_ITEMS.map(([k, l]) => [l, countOn(people, date, k)]).filter(([, n]) => n);
  const empty = teams.reduce((n, t) => n + t.lineup.court.filter((id) => !id).length, 0);
  return (
    <div style={flat}>
      {top}{strip(() => "")}
      <Row name="誰會來" text={away.length ? `${away.map((e) => e.name).join("、")}請假` : "沒有人請假"} right={`${people.length - away.length} 人`} onClick={() => go("who")} />
      <Row name="練什麼" text={drills.length ? drills.map((d) => d.name).join("、") : "還沒寫"} right={drills.length ? `${drills.length} 項` : ""} onClick={() => go("drills")} />
      <Row name="分隊和站位" text={teams.length ? `${teams.map((t, i) => `${squadName(i)} ${t.ids.length} 人`).join("，")}${record.length ? `，記錄 ${record.length} 人` : ""}${empty ? `，還空 ${empty} 格` : ""}` : "還沒分隊"} right={teams.length ? `${teams.length} 隊` : ""} onClick={() => go("squads")} />
      <Row name="記顆數" text={counted.length ? counted.map(([l, n]) => `${l} ${n} 人`).join("，") : "練完再記發球和接發"} right="" onClick={() => go("tally")} />
      {manage && <Publish key={date} practice={practice} roster={team.roster} date={date} onPractice={onPractice} />}
      <div className="flex" style={{ gap: 20, marginTop: 6 }}>
        {manage && <button onClick={() => go("plan")} style={link}>改練習日</button>}
        {practice.pubs[date] && <button onClick={() => setPeek(true)} style={link}>看大家看到的樣子</button>}
      </div>
    </div>
  );
}
