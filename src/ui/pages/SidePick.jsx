import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { spotOf, whatText } from "../../domain/practice/jobs.js";
import { chooseRecord, lackText, mentorOf, openSlots, recordersOf, sideOf, slotTeam, slotText } from "../../domain/practice/picks.js";
import { squadName } from "../../domain/practice/squads.js";
import { act, choose, link, note, plainBtn, sub } from "../theme.js";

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
      <b>你記{slotTeam(r, n)}，{whatText(r.what)}</b>
      {n > 2 && <div style={note}>開始時再選現在是哪兩隊打。</div>}
      {ready ? <button onClick={() => onRecord(r)} style={{ ...act, marginTop: 10 }}>開始記</button> : <div style={{ ...note, marginTop: 6 }}>站位排好以後，這裡會出現「開始記」。</div>}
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

export function AssignRecord({ pub, me, nameOf, onPick }) {
  const n = pub.teams.length;
  const open = openSlots(pub);
  const held = recordersOf(pub);
  const [at, setAt] = useState(null);
  const [who, setWho] = useState(null);
  const extra = open.free.find((s) => !open.missing.some((m) => m.slot === s.slot));
  const rows = [...held.map((r) => ({ key: r.id, r })), ...open.missing.map((s) => ({ key: `s${s.slot}`, s })), ...(!open.lack && extra ? [{ key: `s${extra.slot}`, s: extra }] : [])]
    .sort((a, b) => ((a.r || a.s).slot ?? 99) - ((b.r || b.s).slot ?? 99));
  const spot = rows.find((x) => x.key === at) || rows.find((x) => x.s) || null;
  const off = [...pub.record, ...(pub.help || []), ...(pub.learn || [])].map((x) => x.id);
  const names = [...new Set([...off, ...(n > 2 ? pub.teams.flatMap((t) => t.ids) : [])])].filter((id) => id !== me.id && !held.some((r) => r.id === id));
  const all = [...names, ...(held.some((r) => r.id === me.id) ? [] : [me.id])];
  const label = (id) => (id === me.id ? "我自己" : nameOf(id));
  const text = (x) => (n === 1 || x.what !== "all" ? slotText(x, n) : slotTeam(x, n));
  const chosen = all.includes(who) ? who : null;
  return (
    <>
      <div style={{ fontSize: 16, marginBottom: 6 }}>{open.lack ? `記錄還缺 ${open.lack} 個人` : "記錄的人夠了"}</div>
      {rows.map((x) => (
        <button key={x.key} aria-pressed={spot === x} onClick={() => { setAt(x.key); setWho(null); }} style={{ ...row, cursor: "pointer" }}>
          <b style={{ flex: 1 }}>{x.r && !x.r.what ? x.r.note : text(x.r || x.s)}</b>
          {x.r ? <span style={{ color: "#1F5F9E" }}>{label(x.r.id)}</span> : open.lack ? <b style={{ color: C.red }}>還沒有人</b> : <span style={note}>可以再多一個人</span>}
        </button>
      ))}
      {spot && spot.r && <button onClick={() => { onPick(spot.r.id, { do: "" }); setAt(null); }} style={{ ...plainBtn, marginTop: 12 }}>{label(spot.r.id)}不記了，換別人</button>}
      {spot && spot.s && (
        <>
          <div style={sub}>點名字，放到{text(spot.s)}</div>
          <div role="group" aria-label="誰來記錄" style={grid(3)}>{all.map((id) => <button key={id} aria-pressed={chosen === id} onClick={() => setWho(chosen === id ? null : id)} style={nameCell(chosen === id)}>{label(id)}</button>)}</div>
          <button disabled={!chosen} onClick={() => { onPick(chosen, { do: "record", slot: spot.s.slot }); setWho(null); setAt(null); }} style={{ ...act, marginTop: 14, opacity: chosen ? 1 : 0.4 }}>{chosen ? `${label(chosen)}記${text(spot.s).replace(/^只記/, "")}` : "先點一個名字"}</button>
        </>
      )}
    </>
  );
}

export function HelperAsk({ date, comes, pick, pub, ready, onComes, onDo, onAssign, onRecord, id }) {
  const open = openSlots(pub);
  const rec = ready && recordersOf(pub).find((x) => x.id === id);
  const pair = (label, list) => <div role="group" aria-label={label} style={{ ...grid(2), marginTop: 8 }}>{list.map(([on, l, run]) => <button key={l} aria-pressed={on} onClick={run} style={nameCell(on)}>{l}</button>)}</div>;
  return (
    <div>
      <div style={{ fontSize: 16, fontWeight: 700, marginTop: 12 }}>{date}練習</div>
      <div style={{ fontSize: 25, fontWeight: 800 }}>這天會來嗎？</div>
      {pair("這天會來嗎", [[comes === true, "會來", () => onComes(true)], [comes === false, "不會來", () => onComes(false)]])}
      {comes && (
        <>
          <div style={sub}>這天想幫忙記錄嗎？</div>
          <div style={note}>想休息也沒關係。</div>
          {pair("這天想幫忙記錄嗎", [[pick === "rest", "想休息", () => onDo(pick === "rest" ? "" : "rest")], [pick === "record", "幫忙記錄", () => onDo(pick === "record" ? "" : "record")]])}
          <div style={{ ...note, marginTop: 8 }}>{open.lack ? `記錄還缺 ${open.lack} 個人` : "記錄的人夠了"}</div>
          {rec && <StartRecord pub={pub} r={rec} onRecord={onRecord} />}
          {ready ? <button onClick={onAssign} style={{ ...plainBtn, marginTop: 10 }}>分配記錄</button> : <div style={note}>隊伍排好以後，這裡可以分配誰來記錄。</div>}
        </>
      )}
    </div>
  );
}
