import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { dateOf } from "../../domain/match/game.js";
import { PARTS } from "../../domain/match/parts.js";
import { comingDates, dayText, nextGameOf, practiceOf } from "../../domain/practice/practice.js";
import { whatText } from "../../domain/practice/jobs.js";
import { keeperOf, recordText } from "../../domain/practice/keeper.js";
import { openSlots, picksOn, setPick, slotTeam, slotText, withHelpers, withPicks } from "../../domain/practice/picks.js";
import { BackHead } from "../components/BackHead.jsx";
import { AssignRecord } from "./SidePick.jsx";
import { RecordLesson } from "./RecordLesson.jsx";
import { act, btn, field, flat, link, note, plainBtn, sub, tint } from "../theme.js";

const big = { fontSize: 25, fontWeight: 800, lineHeight: 1.3 };
const line = { display: "flex", alignItems: "center", gap: 10, padding: "10px 0", borderBottom: `1px solid ${C.edge}`, fontSize: 16 };
const small = { ...btn, minHeight: 44, fontSize: 15 };
const TROUBLE = [["按錯了", "按「上一步」，或點那一球改"], ["來不及看是誰", "按「先跳過，記下一球」，打完再補名字"], ["有人要先離開", "在記分畫面按「交給別人記」，比分不會不見"]];
const Line = ({ name, text, children }) => <div style={line}><div style={{ flex: 1, minWidth: 0 }}><b>{name}</b><div style={note}>{text}</div></div>{children}</div>;

