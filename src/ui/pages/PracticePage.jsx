import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { dateOf } from "../../domain/match/game.js";
import { WEEK, practiceOf, awayOn, comingDates, countLeft, dayText, daysTo, flipDate, isPractice, leaveOf, nextGameOf, setLeave, toggleWeek } from "../../domain/practice/practice.js";
import { StepStrip } from "../components/StepStrip.jsx";
import { practiceStep } from "../steps.js";
import { PubPanel } from "./PubPanel.jsx";
import { SquadPanel } from "./SquadPanel.jsx";
import { btn, primary, card, field, title, hint, pick } from "../theme.js";

const near = (n) => (n === 0 ? "今天 " : n === 1 ? "明天 " : "");
const row = { borderTop: `1px solid ${C.edge}`, padding: "10px 0" };

function Countdown({ plan, game, today, manage, onGames }) {
  if (!game) {
    return (
      <div style={card}>
        <b>還沒有下一場正式比賽</b>
        {manage && <div style={{ ...hint, marginTop: 4 }}>到「比賽」新增一場，種類選「正式比賽」，這裡就會算還有幾次練習。</div>}
        {manage && <button onClick={onGames} style={{ ...btn, marginTop: 8 }}>去新增比賽</button>}
      </div>
    );
  }
  const days = daysTo(today, game.date);
  return (
    <div className="flex items-center gap-2" style={card}>
      <div style={{ flex: 1 }}><b>{game.name}</b> {dayText(game.date)}<div style={hint}>{days === 0 ? "就是今天" : `還有 ${days} 天`}</div></div>
      <div style={{ fontWeight: 800 }}>還有 <span style={{ fontSize: 30 }}>{countLeft(plan, today, game.date)}</span> 次練習</div>
    </div>
  );
}

function PlanEditor({ plan, today, dates, onPlan, onClose }) {
  const [day, setDay] = useState("");
  const off = plan.off.filter((d) => d >= today && plan.week.includes(new Date(`${d}T00:00:00Z`).getUTCDay()));
  return (
    <div role="group" aria-label="練習日" style={card}>
      <div style={title}>練習日</div>
      <div style={{ ...hint, marginTop: 4 }}>每週固定星期幾練習？</div>
      <div className="flex gap-1" style={{ marginTop: 6 }}>
        {[1, 2, 3, 4, 5, 6, 0].map((w) => (
          <button key={w} aria-label={`星期${WEEK[w]}`} aria-pressed={plan.week.includes(w)} onClick={() => onPlan(toggleWeek(plan, w))} style={{ ...pick(plan.week.includes(w)), flex: 1, minHeight: 44, padding: 0 }}>{WEEK[w]}</button>
        ))}
      </div>
      <div style={{ ...hint, marginTop: 12 }}>加練一天</div>
      <div className="flex gap-2" style={{ marginTop: 4 }}>
        <input type="date" aria-label="加練的日期" min={today} value={day} onChange={(ev) => setDay(ev.target.value)} style={{ ...field, flex: 1 }} />
        <button disabled={!day || day < today || isPractice(plan, day)} onClick={() => { onPlan(flipDate(plan, day)); setDay(""); }} style={{ ...btn, opacity: !day || day < today || isPractice(plan, day) ? 0.4 : 1 }}>加這天</button>
      </div>
      {dates.map((d) => (
        <div key={d} className="flex items-center" style={{ ...row, marginTop: 4 }}>
          <span style={{ flex: 1 }}>{dayText(d)}{plan.extra.includes(d) && !plan.week.includes(new Date(`${d}T00:00:00Z`).getUTCDay()) ? "・加練" : ""}</span>
          <button aria-label={`取消 ${dayText(d)}`} onClick={() => onPlan(flipDate(plan, d))} style={btn}>這天不練</button>
        </div>
      ))}
      {off.map((d) => (
        <div key={d} className="flex items-center" style={{ ...row, color: C.muted }}>
          <span style={{ flex: 1 }}><s>{dayText(d)}</s> 不練</span>
          <button aria-label={`恢復 ${dayText(d)}`} onClick={() => onPlan(flipDate(plan, d))} style={btn}>照常練</button>
        </div>
      ))}
      <button onClick={onClose} style={{ ...primary, width: "100%", minHeight: 46, marginTop: 10 }}>好了</button>
    </div>
  );
}

function MyLeave({ practice, dates, playerId, onLeave }) {
  if (!playerId) return <div style={{ ...card, ...hint }}>你的連結沒有對到名單上的人，請管理員從名單上點你的名字，產生新的連結。</div>;
  return (
    <div style={card}>
      <div style={title}>我的請假</div>
      <div style={{ ...hint, marginTop: 4 }}>預設都會來。不能來的點一下，之後的也可以先填。同學看不到誰請假，只有管理員和教練看得到。</div>
      {dates.map((d) => {
        const away = leaveOf(practice, playerId, d);
        return (
          <div key={d} className="flex items-center" style={{ ...row, marginTop: 4 }}>
            <span style={{ flex: 1, fontWeight: 700 }}>{dayText(d)}</span>
            <button aria-pressed={!!away} aria-label={`${dayText(d)}${away ? "請假" : "會來"}`} onClick={() => onLeave(playerId, d, !away)} style={{ ...pick(!!away), minHeight: 44, minWidth: 72 }}>{away ? "請假" : "會來"}</button>
          </div>
        );
      })}
    </div>
  );
}

