import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { dateOf } from "../../domain/match/game.js";
import { PARTS } from "../../domain/match/parts.js";
import { comingDates, countLeft, dayText, nextGameOf, practiceOf } from "../../domain/practice/practice.js";
import { whatText } from "../../domain/practice/jobs.js";
import { keeperOf, recordText } from "../../domain/practice/keeper.js";
import { chooseRecord, comesOn, flipLeave, openSlots, picksOn, recordLine, recordersOf, setPick, slotTeam, slotText, withHelpers, withPicks } from "../../domain/practice/picks.js";
import { LESSONS } from "../recordLesson.js";
import { BackHead } from "../components/BackHead.jsx";
import { AssignRecord } from "./AssignRecord.jsx";
import { PairPick } from "./PairPick.jsx";
import { Count, DateStrip } from "./PracticeParts.jsx";
import { PubPanel } from "./PubPanel.jsx";
import { RecordLesson } from "./RecordLesson.jsx";
import { ACCENT, act, btn, choose, field, flat, link, note, plainBtn, sub, tint } from "../theme.js";

const big = { fontSize: 25, fontWeight: 800, lineHeight: 1.3 };
const ask = { fontSize: 22, fontWeight: 800, marginTop: 16 };
const line = { display: "flex", alignItems: "center", gap: 10, padding: "10px 0", borderBottom: `1px solid ${C.edge}`, fontSize: 16 };
const small = { ...btn, minHeight: 44, fontSize: 15 };
const TROUBLE = [["按錯了", "按「上一步」，或點那一球改"], ["來不及看是誰", "按「先跳過，記下一球」，打完再補名字"], ["有人要先離開", "在記分畫面按「交給別人記」，比分不會不見"]];
const Line = ({ name, text, children }) => <div style={line}><div style={{ flex: 1, minWidth: 0 }}><b>{name}</b><div style={note}>{text}</div></div>{children}</div>;
const Done = ({ text, lack = "", onClick }) => (
  <div style={{ ...line, padding: "4px 0" }}>
    <span style={{ flex: 1 }}><b style={{ color: C.green }}>✓</b> {text}{lack && <b style={{ color: C.red }}>{text ? "，" : ""}{lack}</b>}</span>
    <button aria-label={`改：${text || lack}`} onClick={onClick} style={{ ...link, minHeight: 44, padding: "10px 4px" }}>改</button>
  </div>
);
const Two = ({ label, list }) => <div role="group" aria-label={label} style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 8 }}>{list.map(([on, l, run]) => <button key={l} aria-pressed={on} onClick={run} style={{ ...choose(on), minHeight: 52, fontSize: 18, fontWeight: 700 }}>{l}</button>)}</div>;

