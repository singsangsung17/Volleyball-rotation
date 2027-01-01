import { useState } from "react";
import { C, MODE_LABEL } from "../../foundation/constants.js";
import { fillSquads, lastDay, leaveSquad, openSquads, putInSquad, reuseLast, squadName, squadsOn } from "../../domain/practice/squads.js";
import { helpText, isWaiting, jobTrouble, setJob, spotOf as spotIn, spotsOf, whatText } from "../../domain/practice/jobs.js";
import { act, btn, card, choose, field, hint, link, note as small, plainBtn, SOFT_EDGE, sub, tint } from "../theme.js";

const FULL = 6;
const go = { ...act, flex: "1 0 84px", width: "auto", padding: "8px 4px" };
const calm = { ...btn, flex: "1 0 84px", minHeight: 48, fontSize: 16, padding: "8px 4px" };
const tag = { fontSize: 14, fontWeight: 400, color: C.muted };

export function SquadPanel({ practice, roster, date, lineup, manage, onPractice, onLineup, onJob = () => {}, stampOf = () => null }) {
  const [picked, setPicked] = useState([]);
  const [keep, setKeep] = useState(false);
  const [more, setMore] = useState(false);
  const [sure, setSure] = useState(false);
  const { teams, record: off, learn, help } = squadsOn(practice, roster, date);
  const waiting = off.filter(isWaiting);
  const writers = off.filter((r) => !isWaiting(r));
  const of = (id) => roster.find((e) => e.id === id) || {};
  const nameOf = (id) => of(id).name || "？";
  const spotOf = (id) => spotIn(of(id), { liberoId: lineup.liberoId });
  const teamsOf = (id) => teams.filter((t) => t.ids.includes(id)).length;
  const groupOf = (id) => (teamsOf(id) ? "team" : waiting.some((r) => r.id === id) ? "wait" : [...writers, ...learn, ...help].some((r) => r.id === id) ? "job" : null);
  const sel = picked.filter(groupOf);
  const group = sel.length ? groupOf(sel[0]) : null;
  const some = teams.some((t) => t.ids.length);
  const enough = waiting.length >= FULL;
  const gaps = (t) => t.lineup.court.filter((id) => !id).length;
  const fresh = (t) => !t.lineup.court.some(Boolean);
  const next = waiting.length ? -1 : teams.findIndex((t) => t.ids.length && (fresh(t) || gaps(t)));
  const stateOf = (t) => (fresh(t) ? "站位還沒排" : gaps(t) ? `站位還差 ${gaps(t)} 個人` : `站位排好了，${MODE_LABEL[t.lineup.mode] || ""}`);
  const goText = (t) => (fresh(t) ? "排站位" : gaps(t) ? "繼續排站位" : "看站位");
  const clear = () => { setPicked([]); setKeep(false); setMore(false); setSure(false); };
  const change = (fn) => { onPractice(fn); clear(); };
  const person = (id) => {
    const on = sel.includes(id);
    return (
      <button key={id} disabled={!manage} aria-pressed={on} onClick={() => { setKeep(false); setPicked(on ? sel.filter((x) => x !== id) : group === groupOf(id) ? [...sel, id] : [id]); }}
        style={{ ...btn, ...(on ? choose(true) : {}), minHeight: 46, fontSize: 16, padding: "6px 10px" }}>
        {nameOf(id)} <span style={tag}>{spotOf(id)}{teamsOf(id) > 1 ? " 兩邊都有" : ""}</span>
      </button>
    );
  };
  const learnText = (x) => {
    const t = teams[x.team];
    const spot = t && (spotsOf(t, roster).find((y) => y.id === x.who) || {}).spot;
    return `學${spot || "站位"}，看${squadName(x.team)}的${nameOf(x.who)}${x.sub ? `，等一下換${nameOf(x.sub)}` : "，整場在場下"}`;
  };
  const helpers = [
    ...learn.map((x) => [x, learnText(x)]),
    ...help.map((x) => [x, helpText(x)]),
    ...writers.map((x) => [x, x.what ? `記${squadName(x.team)}，${whatText(x.what)}` : `記錄，${x.note}`]),
  ];
  const into = (i) => change((p) => putInSquad(p, date, sel, i, lineup, keep));
  const assist = () => (teams.length === 1 ? change((p) => sel.reduce((q, id) => setJob(q, date, id, { do: "form", team: 0 }), p)) : onJob("form", sel));
  const names = sel.length > 3 ? `${sel.slice(0, 3).map(nameOf).join("、")}等 ${sel.length} 人` : sel.map(nameOf).join("、");
  const people = roster.filter((e) => e.name).length;
  const before = lastDay(practice, date);
  const others = !manage ? [] : !some ? [
    ...(before ? [["照上次的分隊和站位", (p) => reuseLast(p, date)]] : []),
    ...[2, 3].filter((n) => waiting.length >= n * FULL).map((n) => [`幫我平均分成 ${n} 隊`, (p) => fillSquads(openSquads(p, date, n, lineup), roster, date)]),
  ] : [
    ...(waiting.length && !enough && teams.length === 1 ? [["人不夠，也要分第 2 隊", (p) => openSquads(p, date, 2, lineup)]] : []),
    [sure ? "確定，大家都拿出來" : "全部重新分", (p) => leaveSquad(p, date, roster.map((e) => e.id))],
  ];
  return (
    <>
      {!some && (manage ? (
        <>
          <div style={{ fontSize: 22, fontWeight: 800 }}>第 1 隊有誰？</div>
          <div style={{ ...small, marginTop: 4 }}>{people ? "把名字點完，再一次放進去。" : "先到「球員」加名字。"}</div>
        </>
      ) : <div style={small}>還在排。</div>)}
      {some && (
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${teams.length}, minmax(0, 1fr))`, gap: 8 }}>
          {teams.map((t, i) => (
            <div key={i} role="group" aria-label={squadName(i)} style={{ background: C.paper, borderRadius: 10, padding: 10, display: "flex", flexDirection: "column" }}>
              <div style={{ fontSize: 17, fontWeight: 700 }}>{squadName(i)} <span style={{ ...tag, whiteSpace: "nowrap" }}>{t.ids.length} 人</span></div>
              {stampOf(i) && <div style={{ color: C.muted, fontSize: 12 }}>{stampOf(i)}</div>}
              <div className="flex flex-wrap" style={{ gap: 6, margin: "8px 0", flex: 1, alignContent: "flex-start" }}>
                {t.ids.map(person)}
                {t.ids.length === 0 && <div style={small}>還沒有人</div>}
              </div>
              {t.away.length > 0 && <div role="alert" style={{ color: C.red, fontSize: 14.5, fontWeight: 700 }}>{t.away.map(nameOf).join("、")}請假了，要換人補上。</div>}
              {t.ids.length > 0 && <div style={small}>{stateOf(t)}</div>}
              {t.note && <div style={small}>提醒：{t.note}</div>}
              {manage && t.ids.length > 0 && <button aria-label={`${squadName(i)}${goText(t)}`} onClick={() => onLineup(i)} style={{ ...(i === next ? act : tint), minHeight: 46, fontSize: 16, marginTop: 6 }}>{goText(t)}</button>}
            </div>
          ))}
        </div>
      )}
      {waiting.length > 0 && (
        <div role="group" aria-label={some ? "剩下的人" : "還沒分隊的人"}>
          {some && <div style={sub}>剩下 {waiting.length} 人</div>}
          {some && manage && <div style={small}>{enough ? "人數夠，可以再湊一隊，或是安排別的事。" : "不夠再湊一隊，看這些人要做什麼。"}</div>}
          <div className="flex flex-wrap" style={{ gap: 8, marginTop: 10 }}>{waiting.map((r) => person(r.id))}</div>
        </div>
      )}
      {helpers.length > 0 && (
        <div role="group" aria-label="不在隊裡的人">
          <div style={sub}>不在隊裡的人 <span style={tag}>{helpers.length} 人</span></div>
          {helpers.map(([x, text]) => {
            const bad = jobTrouble(x, teams, nameOf);
            return (
              <div key={x.id} className="flex items-center" style={{ gap: 10, marginTop: 8 }}>
                {person(x.id)}
                <div style={{ flex: 1, minWidth: 0, fontSize: 15 }}>{text}{bad && <div role="alert" style={{ color: C.red, fontWeight: 700 }}>{bad}</div>}</div>
              </div>
            );
          })}
        </div>
      )}
      {some && !waiting.length && manage && <div style={{ ...small, marginTop: 12 }}>每個人都安排好了。{next >= 0 ? "接下來排站位，不排也可以回上一頁發布。" : "回上一頁就能發布。"}</div>}
      {others.length > 0 && !sel.length && (
        <div style={{ marginTop: 10 }}>
          <button aria-expanded={more} onClick={() => { setMore(!more); setSure(false); }} style={{ ...link, minHeight: 44 }}>{more ? "收起來" : "其他做法"}</button>
          {more && others.map(([l, fn]) => <button key={l} onClick={() => (l === "全部重新分" ? setSure(true) : change(fn))} style={{ ...plainBtn, marginBottom: 8 }}>{l}</button>)}
        </div>
      )}
      {manage && sel.length > 0 && (
        <div role="group" aria-label="要去哪裡" style={{ position: "sticky", bottom: "calc(66px + env(safe-area-inset-bottom))", zIndex: 30, background: C.panel, border: `1px solid ${SOFT_EDGE}`, borderRadius: 12, padding: 10, marginTop: 12, boxShadow: "0 2px 10px rgba(0,0,0,.12)" }}>
          {!some ? <button onClick={() => into(0)} style={act}>{`放進第 1 隊（${sel.length} 人）`}</button> : (
            <>
              <div className="flex items-center" style={{ gap: 8 }}>
                <b style={{ flex: 1, fontSize: 16 }}>{names}{group === "team" ? "要換去哪裡？" : "要做什麼？"}</b>
                <button onClick={clear} style={{ ...btn, minHeight: 44 }}>取消</button>
              </div>
              {group !== "team" && (
                <div className="flex" style={{ gap: 6, marginTop: 8 }}>
                  <button onClick={() => onJob("learn", sel)} style={enough ? calm : go}>學習</button>
                  <button onClick={() => onJob("record", sel)} style={enough ? calm : go}>記錄</button>
                  <button onClick={assist} style={enough ? calm : go}>幫忙練陣型</button>
                </div>
              )}
              <div className="flex" style={{ gap: 6, marginTop: 8 }}>
                {[...teams.map((_, i) => i), ...(enough && teams.length < 3 ? [teams.length] : [])].map((i) => !(teams[i] && sel.every((id) => teams[i].ids.includes(id) && teamsOf(id) === 1)) && (
                  <button key={i} onClick={() => into(i)} style={enough && group !== "team" && i === (teams.length < 3 ? teams.length : 2) ? go : calm}>{squadName(i)}</button>
                ))}
                {group !== "wait" && <button onClick={() => change((p) => leaveSquad(p, date, sel))} style={calm}>拿出來</button>}
              </div>
              {group === "team" && teams.length > 1 && (
                <label className="flex items-center" style={{ gap: 8, fontSize: 15, minHeight: 44, marginTop: 4 }}>
                  <input type="checkbox" checked={keep} onChange={(ev) => setKeep(ev.target.checked)} style={{ width: 20, height: 20 }} />人不夠，原本的隊也留著
                </label>
              )}
            </>
          )}
        </div>
      )}
    </>
  );
}

export function SquadNote({ i, value, onNote, onRecord }) {
  return (
    <div style={{ borderTop: `1px solid ${C.edge}`, marginTop: 14, paddingTop: 4 }}>
      <div style={sub}>給{squadName(i)}的提醒</div>
      <input value={value} maxLength={120} onChange={(ev) => onNote(ev.target.value)} aria-label="給這一隊的提醒" placeholder="例如：接發先喊再動" style={field} />
      <div style={{ ...small, marginTop: 10 }}>這裡排的只用在這次練習，不會改到比賽的陣容。</div>
      <button onClick={onRecord} style={{ ...plainBtn, marginTop: 10 }}>記這一隊的比賽</button>
    </div>
  );
}

export function SquadBar({ i, date, note, seeOnly, recording, onRecord, onFormal, onBack }) {
  return (
    <div className="no-print" style={{ ...card, marginBottom: 8, padding: 12 }}>
      <div className="flex items-center gap-2"><b style={{ flex: 1 }}>{date}練習・{squadName(i)}</b><button onClick={onBack} style={btn}>回到練習</button></div>
      {seeOnly ? (note && <div style={{ fontSize: 14, marginTop: 6 }}>提醒：{note}</div>) : <div style={{ ...hint, marginTop: 4 }}>這裡排的只給這次練習用，不會改到正式陣容。</div>}
      <div className="flex gap-2" style={{ marginTop: 8 }}>
        {recording ? <button onClick={onFormal} style={btn}>改用正式陣容</button> : <button onClick={onRecord} style={btn}>記這一隊的比賽</button>}
      </div>
    </div>
  );
}
