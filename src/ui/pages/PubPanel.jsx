import { useState } from "react";
import { C, MODE_LABEL, MODE_DESC, ZONE_NAME } from "../../foundation/constants.js";
import { isWaiting, jobTrouble, spotsOf, whatText } from "../../domain/practice/jobs.js";
import { FOCUS, helperLines, squadName } from "../../domain/practice/squads.js";
import { PARTS } from "../../domain/match/parts.js";
import { CourtBox } from "../components/CourtBox.jsx";
import { LearnRecord } from "./RecordLesson.jsx";
import { RestRecord, SideChoice } from "./SidePick.jsx";
import { withHelpers, withPicks } from "../../domain/practice/picks.js";
import { act, btn, link, note, plainBtn, sub } from "../theme.js";

const clock = (ms) => new Date(ms).toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit", hour12: false });
const big = { fontSize: 25, fontWeight: 800, marginTop: 16 };

const box = { background: C.paper, borderRadius: 10, padding: 12, marginTop: 12, fontSize: 16 };
const isSet = (t) => t.lineup.court.length > 0 && t.lineup.court.every(Boolean);

function Learn({ x, pub, roster, nameOf, onOpen }) {
  const t = pub.teams[x.team];
  if (jobTrouble(x, pub.teams, nameOf)) return <div><div style={big}>你這次在場下學習</div><div style={{ fontSize: 16 }}>跟誰學還在改，問一下管理員。</div></div>;
  const { spot } = spotsOf(t, roster).find((y) => y.id === x.who) || {};
  const who = nameOf(x.who);
  return (
    <div>
      <div style={big}>你這次學{spot || "站位"}</div>
      <div style={{ fontSize: 17 }}>跟著{squadName(x.team)}的<b>{who}</b>看</div>
      <div style={box}>
        <b>{x.sub ? `等一下你會換${nameOf(x.sub)}上去` : "這次整場在場下看"}</b>
        <div style={note}>{!x.sub ? `先看懂${who}每一輪站哪裡。` : x.sub === x.who ? `換上去就站${who}當時站的地方。` : `換上去就站${nameOf(x.sub)}當時站的地方。${who}還在場上，可以看她。`}</div>
      </div>
      {isSet(t) ? <button onClick={() => onOpen(x.team, "sheet")} style={{ ...act, marginTop: 12 }}>看六輪怎麼站</button> : <div style={{ ...note, marginTop: 10 }}>這一隊的站位排好以後，這裡就能看六輪怎麼站。</div>}
    </div>
  );
}

const Help = ({ x, pub }) => (x.do === "ball" ? (
  <div><div style={big}>你這次在旁邊練球</div>{x.note ? <div style={{ fontSize: 17 }}>練<b>{x.note}</b></div> : <div style={note}>不知道練什麼，可以來問管理者</div>}</div>
) : (
  <div>
    <div style={big}>你這次幫忙練陣型</div>
    <div style={{ fontSize: 17 }}>{jobTrouble(x, pub.teams, () => "") ? "幫哪一隊還在改，問一下管理員。" : <>幫<b>{squadName(x.team)}</b>練</>}</div>
    <div style={box}><b>站在對面</b><div style={note}>發球或把球打過去，讓她們練接發和防守的站位。</div></div>
  </div>
));

const HOW = {
  all: "先按怎麼得分或失分，再點是誰。按錯可以退回上一步。",
  score: "只按怎麼得分或失分，不用點是誰。按錯可以退回上一步。",
};
function Writer({ r, pub, nameOf, onRecord }) {
  if (isWaiting(r)) return <div><div style={big}>你這次先在場邊</div><div style={{ fontSize: 16 }}>什麼時候換上去，聽管理員說。</div></div>;
  const t = r.what && !jobTrouble(r, pub.teams, nameOf) ? pub.teams[r.team] : null;
  return (
    <div>
      <div style={big}>你這次幫忙記錄</div>
      {!t ? <div style={{ fontSize: 16 }}>{r.note || "要記哪一隊，問一下管理員。"}</div> : (
        <>
          <div style={{ fontSize: 17 }}>幫<b>{squadName(r.team)}</b><b>{whatText(r.what)}</b></div>
          <div style={box}><b>一球打完再按</b><div style={note}>{HOW[r.what] || `${PARTS[r.what].tip}比分由另一個人記。`}</div></div>
          {isSet(t) ? <button onClick={() => onRecord(r.team, r.what)} style={{ ...act, marginTop: 12 }}>開始記</button> : <div style={{ ...note, marginTop: 10 }}>這一隊的站位排好以後，這裡會出現「開始記」。</div>}
          <LearnRecord what={r.what} />
        </>
      )}
    </div>
  );
}

