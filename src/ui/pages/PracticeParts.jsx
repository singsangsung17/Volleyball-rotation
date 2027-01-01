import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { WEEK, dayText, flipDate, isPractice, leaveOf, toggleWeek, weekdayOf } from "../../domain/practice/practice.js";
import { addDrill, drillsOf, dropDrill, FOCUS, focusOf, patchDrill, setFocus } from "../../domain/practice/squads.js";
import { lastNext } from "../../domain/practice/review.js";
import { BALLS, TALLY_ITEMS, ballsOn, mostOn, tallyOf, tallyTrend } from "../../domain/practice/tally.js";
import { act, btn, choose, field, note, sub } from "../theme.js";

const line = { borderBottom: `1px solid ${C.edge}`, padding: "10px 0" };
const DRILLS = ["接發", "發球", "對牆", "對傳", "跑傳", "攻擊", "舉球", "防守", "體能"];

export function WeekPick({ plan, onPlan }) {
  return (
    <div className="flex" role="group" aria-label="每週哪幾天練習" style={{ marginTop: 10, gap: 4 }}>
      {[1, 2, 3, 4, 5, 6, 0].map((w) => (
        <button key={w} aria-label={`星期${WEEK[w]}`} aria-pressed={plan.week.includes(w)} onClick={() => onPlan((p) => toggleWeek(p, w))} style={{ ...choose(plan.week.includes(w)), flex: 1, minHeight: 46, padding: 0, fontSize: 16 }}>{WEEK[w]}</button>
      ))}
    </div>
  );
}

export function PlanEditor({ plan, today, dates, onPlan }) {
  const [day, setDay] = useState("");
  const off = plan.off.filter((d) => d >= today && plan.week.includes(weekdayOf(d)));
  const bad = !day || day < today || isPractice(plan, day);
  return (
    <>
      <div style={{ ...sub, marginTop: 0 }}>每週固定</div>
      <WeekPick plan={plan} onPlan={onPlan} />
      <div style={sub}>加練一天</div>
      <div className="flex gap-2">
        <input type="date" aria-label="加練的日期" min={today} value={day} onChange={(ev) => setDay(ev.target.value)} style={{ ...field, flex: 1 }} />
        <button disabled={bad} onClick={() => { onPlan((p) => flipDate(p, day)); setDay(""); }} style={{ ...btn, fontSize: 15, minHeight: 44, opacity: bad ? 0.4 : 1 }}>加這天</button>
      </div>
      <div style={sub}>接下來</div>
      {[...dates.map((d) => [d, true]), ...off.map((d) => [d, false])].sort(([a], [b]) => (a < b ? -1 : 1)).map(([d, on]) => (
        <div key={d} className="flex items-center" style={{ ...line, color: on ? C.ink : C.muted }}>
          <span style={{ flex: 1, fontSize: 16 }}>{on ? dayText(d) : <><s>{dayText(d)}</s> 不練</>}{on && plan.extra.includes(d) && !plan.week.includes(weekdayOf(d)) ? "　加練" : ""}</span>
          <button aria-label={`${on ? "取消" : "恢復"} ${dayText(d)}`} onClick={() => onPlan((p) => flipDate(p, d))} style={{ ...btn, minHeight: 44 }}>{on ? "這天不練" : "照常練"}</button>
        </div>
      ))}
    </>
  );
}

export function WhoComes({ practice, people, date, manage, mayFlip, onLeave }) {
  const away = people.filter((e) => leaveOf(practice, e.id, date));
  const said = away.map((e) => { const x = leaveOf(practice, e.id, date); return `${e.name}${x.own ? "自己填的" : x.name ? `是${x.name}登記的` : "是管理員登記的"}`; });
  return (
    <>
      <div style={{ fontSize: 25, fontWeight: 800 }}>{people.length - away.length} 人會來</div>
      <div style={note}>{manage ? "預設都會來，請假的點一下。" : "只有管理員可以幫別人登記。"}</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 8, marginTop: 14 }}>
        {people.map((e) => {
          const x = leaveOf(practice, e.id, date);
          return (
            <button key={e.id} disabled={!mayFlip(e.id)} aria-pressed={!!x} aria-label={`${e.name}${x ? "請假" : "會來"}`} onClick={() => onLeave(e.id, date, !x)}
              style={{ ...choose(!!x), minHeight: 52, padding: "4px 2px", fontSize: 16, overflowWrap: "anywhere" }}>
              {e.name}{x && <span style={{ display: "block", fontSize: 14, fontWeight: 400 }}>請假</span>}
            </button>
          );
        })}
      </div>
      {said.length > 0 && <div style={{ ...note, marginTop: 14 }}>請假：{said.join("、")}。</div>}
    </>
  );
}