export function RecordPage({ team, games, me, helpers = [], start = null, at = null, setsOn, livesOn, late = [], personOf, newTo, nameBy = () => "", roundOn = () => null, onPractice, onRecord, onOpen, onResume, onNames }) {
  const practice = practiceOf(team);
  const today = dateOf();
  const game = nextGameOf(games, team.id, today);
  const dates = comingDates(practice.plan, today, game);
  const pubOn = (d) => (practice.pubs[d] && practice.pubs[d].teams.length ? practice.pubs[d] : null);
  const saidOn = (d) => comesOn(practice, me.id, d);
  const pickOn = (d) => (picksOn(practice, d)[me.id] || {}).do || "";
  const [view, setView] = useState(at);
  const [copied, setCopied] = useState(null);
  const [chosen, setChosen] = useState(start);
  const [fix, setFix] = useState(null);
  const [settled, setSettled] = useState(() => dates.filter((d) => pubOn(d) && (saidOn(d) === false || (saidOn(d) && pickOn(d))) && !openSlots(withPicks(pubOn(d), picksOn(practice, d))).lack));
  const [volunteers] = useState(() => Object.fromEntries(dates.map((d) => [d, Object.entries(picksOn(practice, d)).filter(([, x]) => x.do === "record").map(([id]) => id)])));
  const date = dates.includes(chosen) ? chosen : dates[0];
  const go = (v) => { setView(v); window.scrollTo(0, 0); };
  const pickDate = (d) => { setChosen(d); setFix(null); setCopied(null); window.scrollTo(0, 0); };

  const top = <Count game={game} left={game ? countLeft(practice.plan, today, game.date) : 0} />;
  const strip = date && <DateStrip dates={dates} date={date} today={today} game={game} onPick={pickDate} label={(d) => ({ true: "會來", false: "不會來" })[saidOn(d)] || "還沒說"} />;
  const again = late.length > 0 && (
    <>
      <div style={sub}>上次還沒補完</div>
      {late.map((x) => <Line key={x.id} name={`${x.name}第 ${x.setNo} 局`} text={`有 ${x.unnamed} 球還沒寫是誰`}><button onClick={() => onNames(x.id)} style={{ ...small, ...tint }}>補名字</button></Line>)}
    </>
  );
  const picks = date ? picksOn(practice, date) : {};
  const sent = date && pubOn(date);
  const pub = withPicks(sent || { teams: [{ ids: [] }, { ids: [] }], record: [] }, picks);
  const n = pub.teams.length;
  const nameOf = (id) => (withHelpers(team.roster, picks).find((e) => e.id === id) || helpers.find((e) => e.id === id) || {}).name || "？";
  const label = (id) => (id === me.id ? "你" : nameOf(id));
  const put = (p, id, pick) => setPick(p, date, id, { ...pick, ...(team.roster.some((e) => e.id === id) ? {} : { name: id === me.id ? me.name : nameOf(id) }) });
  const held = recordersOf(pub);
  const mineRec = held.find((r) => r.id === me.id);
  const comes = date ? saidOn(date) : null;
  const does = date ? pickOn(date) : "";

  const others = Object.keys(LESSONS).filter((k) => ["all", "serve", "recv", "atk"].includes(k) || held.some((r) => r.what === k));
  const whoOf = (k) => held.filter((r) => r.what === k || (k === "all" && r.what === "score")).map((r) => label(r.id)).join("、");
  const lessonText = (k) => {
    const who = whoOf(k);
    const fresh = held.some((r) => r.what === k && personOf(r.id) && newTo(personOf(r.id)));
    return `${k === "all" ? "大家都先練這個" : who ? `${who}要記` : k === "serve" && whoOf("recv") ? `${whoOf("recv")}現在一起記` : "這次沒有人記"}${fresh && k !== "all" ? "，第一次記" : ""}`;
  };
  const lessons = others.map((k, i) => (
    <button key={k} aria-label={`${whatText(k)}，練 5 球`} onClick={() => go({ lesson: k })} className="flex items-center" style={{ ...btn, width: "100%", minHeight: 64, padding: "10px 14px", marginTop: 10, borderRadius: 12, textAlign: "left", ...(i ? {} : { borderColor: ACCENT }) }}>
      <span style={{ flex: 1 }}><b style={{ display: "block", fontSize: 18 }}>{whatText(k)}</b><span style={note}>{lessonText(k)}</span></span>
      <b style={{ fontSize: 16, color: ACCENT }}>練 5 球</b>
    </button>
  ));
  const how = <><div style={ask}>怎麼記？</div><div style={note}>每種練 5 球。會的可以跳過。</div>{lessons}</>;
  if (view && view.lesson) return <div style={flat}><BackHead text="怎麼記" onBack={() => go(null)} /><RecordLesson key={view.lesson} kind={view.lesson} next={others[others.indexOf(view.lesson) + 1] || null} onNext={(k) => go({ lesson: k })} onDone={() => go(null)} /></div>;
  if (!date) return <div style={flat}>{top}<div style={big}>還沒有排練習日</div><div style={note}>管理員排好以後，會出現在這裡。</div>{how}{again}</div>;
  if (view === "day") return <div style={flat}><BackHead text={`${dayText(date)}練習`} onBack={() => go(null)} /><PubPanel pub={practice.pubs[date]} roster={team.roster} picks={picks} playerId={null} onOpen={(i, k) => onOpen(date, i, k)} /></div>;
  if (view === "pair" && n > 2) return <div style={flat}><BackHead text={`${dayText(date)}記錄`} onBack={() => go(null)} /><PairPick teams={pub.teams} r={mineRec || { side: 0, what: "all" }} round={roundOn(date)} onGo={(i, more) => onRecord(date, i, (mineRec || { what: "all" }).what, more)} /></div>;

  const { phase, setNo, rows, others: extra, scores } = keeperOf({ pub, sets: setsOn(date), lives: livesOn(date), personOf });
  const noLink = "還沒有自己的連結，請管理員傳給她";
  const warn = (id) => ((rows.find((x) => x.r.id === id) || {}).state === "nolink" ? noLink : "");
  const coming = helpers.filter((h) => comesOn(practice, h.id, date) !== false && (picks[h.id] || {}).do !== "rest").map((h) => h.id);
  const onMove = ({ id, slot, out, back }) => onPractice((p) => {
    const left = (q, x) => put(q, x, { do: x === me.id ? "job" : "" });
    const freed = out && out !== id ? (back === undefined ? left(p, out) : put(p, out, { do: "record", slot: back })) : p;
    return id ? put(freed, id, { do: "record", slot }) : freed;
  });
  const assign = (from = null) => <AssignRecord key={date} pub={pub} me={me} canMe={comes !== false && does !== "rest"} said={volunteers[date] || []} helpers={coming} nameOf={nameOf} warn={warn} start={from} onMove={onMove} />;
  if (view && "assign" in view) return <div style={flat}><BackHead text="誰來記" onBack={() => go(null)} /><div style={note}>點名字可以換人。</div>{assign(view.assign)}<button onClick={() => go(null)} style={{ ...act, marginTop: 16 }}>排好了</button></div>;

  const open = openSlots(pub);
  const what = (r) => (!r.what ? r.note : slotText(r, n));
  const keyOf = (r) => (r.slot === undefined ? r.id : `s${r.slot}`);
  const mine = rows.find((x) => x.r.id === me.id);
  const unnamed = setsOn(date).filter((x) => x.unnamed);
  const missing = rows.filter((x) => x.state === "none" || x.state === "nolink");
  const begin = sent && mine && mine.r.what ? () => (n > 2 ? go("pair") : onRecord(date, mine.r.team, mine.r.what)) : null;
  const swap = (x) => <button aria-label={`${label(x.r.id)}換人`} onClick={() => go({ assign: keyOf(x.r) })} style={small}>換人</button>;
  const lacks = open.missing.map((s) => <Line key={s.slot} name={slotText(s, n)} text="還沒有人"><button onClick={() => go({ assign: `s${s.slot}` })} style={{ ...small, ...tint }}>找人</button></Line>);
  const head = (t) => <><b style={{ fontSize: 16 }}>{dayText(date)}練習</b><div style={big}>{t}</div></>;
  const learn = <button onClick={() => go("how")} style={{ ...plainBtn, marginTop: 12 }}>怎麼記，每種練 5 球</button>;
  const days = <><div style={sub}>其他天會不會來</div>{strip}</>;
  if (view === "how") return <div style={flat}><BackHead text="回到記錄" onBack={() => go(null)} />{how}</div>;

  if (phase === "before") {
    const answered = comes === false || (comes && !!does);
    const step = fix || (comes === null ? "comes" : comes && !does ? "help" : !settled.includes(date) ? "who" : "how");
    const text = recordText(pub, date, (id) => (id === me.id ? me.name : nameOf(id)));
    const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied("ok"); } catch { setCopied(text); } };
    const sayComes = (yes) => {
      const by = { id: me.id, name: me.name, at: Date.now() };
      onPractice((p) => flipLeave(p, me.id, date, yes ? null : { ...by, own: true }, by));
      setFix(yes && answered && comes ? "help" : null);
    };
    const sayHelp = (yes) => {
      if (!yes || !["record", "job"].includes(does)) onPractice((p) => put(p, me.id, yes ? chooseRecord(pub) : { do: "rest" }));
      setFix(null);
    };
    const settle = () => { if (sent) setSettled([...settled.filter((d) => d !== date), date]); setFix(null); window.scrollTo(0, 0); };
    return (
      <div style={flat}>
        {top}{strip}
        <b style={{ display: "block", fontSize: 16, marginTop: 10 }}>{dayText(date)}練習</b>
        {step === "comes" ? (
          <>
            <div style={{ ...ask, marginTop: 4 }}>這天會來嗎？</div>
            <Two label="這天會來嗎" list={[[comes === true, "會來", () => sayComes(true)], [comes === false, "不會來", () => sayComes(false)]]} />
          </>
        ) : <Done text={!comes ? "不會來" : step === "help" ? "會來" : does === "rest" ? "會來，想休息" : "會來，可以幫忙記錄"} onClick={() => setFix("comes")} />}
        {step === "help" && (
          <>
            <div style={ask}>能幫忙記錄嗎？</div>
            <Two label="能幫忙記錄嗎" list={[[["record", "job"].includes(does), "可以", () => sayHelp(true)], [does === "rest", "想休息", () => sayHelp(false)]]} />
          </>
        )}
        {step === "who" && (
          <>
            <div style={ask}>誰來記？</div>
            {!sent ? <div style={{ fontSize: 16, marginTop: 4 }}>隊伍還在排。管理員發給大家以後，這裡就能排誰來記。</div> : (
              <>
                <div style={note}>{!comes ? "你不在，先排好誰來記，大家就知道了。" : held.length ? "系統先排好了，點名字可以換人。" : "點「找人」，選一個人。"}</div>
                {assign()}
                <button onClick={settle} style={{ ...act, marginTop: 16 }}>{open.lack ? "先這樣" : "排好了"}</button>
              </>
            )}
          </>
        )}
        {step === "how" && <Done text={recordLine(pub, label)} lack={open.lack ? `還缺 ${open.lack} 個人` : ""} onClick={() => setFix("who")} />}
        {(step === "how" || (step === "who" && !sent)) && how}
        {step === "how" && begin && date === dates[0] && <button onClick={begin} style={{ ...act, marginTop: 16 }}>開始記</button>}
        {step === "how" && held.length > 0 && <button onClick={copy} style={{ ...plainBtn, marginTop: 10 }}>{copied === "ok" ? "✓ 複製好了" : "複製誰來記，貼到群組"}</button>}
        {copied && copied !== "ok" && <textarea readOnly rows={3} value={copied} aria-label="貼到群組的文字" style={{ ...field, marginTop: 8 }} />}
        <button onClick={() => go("day")} style={{ ...link, minHeight: 44, marginTop: 10 }}>看這次練什麼、隊伍怎麼分</button>
        {again}
      </div>
    );
  }

  if (phase === "on") {
    return (
      <div style={flat}>
        {head(mine && mine.live && mine.live.ended ? `第 ${setNo} 局打完了，還沒存` : `第 ${setNo} 局正在打`)}
        {rows.map((x) => (
          <Line key={x.r.id} name={what(x.r)} text={<>{label(x.r.id)}{x.live && !x.live.part && <b style={{ color: C.ink }}>，{x.live.us}：{x.live.them}</b>}</>}>
            {x.state === "on" ? (x.r.id === me.id ? <button onClick={onResume} style={{ ...small, ...tint }}>{x.live.ended ? "去存" : "回去記"}</button> : <b style={{ color: C.green }}>正在記</b>)
              : x.state === "saved" ? <b style={{ color: C.green }}>存好了</b>
                : x.r.id === me.id && begin ? <button onClick={begin} style={{ ...small, ...tint }}>開始記</button> : <b style={{ color: C.red }}>{x.state === "nolink" ? "沒有連結" : "還沒開始"}</b>}
          </Line>
        ))}
        {extra.map((x) => <Line key={x.by} name={`${n > 1 && x.squad ? slotTeam({ team: x.squad - 1 }, n) : ""}${whatText(PARTS[x.part] ? x.part : "all")}`} text={<>{nameBy(x.by)}{!x.part && <b style={{ color: C.ink }}>，{x.us}：{x.them}</b>}</>}><b style={{ color: C.green }}>正在記</b></Line>)}
        {lacks}
        {missing.filter((x) => x.r.id !== me.id).map((x) => (
          <div key={x.r.id} style={{ background: C.paper, borderRadius: 10, padding: 12, marginTop: 12, fontSize: 16 }}>
            <b>{x.state === "nolink" ? `${nameOf(x.r.id)}現在不能記` : `去提醒${nameOf(x.r.id)}`}</b>
            <div style={note}>{x.state === "nolink" ? `${noLink}，或先換人。` : "請她打開「練習」，按「開始記」。已經在記的話，看她的手機有沒有網路。"}</div>
          </div>
        ))}
        <button onClick={() => go({ assign: null })} style={{ ...link, minHeight: 44, marginTop: 6 }}>換人記</button>
        <div style={{ ...sub, marginTop: 8 }}>遇到狀況</div>
        {TROUBLE.map(([t, s]) => <Line key={t} name={t} text={s} />)}
        {learn}{days}
      </div>
    );
  }

  const saved = rows.filter((x) => x.state === "saved");
  const jobs = unnamed.length + missing.length;
  return (
    <div style={flat}>
      {head(`第 ${setNo} 局打完了`)}
      {scores.map((x) => <div key={x.id} style={{ fontSize: scores.length > 1 ? 22 : 36, fontWeight: 800, marginTop: 4 }}>{scores.length > 1 && x.squad ? `第 ${x.squad} 隊 ` : ""}{x.us}：{x.them}</div>)}
      <div style={sub}>{jobs ? `還有 ${jobs} 件沒弄` : "都弄好了"}</div>
      {unnamed.map((x) => (
        <Line key={x.id} name={`${n > 1 && x.squad ? `第 ${x.squad} 隊` : ""}第 ${x.setNo} 局有 ${x.unnamed} 球還沒寫是誰`} text={x.mine ? "問場上的人，或看影片再補" : `${nameBy(x.by)}記的，請她打開「比賽」補`}>
          {x.mine && <button onClick={() => onNames(x.id)} style={{ ...small, ...tint }}>補名字</button>}
        </Line>
      ))}
      {missing.map((x) => <Line key={x.r.id} name={what(x.r)} text={`${label(x.r.id)}，${x.state === "nolink" ? noLink : "這一局沒有存到"}`}>{swap(x)}</Line>)}
      {saved.length > 0 && <div style={sub}>已經好了</div>}
      {saved.map((x) => <Line key={x.r.id} name={what(x.r)} text={label(x.r.id)}><b style={{ color: C.green }}>存好了</b></Line>)}
      {begin && <button onClick={begin} style={{ ...act, marginTop: 14 }}>記下一局</button>}
      <button onClick={() => go({ assign: null })} style={{ ...link, minHeight: 44 }}>下一局換人記</button>
      {learn}{days}{again}
    </div>
  );
}
