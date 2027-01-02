import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { spotOf } from "../../domain/practice/jobs.js";
import { chooseRecord, lackText, mentorOf, openSlots, recordersOf, sideOf, slotText } from "../../domain/practice/picks.js";
import { squadName } from "../../domain/practice/squads.js";
import { LearnRecord } from "./RecordLesson.jsx";
import { act, choose, link, note, sub } from "../theme.js";

const grid = (n) => ({ display: "grid", gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, gap: 8 });
const nameCell = (on) => ({ ...choose(on), minHeight: 48, fontSize: 16, overflowWrap: "anywhere" });
const row = { display: "flex", gap: 10, width: "100%", minHeight: 48, alignItems: "center", padding: "8px 0", fontSize: 16, border: "none", borderBottom: `1px solid ${C.edge}`, background: "none", fontFamily: "inherit", color: C.ink, textAlign: "left" };
const box = { background: C.paper, borderRadius: 10, padding: 12, marginTop: 12, fontSize: 16 };
const isSet = (t) => t.lineup.court.length > 0 && t.lineup.court.every(Boolean);

function Choice({ on, label, text, onClick }) {
  return (
    <button aria-pressed={on} onClick={onClick} style={{ ...choose(on), display: "block", width: "100%", minHeight: 64, marginTop: 8, padding: "10px 14px", textAlign: "left" }}>
      <b style={{ display: "block", fontSize: 17 }}>{label}</b><span style={{ fontSize: 14.5, fontWeight: 400 }}>{text}</span>
    </button>
  );
}

export function StartRecord({ pub, r, onRecord }) {
  const n = pub.teams.length;
  const ready = n > 2 ? pub.teams.filter(isSet).length > 1 : isSet(pub.teams[r.team]);
  return (
    <div style={box}>
      <b>你{n > 1 ? "幫" : ""}{slotText(r, n)}</b>
      {n > 2 && <div style={note}>開始時再選現在是哪兩隊打。</div>}
      {ready ? <button onClick={() => onRecord(r)} style={{ ...act, marginTop: 10 }}>開始記</button> : <div style={{ ...note, marginTop: 6 }}>站位排好以後，這裡會出現「開始記」。</div>}
      <LearnRecord what={r.what} />
    </div>
  );
}

export function SideChoice({ pub, me, roster, nameOf, powerOf, onPick, onOpen, onRecord }) {
  const [other, setOther] = useState(false);
  const learn = (pub.learn || []).find((x) => x.id === me.id);
  const ball = (pub.help || []).some((x) => x.id === me.id && x.do === "ball");
  const rec = recordersOf(pub).find((x) => x.id === me.id);
  const best = mentorOf(pub, me, roster, powerOf);
  const who = learn ? { id: learn.who, team: learn.team } : best;
  const spot = who && spotOf(roster.find((e) => e.id === who.id) || {}, (pub.teams[who.team] || { lineup: {} }).lineup);
  const put = (on, pick) => { setOther(!on && pick.do === "learn" && !pick.who); onPick(on ? { do: "" } : pick); };
  const study = (x) => { setOther(false); onPick({ do: "learn", team: x.team, who: x.id }); };
  const everyone = pub.teams.flatMap((t, team) => t.ids.map((id) => ({ id, team })));
  return (
    <div role="group" aria-label="你這次在場邊">
      <div style={{ fontSize: 25, fontWeight: 800, marginTop: 16 }}>你這次在場邊</div>
      <div style={{ fontSize: 16 }}>想做什麼？選一個就好。</div>
      {everyone.length > 0 && <Choice on={!!learn} label={who ? `跟著${nameOf(who.id)}學${spot || "站位"}` : "看場上的人學站位"} text={who ? `看${nameOf(who.id)}每一輪站哪裡` : "選一個跟你打同位置的人"}
        onClick={() => (learn ? onPick({ do: "" }) : who ? study(who) : setOther(true))} />}
      {learn && pub.teams[learn.team] && isSet(pub.teams[learn.team]) && <button onClick={() => onOpen(learn.team, "sheet")} style={{ ...act, marginTop: 8 }}>看六輪怎麼站</button>}
      {learn && !other && everyone.length > 1 && <button onClick={() => setOther(true)} style={{ ...link, minHeight: 44 }}>換別人看</button>}
      {other && <div role="group" aria-label="看誰學" style={{ ...grid(3), marginTop: 8 }}>{everyone.map((x) => <button key={`${x.team}${x.id}`} aria-pressed={!!learn && learn.who === x.id} onClick={() => study(x)} style={nameCell(!!learn && learn.who === x.id)}>{nameOf(x.id)}</button>)}</div>}
      <Choice on={ball} label="在旁邊練球" text="不知道練什麼，可以來問管理者" onClick={() => put(ball, { do: "ball" })} />
      <Choice on={!!rec} label="幫忙記錄" text={lackText(openSlots(pub))} onClick={() => put(!!rec, chooseRecord(pub))} />
      {rec && <StartRecord pub={pub} r={rec} onRecord={onRecord} />}
    </div>
  );
}