function Lately({ people }) {
  const last = (e, key) => tallyTrend(e, key).dots.at(-1);
  const rows = people.map((e) => [e, last(e, "serve"), last(e, "receive")]);
  const some = rows.filter(([, a, b]) => a || b);
  const show = (x) => (x ? `${x.ok}／${x.n}` : "—");
  return (
    <div role="group" aria-label="今天來的人最近的狀況" style={{ marginBottom: 18 }}>
      <div style={{ ...sub, marginTop: 0 }}>會來的人，上次練得怎樣</div>
      {!some.length ? <div style={note}>還沒有紀錄。練完記顆數，下次這裡就看得到。</div> : (
        <>
          <div className="flex" style={{ ...note, padding: "4px 0" }}><span style={{ flex: 1 }} /><span style={{ width: 84, textAlign: "right" }}>發球進</span><span style={{ width: 84, textAlign: "right" }}>接發到位</span></div>
          {rows.map(([e, a, b]) => (
            <div key={e.id} className="flex" style={{ fontSize: 16, padding: "4px 0" }}><span style={{ flex: 1 }}>{e.name}</span><span style={{ width: 84, textAlign: "right" }}>{show(a)}</span><span style={{ width: 84, textAlign: "right" }}>{show(b)}</span></div>
          ))}
        </>
      )}
    </div>
  );
}

export function Drills({ practice, people = [], date, manage, onPractice }) {
  const [own, setOwn] = useState("");
  const list = drillsOf(practice, date).filter((d) => d.name !== FOCUS);
  const next = lastNext(practice);
  const add = (name) => onPractice((p) => addDrill(p, date, name));
  const left = DRILLS.filter((n) => !list.some((d) => d.name === n));
  return (
    <>
      {next && <div style={{ marginBottom: 14 }}><div style={note}>上次檢討寫的</div><b style={{ fontSize: 16 }}>{next}</b></div>}
      {manage && <Lately people={people} />}
      <div style={{ ...sub, marginTop: 0 }}>這次要練</div>
      {!list.length && <div style={note}>{manage ? "點下面的項目加進來。" : "還沒寫。"}</div>}
      {list.map((d) => (
        <div key={d.name} style={line}>
          <div className="flex items-center"><b style={{ flex: 1, fontSize: 17 }}>{d.name}</b>{manage && <button aria-label={`拿掉${d.name}`} onClick={() => onPractice((p) => dropDrill(p, date, d.name))} style={{ ...btn, border: "none", background: "none", minHeight: 44, color: C.muted }}>拿掉</button>}</div>
          {manage ? <input aria-label={`${d.name}怎麼練`} value={d.note} maxLength={80} placeholder="組數、顆數或重點，可以不填" onChange={(ev) => { const { value } = ev.target; onPractice((p) => patchDrill(p, date, d.name, value)); }} style={field} /> : d.note && <div style={note}>{d.note}</div>}
        </div>
      ))}
      {manage && (
        <>
          <div style={sub}>再加一項</div>
          <div className="flex flex-wrap" style={{ gap: 8 }}>{left.map((n) => <button key={n} aria-label={`加${n}`} onClick={() => add(n)} style={{ ...btn, minHeight: 44, fontSize: 16 }}>{n}</button>)}</div>
          <div className="flex gap-2" style={{ marginTop: 10 }}>
            <input aria-label="自己寫一項" value={own} maxLength={20} placeholder="自己寫" onChange={(ev) => setOwn(ev.target.value)} style={{ ...field, flex: 1 }} />
            <button disabled={!own.trim()} onClick={() => { add(own.trim()); setOwn(""); }} style={{ ...btn, minHeight: 44, fontSize: 15, opacity: own.trim() ? 1 : 0.4 }}>加</button>
          </div>
        </>
      )}
      <div style={sub}>要注意什麼</div>
      {manage ? <textarea rows={2} aria-label="要注意什麼" maxLength={200} placeholder="例如：接發先喊再動" value={focusOf(practice, date)} onChange={(ev) => { const { value } = ev.target; onPractice((p) => setFocus(p, date, value)); }} style={field} /> : <div style={{ fontSize: 16 }}>{focusOf(practice, date) || "沒有寫。"}</div>}
    </>
  );
}