export function PubPanel({ pub: sent, roster: everyone, picks = {}, playerId, away = false, powerOf, onPick = null, onOpen, onRecord = () => {} }) {
  const [anew, setAnew] = useState(false);
  const pub = sent && withPicks(sent, picks);
  const roster = withHelpers(everyone, picks);
  if (!pub) return <div style={{ marginTop: 16 }}><b style={{ fontSize: 18 }}>這次的隊伍還在排</b><div style={note}>排好發布以後，會出現在這裡。</div></div>;
  const nameOf = (id) => (roster.find((e) => e.id === id) || {}).name || "";
  const mine = pub.teams.map((t, i) => ({ t, i })).filter(({ t }) => !away && t.ids.includes(playerId));
  const jobIn = (list) => (away ? null : (list || []).find((x) => x.id === playerId));
  const rec = jobIn(pub.record);
  const help = jobIn(pub.help);
  const learn = jobIn(pub.learn);
  const mySpot = roster.find((e) => e.id === playerId);
  const arranged = (help || learn || (rec && !isWaiting(rec))) && !(picks[playerId] && picks[playerId].do !== "job");
  const choosing = !!onPick && !!mySpot && pub.teams.length > 0 && !mine.length && !!(rec || help || learn) && (!arranged || anew);
  const start = (r) => onRecord(r.team === undefined ? null : r.team, r.what, r);
  const placed = away && [...pub.teams.flatMap((t) => t.ids), ...[pub.record, pub.help, pub.learn].flatMap((l) => (l || []).map((x) => x.id))].includes(playerId);
  const spot = ({ t }) => {
    const slot = t.lineup.court.indexOf(playerId);
    const role = (t.lineup.who[playerId] || {}).role;
    if (slot >= 0) return `${role ? `${role}，` : ""}從${ZONE_NAME[slot + 1].split("・")[0]}（${slot + 1} 號位）開始`;
    return t.lineup.liberoId === playerId ? "自由球員" : "替補";
  };
  return (
    <>
      {pub.at !== pub.first && <div role="note" style={{ ...note, marginTop: 12 }}>隊伍在 {clock(pub.at)} 改過，這是最新的。</div>}
      {away && <div><div style={big}>你這次請假</div>{placed && <div style={{ fontSize: 16 }}>原本有排你，管理員會再找人補。</div>}</div>}
      {mine.map((x) => (
        <div key={x.i}>
          <div style={big}>你在{squadName(x.i)}</div>
          <div style={{ fontSize: 16 }}>{spot(x)}</div>
          {x.t.note && <div style={{ fontSize: 16, marginTop: 4 }}><b>要注意</b>{" "}{x.t.note}</div>}
          {x.t.lineup.mode && <div style={{ marginTop: 14 }}><b style={{ fontSize: 20 }}>{MODE_LABEL[x.t.lineup.mode]}</b><div style={note}>{MODE_DESC[x.t.lineup.mode]}</div></div>}
          <div style={{ marginTop: 10 }}><CourtBox lineup={x.t.lineup} nameOf={nameOf} me={playerId} /></div>
          <button onClick={() => onOpen(x.i, "flow")} style={{ ...act, marginTop: 12 }}>先發球、先接發怎麼走</button>
          <button onClick={() => onOpen(x.i, "sheet")} style={{ ...plainBtn, marginTop: 8 }}>六輪全圖</button>
        </div>
      ))}
      {mine.length > 0 && onPick && pub.teams.length > 2 && <RestRecord pub={pub} id={playerId} onPick={onPick} onRecord={start} />}
      {choosing && <SideChoice pub={pub} me={mySpot} roster={roster} nameOf={nameOf} powerOf={powerOf} onPick={onPick} onOpen={onOpen} onRecord={start} />}
      {!choosing && help && <Help x={help} pub={pub} />}
      {!choosing && learn && <Learn x={learn} pub={pub} roster={roster} nameOf={nameOf} onOpen={onOpen} />}
      {!choosing && !mine.length && rec && pub.teams.length > 0 && <Writer r={rec} pub={pub} nameOf={nameOf} onRecord={onRecord} />}
      {onPick && mySpot && arranged && !anew && !mine.length && pub.teams.length > 0 && <button onClick={() => setAnew(true)} style={{ ...link, minHeight: 44 }}>想做別的</button>}
      {pub.drills && (
        <div role="group" aria-label="這次練什麼">
          <div style={sub}>這次練什麼</div>
          {pub.drills.map((d) => <div key={d.name} style={{ fontSize: 16, lineHeight: 1.8, fontWeight: d.name === FOCUS ? 700 : 400 }}>{d.name}{d.note && <span style={note}>{" "}{d.note}</span>}</div>)}
        </div>
      )}
      <div style={sub}>這次的隊伍</div>
      {!pub.teams.length && <div style={note}>還沒分隊。</div>}
      {pub.teams.map((t, i) => {
        const open = !mine.length && t.lineup.court.some(Boolean);
        const names = open ? t.ids.filter((id) => !t.lineup.court.includes(id) && id !== t.lineup.liberoId) : t.ids;
        return (
          <div key={i} style={{ borderBottom: `1px solid ${C.edge}`, padding: "10px 0" }}>
            <div className="flex items-center gap-2">
              <div style={{ flex: 1 }}><b style={{ fontSize: 16 }}>{squadName(i)}</b>{MODE_LABEL[t.lineup.mode] && <span style={{ marginLeft: 8, fontSize: 15 }}>{MODE_LABEL[t.lineup.mode]}</span>}{names.length > 0 && <div style={note}>{open ? "替補：" : ""}{names.map((id) => nameOf(id) || "？").join("、")}</div>}</div>
              <button aria-label={`看${squadName(i)}怎麼站`} onClick={() => onOpen(i, "flow")} style={{ ...btn, minHeight: 44 }}>看怎麼站</button>
            </div>
            {open && <div style={{ marginTop: 8 }}><CourtBox lineup={t.lineup} nameOf={nameOf} /></div>}
          </div>
        );
      })}
      {pub.teams.length > 0 && helperLines(pub, roster).map((l) => <div key={l} style={{ ...note, marginTop: 10 }}>{l}</div>)}
    </>
  );
}