export function RestRecord({ pub, id, onPick, onRecord }) {
  const rec = recordersOf(pub).find((x) => x.id === id);
  return (
    <div style={{ marginTop: 12 }}>
      <div style={sub}>沒輪到你這隊打的時候</div>
      <Choice on={!!rec} label="幫忙記錄" text={lackText(openSlots(pub))} onClick={() => onPick(rec ? { do: "" } : chooseRecord(pub))} />
      {rec && <StartRecord pub={pub} r={rec} onRecord={onRecord} />}
    </div>
  );
}

const lackLine = (open, n) => (n !== 2 || open.missing.length !== 1 ? `缺 ${open.lack} 人` : `${squadName(open.missing[0].side)}缺 1 人`);

export function SideList({ pub, helpers, nameOf, isAway, manage, onPick }) {
  const [deep, setDeep] = useState(false);
  const n = pub.teams.length;
  const open = openSlots(pub);
  const side = sideOf(pub, isAway);
  const names = (list) => list.map((x) => nameOf(x.id)).join("、");
  const resting = n > 2 ? pub.teams.flatMap((t) => t.ids).filter((id) => !isAway(id) && !side.record.some((r) => r.id === id)) : [];
  const list = [...side.waiting.map((x) => x.id), ...(deep ? resting : [])];
  return (
    <>
      <div style={{ ...row, fontSize: 17 }}><b style={{ flex: 1 }}>記錄 {open.have}／{open.need}</b>{open.lack > 0 && <b style={{ color: C.red }}>{lackLine(open, n)}</b>}</div>
      {side.record.map((r) => (
        <div key={r.id} style={row}>
          <span style={{ flex: 1 }}><b>{nameOf(r.id)}</b> <span style={note}>{r.what ? slotText(r, n) : r.note}</span></span>
          {manage && <button aria-label={`${nameOf(r.id)}不記了`} onClick={() => onPick(r.id, { do: "" })} style={{ ...link, minHeight: 44, color: C.muted }}>拿掉</button>}
        </div>
      ))}
      {list.length > 0 && (
        <>
          <div style={{ ...note, margin: "12px 0 8px" }}>{manage ? (open.lack ? "還沒選的人，點名字就補上" : "還沒選的人。記錄夠了，點名字還是可以一起記") : "還沒選的人"}</div>
          <div role="group" aria-label="還沒選的人" style={grid(4)}>{list.map((id) => <button key={id} disabled={!manage} onClick={() => onPick(id, chooseRecord(pub))} style={nameCell(false)}>{nameOf(id)}</button>)}</div>
        </>
      )}
      {manage && resting.length > 0 && !deep && <button onClick={() => setDeep(true)} style={{ ...link, minHeight: 44 }}>從隊上找人記，沒上場的時候記</button>}
      {[["學習", side.learn], ["在旁邊練球", side.ball], ["幫忙練陣型", side.form]].filter(([, l]) => l.length).map(([l, x]) => <div key={l} style={row}><b style={{ flex: 1, whiteSpace: "nowrap" }}>{l}</b><span>{names(x)}</span></div>)}
      {helpers.length > 0 && <div style={sub}>球經</div>}
      {helpers.map((h) => <div key={h.id} style={row}><b style={{ flex: 1 }}>{h.name}</b><span>{h.text}</span></div>)}
    </>
  );
}