export function TallyForm({ people, date, manage, onTally, onBalls, onSee }) {
  const [key, setKey] = useState("serve");
  const [want, setWant] = useState({});
  const [, label, good] = TALLY_ITEMS.find(([k]) => k === key);
  const began = people.some((e) => tallyOf(e, date, key));
  const n = began ? ballsOn(people, date, key) : want[key] || BALLS[0];
  const most = mostOn(people, date, key);
  const put = (id, text) => {
    const ok = text === "" ? null : Number(text);
    if (ok !== null && (!Number.isInteger(ok) || ok < 0 || ok > n)) return;
    onTally(id, date, key, ok === null ? null : { n, ok });
  };
  return (
    <>
      <div className="flex" style={{ gap: 6 }}>{TALLY_ITEMS.map(([k, l]) => <button key={k} aria-pressed={key === k} onClick={() => setKey(k)} style={{ ...choose(key === k), flex: 1, minHeight: 46, fontSize: 16 }}>{l}</button>)}</div>
      <div className="flex items-center" style={{ gap: 6, marginTop: 14 }}>
        <span style={{ flex: 1, fontSize: 16 }}>每個人{label}幾顆？</span>
        {BALLS.map((b) => <button key={b} disabled={!manage || b < most} aria-label={`每人 ${b} 顆`} aria-pressed={n === b} onClick={() => { setWant({ ...want, [key]: b }); onBalls(date, key, b); }} style={{ ...choose(n === b), minWidth: 48, minHeight: 44, fontSize: 16, opacity: b < most ? 0.4 : 1 }}>{b}</button>)}
      </div>
      <div style={{ ...note, marginTop: 10 }}>{key === "receive" ? "填到位幾顆。怎樣算到位照你們平常的講法，每次用同一個標準。" : "填發進幾顆。"}沒測到的人空著。</div>
      <div style={{ marginTop: 6 }}>
        {people.map((e) => {
          const had = tallyOf(e, date, key);
          return (
            <label key={e.id} className="flex items-center" style={{ ...line, padding: "7px 0" }}>
              <span style={{ flex: 1, fontSize: 17 }}>{e.name}</span>
              <input inputMode="numeric" disabled={!manage} aria-label={`${e.name}${good}幾顆`} value={had ? had.ok : ""} onFocus={(ev) => ev.target.select()} onChange={(ev) => put(e.id, ev.target.value.trim())} style={{ ...field, width: 64, minHeight: 44, textAlign: "center", fontSize: 18, fontWeight: 700 }} />
              <span style={{ width: 44, paddingLeft: 8, color: C.muted }}>／{n}</span>
            </label>
          );
        })}
      </div>
      <button onClick={onSee} style={{ ...act, marginTop: 16 }}>看每個人的變化</button>
    </>
  );
}

export function Count({ game, left }) {
  if (!game) return null;
  return (
    <div className="flex items-center" style={{ marginBottom: 12 }}>
      <span style={{ flex: 1, fontSize: 17 }}>{game.name} {dayText(game.date)}</span>
      <b style={{ whiteSpace: "nowrap", fontSize: 17 }}>還有 <span style={{ fontSize: 32, lineHeight: 1, color: "#1F5F9E" }}>{left}</span> 次練習</b>
    </div>
  );
}