export function RecordPage({ team, games, me, helpers = [], setsOn, livesOn, late = [], personOf, newTo, nameBy = () => "", onPractice, onRecord, onResume, onNames }) {
  const [view, setView] = useState(null);
  const [copied, setCopied] = useState(null);
  const practice = practiceOf(team);
  const today = dateOf();
  const [date] = comingDates(practice.plan, today, nextGameOf(games, team.id, today));
  const go = (v) => { setView(v); window.scrollTo(0, 0); };
  if (view === "lesson") return <div style={flat}><BackHead text="怎麼記" onBack={() => go(null)} /><RecordLesson onDone={() => go(null)} /></div>;

  const sent = date && practice.pubs[date] && practice.pubs[date].teams.length ? practice.pubs[date] : null;
  const learn = <button onClick={() => go("lesson")} style={{ ...plainBtn, marginTop: 12 }}>怎麼記，練習 5 球</button>;
  const again = late.length > 0 && (
    <>
      <div style={sub}>上次還沒補完</div>
      {late.map((x) => <Line key={x.id} name={`${x.name}第 ${x.setNo} 局`} text={`有 ${x.unnamed} 球還沒寫是誰`}><button onClick={() => onNames(x.id)} style={{ ...small, ...tint }}>補名字</button></Line>)}
    </>
  );
  if (!sent) {
    return (
      <div style={flat}>
        {date && <b style={{ fontSize: 16 }}>{dayText(date)}練習</b>}
        <div style={big}>{date ? "隊伍還在排" : "還沒有排練習日"}</div>
        <div style={note}>管理員發給大家以後，這裡就能分配誰來記錄。</div>
        {learn}{again}
      </div>
    );
  }

  const picks = picksOn(practice, date);
  const pub = withPicks(sent, picks);
  const nameOf = (id) => (withHelpers(team.roster, picks).find((e) => e.id === id) || helpers.find((e) => e.id === id) || {}).name || "？";
  const label = (id) => (id === me.id ? "你自己" : nameOf(id));
  const onPick = (id, pick) => onPractice((p) => setPick(p, date, id, { ...pick, ...(team.roster.some((e) => e.id === id) ? {} : { name: id === me.id ? me.name : nameOf(id) }) }));
  const assign = (key) => go({ assign: key });
  if (view && "assign" in view) return <div style={flat}><BackHead text="誰來記錄" onBack={() => go(null)} /><AssignRecord pub={pub} me={me} nameOf={nameOf} onPick={onPick} start={view.assign} /></div>;

  const n = pub.teams.length;
  const open = openSlots(pub);
  const { phase, setNo, rows, others, scores } = keeperOf({ pub, sets: setsOn(date), lives: livesOn(date), personOf });
  const what = (r) => (!r.what ? r.note : n === 1 && r.what === "all" ? "第 1 隊，每一球都記" : slotText(r, n));
  const mine = rows.find((x) => x.r.id === me.id);
  const fresh = rows.filter((x) => x.by && newTo(x.by));
  const teach = fresh.find((x) => x.r.id !== me.id);
  const unnamed = setsOn(date).filter((x) => x.unnamed);
  const missing = rows.filter((x) => x.state === "none" || x.state === "nolink");
  const start = mine && mine.r.what ? () => onRecord(date, mine.r) : null;
  const text = recordText(pub, date, (id) => (id === me.id ? me.name : nameOf(id)));
  const copy = async () => { try { await navigator.clipboard.writeText(text); setCopied("ok"); } catch { setCopied(text); } };
  const swap = (x) => <button aria-label={`${label(x.r.id)}換人`} onClick={() => assign(x.r.id)} style={small}>換人</button>;
  const lacks = open.missing.map((s) => <Line key={s.slot} name={n === 1 && s.what === "all" ? "第 1 隊，每一球都記" : slotText(s, n)} text="還沒有人"><button onClick={() => assign(`s${s.slot}`)} style={{ ...small, ...tint }}>找人</button></Line>);
  const noLink = "還沒有自己的連結，請管理員傳給她";
  const head = (t) => <><b style={{ fontSize: 16 }}>{dayText(date)}練習</b><div style={big}>{t}</div></>;

  if (phase === "before") {
    return (
      <div style={flat}>
        {head(open.lack ? `記錄還缺 ${open.lack} 個人` : "記錄的人夠了")}
        <div style={sub}>誰記什麼</div>
        {rows.map((x) => (
          <Line key={x.r.id} name={what(x.r)} text={<>{label(x.r.id)}{x.state === "nolink" ? <b style={{ color: C.red }}>，{noLink}</b> : fresh.includes(x) && <b style={{ color: C.red }}>{x.r.id === me.id ? "，第一次記，先練 5 球" : "，第一次記，先教她"}</b>}</>}>{swap(x)}</Line>
        ))}
        {lacks}
        {open.lack > 0 ? <button onClick={() => assign(null)} style={{ ...act, marginTop: 14 }}>找人來記</button>
          : teach ? <button onClick={() => go("lesson")} style={{ ...act, marginTop: 14 }}>教{nameOf(teach.r.id)}怎麼記</button>
            : start && <button onClick={start} style={{ ...act, marginTop: 14 }}>開始記</button>}
        {start && (open.lack > 0 || teach) && <button onClick={start} style={{ ...plainBtn, marginTop: 10 }}>開始記</button>}
        {(open.lack > 0 || !teach) && learn}
        {rows.length > 0 && <button onClick={copy} style={{ ...plainBtn, marginTop: 10 }}>{copied === "ok" ? "✓ 複製好了" : "複製文字貼到群組"}</button>}
        {copied && copied !== "ok" ? <textarea readOnly rows={3} value={copied} aria-label="貼到群組的文字" style={{ ...field, marginTop: 8 }} /> : rows.length > 0 && <div style={{ ...note, marginTop: 6 }}>{text}</div>}
        <div style={sub}>開打前看一下</div>
        <ol style={{ margin: 0, paddingLeft: 22, fontSize: 16, lineHeight: 1.8, listStyle: "decimal" }}><li>手機有沒有電、有沒有網路</li><li>誰先發球</li><li>場上六個人對不對</li></ol>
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
                : x.r.id === me.id && start ? <button onClick={start} style={{ ...small, ...tint }}>開始記</button> : <b style={{ color: C.red }}>{x.state === "nolink" ? "沒有連結" : "還沒開始"}</b>}
          </Line>
        ))}
        {others.map((x) => <Line key={x.by} name={`${x.squad ? `${slotTeam({ team: x.squad - 1 }, n)}，` : ""}${x.part && PARTS[x.part] ? whatText(x.part) : "每一球都記"}`} text={<>{nameBy(x.by)}{!x.part && <b style={{ color: C.ink }}>，{x.us}：{x.them}</b>}</>}><b style={{ color: C.green }}>正在記</b></Line>)}
        {lacks}
        {missing.filter((x) => x.r.id !== me.id).map((x) => (
          <div key={x.r.id} style={{ background: C.paper, borderRadius: 10, padding: 12, marginTop: 12, fontSize: 16 }}>
            <b>{x.state === "nolink" ? `${nameOf(x.r.id)}現在不能記` : `去提醒${nameOf(x.r.id)}`}</b>
            <div style={note}>{x.state === "nolink" ? `${noLink}，或先換人。` : "請她打開「練習」，按「開始記」。已經在記的話，看她的手機有沒有網路。"}</div>
          </div>
        ))}
        <button onClick={() => assign(null)} style={{ ...link, minHeight: 44, marginTop: 6 }}>換人記</button>
        <div style={{ ...sub, marginTop: 8 }}>遇到狀況</div>
        {TROUBLE.map(([t, s]) => <Line key={t} name={t} text={s} />)}
        {learn}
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
      {start && <button onClick={start} style={{ ...act, marginTop: 14 }}>記下一局</button>}
      <button onClick={() => assign(null)} style={{ ...link, minHeight: 44 }}>下一局換人記</button>
      {learn}{again}
    </div>
  );
}
