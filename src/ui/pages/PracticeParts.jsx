import { useEffect, useRef, useState } from "react";
import { C } from "../../foundation/constants.js";
import { WEEK, dayText, daysTo, flipDate, isPractice, leaveOf, toggleWeek, weekdayOf } from "../../domain/practice/practice.js";
import { addDrill, addFocus, drillsOf, dropDrill, FOCUS, focusOf, lastNote, patchDrill, setFocus } from "../../domain/practice/squads.js";
import { lastNext } from "../../domain/practice/review.js";
import { adviceOf, rankOf } from "../../domain/practice/rank.js";
import { comingSpots, sparedOn } from "../../domain/practice/positions.js";
import { BALLS, LATELY, TALLY_ITEMS, ballsOn, mostOn, tallyOf } from "../../domain/practice/tally.js";
import { act, btn, choose, field, link, note, sub } from "../theme.js";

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

function Spots({ practice, people, date, lineup, manage }) {
  const { counts, lacks, mode, twice, known } = comingSpots(practice, people, date, lineup);
  if (!known) return manage ? <div style={{ ...note, marginTop: 6 }}>到「球員」勾每個人會打的位置，這裡就會寫缺什麼。</div> : null;
  return (
    <div role="group" aria-label="各位置有幾個人" style={{ margin: "6px 0 10px" }}>
      <div style={{ fontSize: 16, lineHeight: 1.6 }}>{counts.map(([pos, n]) => `${pos} ${n}`).join("、")}</div>
      {lacks.length > 0 ? <b style={{ fontSize: 17 }}>{mode ? `平常打 ${mode}，` : ""}少 {lacks.map(([pos, n]) => `${n} 個${pos}`).join("、")}</b> : mode && <div style={{ fontSize: 16 }}>平常打 {mode}，位置都有人。</div>}
      <div style={note}>只算會打的，還在學的不算。{twice ? "會兩個位置的人，兩邊都有算。" : ""}</div>
    </div>
  );
}