export function PracticePage({ team, games, me, start = null, lineup, onPractice, onGames, onLineup, onOpen, own = false, onFormal }) {
  const [today] = useState(() => dateOf());
  const [planning, setPlanning] = useState(false);
  const [peek, setPeek] = useState(false);
  const [chosen, setChosen] = useState(start);
  const practice = practiceOf(team);
  const { plan } = practice;
  const manage = !me || me.role === "captain";
  const game = nextGameOf(games, team.id, today);
  const dates = comingDates(plan, today, game);
  const date = dates.includes(chosen) ? chosen : dates[0];
  const people = team.roster.filter((e) => e.name);
  const by = { id: me ? me.id : "me", name: me ? me.name : "" };
  const onLeave = (id, d, away) => onPractice((p) => setLeave(p, id, d, away ? { ...by, own: !!me && me.playerId === id } : null));
  const top = <Countdown plan={plan} game={game} today={today} manage={manage} onGames={onGames} />;
  if (planning && manage) return <div style={{ display: "grid", gap: 12 }}>{top}<PlanEditor plan={plan} today={today} dates={dates} onPlan={(next) => onPractice((p) => ({ ...p, plan: next }))} onClose={() => setPlanning(false)} /></div>;
  const formal = onFormal && (
    <div style={card}>
      <div style={title}>{own ? "你試排的陣容" : "平常的陣容"}</div>
      <div className="flex gap-2" style={{ marginTop: 10 }}>
        <button onClick={() => onFormal("flow")} style={{ ...btn, flex: 1, minHeight: 46 }}>一球一球走</button>
        <button onClick={() => onFormal("sheet")} style={{ ...btn, flex: 1, minHeight: 46 }}>六輪全圖和試排</button>
      </div>
    </div>
  );
  const step = manage && people.length >= 6 ? practiceStep(practice, team.roster, date) : null;
  const strip = step && <div style={{ marginBottom: -8 }}><StepStrip step={step} actions={step.button ? [[step.button, () => onLineup(date, step.squad)]] : []} /></div>;
  if (!date) {
    return (
      <div style={{ display: "grid", gap: 12 }}>{strip}{top}
        <div style={card}><b>還沒有排練習日</b>{manage ? <button onClick={() => setPlanning(true)} style={{ ...primary, display: "block", marginTop: 10, minHeight: 46 }}>排練習日</button> : <div style={hint}>管理員排好以後，會出現在這裡。</div>}</div>
        {!manage && formal}
      </div>
    );
  }
  const picker = (
    <select aria-label="哪一次練習" value={date} onChange={(ev) => setChosen(ev.target.value)} style={{ ...field, flex: 1, fontWeight: 800 }}>
      {dates.map((d) => <option key={d} value={d}>{near(daysTo(today, d))}{dayText(d)}</option>)}
    </select>
  );
  const pubbed = (id) => <PubPanel pub={practice.pubs[date]} roster={team.roster} playerId={id} onOpen={(i, k) => onOpen(date, i, k)} />;
  if (peek) return <div style={{ display: "grid", gap: 12 }}><button onClick={() => setPeek(false)} style={{ ...btn, minHeight: 44 }}>← 回到管理</button>{top}{picker}{pubbed(me && me.playerId)}{formal}</div>;
  if (me && me.role === "member") return <div style={{ display: "grid", gap: 12 }}>{top}{picker}{pubbed(me.playerId)}{formal}<MyLeave practice={practice} dates={dates} playerId={me.playerId} onLeave={onLeave} /></div>;
  const away = awayOn(practice, people, date);
  const later = dates.map((d) => [d, awayOn(practice, people, d).length]).filter(([d, n]) => d !== date && n);
  return (
    <div style={{ display: "grid", gap: 12 }}>
      {strip}{top}
      <div style={card}>
        <div className="flex items-center gap-2">
          {picker}
          {manage && <button onClick={() => setPlanning(true)} style={btn}>練習日</button>}
        </div>
        <div style={{ fontSize: 26, fontWeight: 800, marginTop: 10 }}>{people.length - away.length} 人會來</div>
        <div style={hint}>{away.length ? `${away.length} 人請假。` : "目前沒有人請假。"}</div>
      </div>
      <div style={card}>
        <div style={title}>誰會來</div>
        <div style={hint}>{manage ? "預設都會來，請假的點一下。" : "只有管理員可以幫別人登記。"}</div>
        {people.map((e) => {
          const x = leaveOf(practice, e.id, date);
          const mayFlip = manage || (me && me.playerId === e.id);
          return (
            <div key={e.id} className="flex items-center" style={{ ...row, marginTop: 4 }}>
              <span style={{ flex: 1 }}><b>{e.name}</b><span style={{ ...hint, display: "block" }}>{[e.role, x && (x.own ? "自己填的" : x.name && `${x.name}登記`)].filter(Boolean).join("・")}</span></span>
              <button disabled={!mayFlip} aria-pressed={!!x} aria-label={`${e.name}${x ? "請假" : "會來"}`} onClick={() => onLeave(e.id, date, !x)} style={{ ...pick(!!x), minHeight: 44, minWidth: 72 }}>{x ? "請假" : "會來"}</button>
            </div>
          );
        })}
      </div>
      <SquadPanel key={date} practice={practice} roster={team.roster} date={date} lineup={lineup} manage={manage} onPractice={onPractice} onLineup={(i) => onLineup(date, i)} />
      {practice.pubs[date] && <button onClick={() => setPeek(true)} style={{ ...btn, minHeight: 46 }}>看大家看到的樣子</button>}
      {later.length > 0 && <div style={card}><b>其他次的請假</b><div style={{ fontSize: 14, marginTop: 6, lineHeight: 1.9 }}>{later.map(([d, n]) => <div key={d}>{dayText(d)} {n} 人</div>)}</div></div>}
    </div>
  );
}