export function WhoComes({ practice, people, date, lineup = {}, manage, mayFlip, onLeave }) {
  const away = people.filter((e) => leaveOf(practice, e.id, date));
  const said = away.map((e) => { const x = leaveOf(practice, e.id, date); return `${e.name}${x.own ? "自己填的" : x.name ? `是${x.name}登記的` : "是管理員登記的"}`; });
  return (
    <>
      <div style={{ fontSize: 25, fontWeight: 800 }}>{people.length - away.length} 人會來</div>
      {away.length < people.length && <Spots practice={practice} people={people} date={date} lineup={lineup} manage={manage} />}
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

const TOP = 5;

function Ranking({ people, spared, worth }) {
  const { text, first } = adviceOf(people, undefined, worth);
  const [key, setKey] = useState(() => (first ? first.key : (TALLY_ITEMS.find(([k]) => rankOf(people, k).length) || TALLY_ITEMS[0])[0]));
  const [all, setAll] = useState(false);
  const [, label, good] = TALLY_ITEMS.find(([k]) => k === key);
  const ranked = rankOf(people, key);
  const isFree = (r) => key === "receive" && spared.ids.includes(r.id);
  const main = ranked.filter((r) => !isFree(r));
  const rows = [...main, ...ranked.filter(isFree)];
  const split = main.length > 0 && main.length < rows.length ? main.length : 0;
  const top = split ? Math.min(TOP, split) : TOP;
  const none = people.filter((e) => !rows.some((r) => r.id === e.id));
  if (!TALLY_ITEMS.some(([k]) => rankOf(people, k).length)) return <div style={{ ...note, marginBottom: 18 }}>還沒有發球和接發的紀錄。練完記顆數，下次這裡就有排名。</div>;
  return (
    <div role="group" aria-label="誰最需要練" style={{ marginBottom: 14 }}>
      {(text || first) && <div style={{ fontSize: 18, fontWeight: 700, lineHeight: 1.5, marginBottom: 12 }}>{text}{text && first && <br />}{first && (worth ? `照比賽丟的分算，先練${first.label}最划算。` : `這次可以先練${first.label}。`)}</div>}
      <div className="flex" style={{ gap: 6 }}>{TALLY_ITEMS.map(([k, l]) => <button key={k} aria-pressed={key === k} onClick={() => setKey(k)} style={{ ...choose(key === k), flex: 1, minHeight: 46, fontSize: 16 }}>{l}排名</button>)}</div>
      <div style={{ ...note, marginTop: 8 }}>{rows.length ? `最近 ${LATELY} 次${good}幾成，最需要練的在最上面${split ? `。${spared.text}，放在最下面` : ""}` : `會來的人還沒記過${label}。`}</div>
      {(all ? rows : rows.slice(0, top)).map((r, i) => (
        <div key={r.id} className="flex items-center" style={{ ...line, padding: "8px 0", fontSize: 17, marginTop: split && i === split ? 18 : 0 }}>
          <span style={{ width: 28, fontSize: 15, color: C.muted }}>{split && i >= split ? "" : i + 1}</span>
          <b style={{ overflowWrap: "anywhere" }}>{r.name}</b>
          <span style={{ ...note, flex: 1, marginLeft: 10 }}>{r.mark}</span>
          <b>{r.pct}%</b>
        </div>
      ))}
      {rows.length > 0 && none.length > 0 && (all || rows.length <= top) && <div style={{ ...note, marginTop: 8 }}>還沒記過：{none.map((e) => e.name).join("、")}</div>}
      {rows.length > top && <button onClick={() => setAll(!all)} style={{ ...link, minHeight: 44 }}>{all ? "收起來" : `看全部 ${rows.length} 人`}</button>}
    </div>
  );
}

function LastReview({ text, done, onPut }) {
  return (
    <div className="flex items-center" style={{ gap: 10, border: `1px solid ${C.edge}`, borderRadius: 10, padding: "10px 12px", marginBottom: 18 }}>
      <div style={{ flex: 1 }}><div style={note}>上次檢討寫的</div><b style={{ fontSize: 16 }}>{text}</b></div>
      {onPut && (done ? <span style={note}>放好了</span> : <button onClick={onPut} style={{ ...btn, minHeight: 44, fontSize: 15, fontWeight: 700, color: "#1F5F9E", whiteSpace: "nowrap" }}>放進要注意</button>)}
    </div>
  );
}

export function Drills({ worth = null, practice, people = [], date, lineup = {}, manage, onPractice }) {
  const [own, setOwn] = useState("");
  const [writing, setWriting] = useState(false);
  const list = drillsOf(practice, date).filter((d) => d.name !== FOCUS);
  const next = lastNext(practice);
  const add = (name) => onPractice((p) => addDrill(p, date, name));
  const carried = list.some((d) => d.note && d.note === lastNote(practice, date, d.name));
  const left = DRILLS.filter((n) => !list.some((d) => d.name === n));
  return (
    <>
      {manage && <Ranking worth={worth} people={people} spared={sparedOn(practice, people, date, lineup)} />}
      {next && <LastReview text={next} done={focusOf(practice, date).includes(next)} onPut={manage ? () => onPractice((p) => addFocus(p, date, next)) : null} />}
      <div style={{ ...sub, marginTop: 0 }}>這次要練</div>
      {!list.length && <div style={note}>{manage ? "點下面的項目加進來。" : "還沒寫。"}</div>}
      {list.map((d) => (
        <div key={d.name} style={line}>
          <div className="flex items-center"><b style={{ flex: 1, fontSize: 17 }}>{d.name}</b>{manage && <button aria-label={`拿掉${d.name}`} onClick={() => onPractice((p) => dropDrill(p, date, d.name))} style={{ ...btn, border: "none", background: "none", minHeight: 44, color: C.muted }}>拿掉</button>}</div>
          {manage ? <input aria-label={`${d.name}怎麼練`} value={d.note} maxLength={80} placeholder="組數、顆數或重點，可以不填" onChange={(ev) => { const { value } = ev.target; onPractice((p) => patchDrill(p, date, d.name, value)); }} style={field} /> : d.note && <div style={note}>{d.note}</div>}
        </div>
      ))}
      {manage && carried && <div style={{ ...note, marginTop: 8 }}>組數自動帶上次寫的，可以改。</div>}
      {manage && (
        <>
          <div style={sub}>再加一項</div>
          <div className="flex flex-wrap" style={{ gap: 8 }}>{left.map((n) => <button key={n} aria-label={`加${n}`} onClick={() => add(n)} style={{ ...btn, minHeight: 44, fontSize: 16 }}>{n}</button>)}{!writing && <button onClick={() => setWriting(true)} style={{ ...btn, minHeight: 44, fontSize: 16 }}>自己寫</button>}</div>
          {writing && <div className="flex gap-2" style={{ marginTop: 10 }}>
            <input aria-label="自己寫一項" value={own} maxLength={20} placeholder="例如：攔網" autoFocus onChange={(ev) => setOwn(ev.target.value)} style={{ ...field, flex: 1 }} />
            <button disabled={!own.trim()} onClick={() => { add(own.trim()); setOwn(""); setWriting(false); }} style={{ ...btn, minHeight: 44, fontSize: 15, opacity: own.trim() ? 1 : 0.4 }}>加</button>
          </div>}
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
  const list = useRef(null);
  const [, label, good] = TALLY_ITEMS.find(([k]) => k === key);
  const began = people.some((e) => tallyOf(e, date, key));
  const n = began ? ballsOn(people, date, key) : want[key] || BALLS[0];
  const most = mostOn(people, date, key);
  const put = (id, text) => {
    const ok = text === "" ? null : Number(text);
    if (ok !== null && (!Number.isInteger(ok) || ok < 0 || ok > n)) return;
    onTally(id, date, key, ok === null ? null : { n, ok });
  };
  const jump = (from) => {
    const all = [...list.current.querySelectorAll("input")];
    const to = all[all.indexOf(from) + 1];
    if (to) to.focus();
  };
  const type = (id, el) => {
    const text = el.value.trim();
    put(id, text);
    const ok = Number(text);
    if (/^\d+$/.test(text) && ok <= n && (text.length >= String(n).length || ok === 0 || ok * 10 > n)) jump(el);
  };
  return (
    <>
      <div className="flex" style={{ gap: 6 }}>{TALLY_ITEMS.map(([k, l]) => <button key={k} aria-pressed={key === k} onClick={() => setKey(k)} style={{ ...choose(key === k), flex: 1, minHeight: 46, fontSize: 16 }}>{l}</button>)}</div>
      <div className="flex items-center" style={{ gap: 6, marginTop: 14 }}>
        <span style={{ flex: 1, fontSize: 16 }}>每個人{label}幾顆？</span>
        {BALLS.map((b) => <button key={b} disabled={!manage || b < most} aria-label={`每人 ${b} 顆`} aria-pressed={n === b} onClick={() => { setWant({ ...want, [key]: b }); onBalls(date, key, b); }} style={{ ...choose(n === b), minWidth: 48, minHeight: 44, fontSize: 16, opacity: b < most ? 0.4 : 1 }}>{b}</button>)}
      </div>
      <div style={{ ...note, marginTop: 10 }}>{key === "receive" ? "填到位幾顆。怎樣算到位照你們平常的講法，每次用同一個標準。" : "填發進幾顆。"}沒測到的人空著。{manage && `填完會自動跳到下一個人${n >= 10 ? `，只有 ${Array.from({ length: Math.floor(n / 10) }, (_, i) => i + 1).join(" 和 ")} 顆要自己點下一格` : ""}。`}</div>
      <div ref={list} style={{ marginTop: 6 }}>
        {people.map((e) => {
          const had = tallyOf(e, date, key);
          return (
            <label key={e.id} className="flex items-center" style={{ ...line, padding: "7px 0" }}>
              <span style={{ flex: 1, fontSize: 17 }}>{e.name}</span>
              <input inputMode="numeric" disabled={!manage} aria-label={`${e.name}${good}幾顆`} value={had ? had.ok : ""} onFocus={(ev) => ev.target.select()} enterKeyHint="next" onKeyDown={(ev) => { if (ev.key === "Enter") jump(ev.target); }} onChange={(ev) => type(e.id, ev.target)} style={{ ...field, width: 64, minHeight: 44, scrollMarginBottom: 120, textAlign: "center", fontSize: 18, fontWeight: 700 }} />
              <span style={{ width: 44, paddingLeft: 8, color: C.muted }}>／{n}</span>
            </label>
          );
        })}
      </div>
      <button onClick={onSee} style={{ ...act, marginTop: 16 }}>看每個人的變化</button>
    </>
  );
}

const LABEL_TONE = { 缺人: C.red, 不會來: C.red, 會來: C.green };
export function DateStrip({ dates, date, today, label, onPick, game = null }) {
  const box = useRef(null);
  useEffect(() => {
    const el = box.current && box.current.querySelector("[aria-pressed=true]");
    if (el) box.current.scrollLeft = el.offsetLeft - box.current.offsetLeft - 4;
  }, [date, dates.length]);
  const match = game && <div key="game" style={{ ...choose(false), cursor: "default", flex: "1 0 62px", minHeight: 54, padding: "4px 2px", textAlign: "center" }}><span style={{ display: "block", fontSize: 17 }}>{dayText(game.date).split("（")[0]}</span><b style={{ display: "block", fontSize: 14 }}>比賽</b></div>;
  const gameAt = game ? dates.filter((d) => d < game.date).length : -1;
  return (
    <div ref={box} role="group" aria-label="哪一次練習" className="flex" style={{ gap: 6, overflowX: "auto", paddingBottom: 6 }}>
      {dates.map((d, i) => {
        const n = daysTo(today, d);
        return [i === gameAt && match, (
          <button key={d} aria-pressed={d === date} aria-label={dayText(d)} onClick={() => onPick(d)} style={{ ...choose(d === date), flex: "1 0 62px", minHeight: 54, padding: "4px 2px" }}>
            <span style={{ display: "block", fontSize: 17 }}>{dayText(d).split("（")[0]}</span>
            <span style={{ display: "block", fontSize: 14, fontWeight: 400, ...(LABEL_TONE[label(d)] ? { color: LABEL_TONE[label(d)], fontWeight: 700 } : {}) }}>{label(d) || (n === 0 ? "今天" : n === 1 ? "明天" : n < 0 ? "練過了" : WEEK[weekdayOf(d)])}</span>
          </button>
        )];
      })}
      {gameAt === dates.length && match}
    </div>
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
