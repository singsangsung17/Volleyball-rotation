import { useState } from "react";
import { C, MODE_LABEL } from "../../foundation/constants.js";
import { dayOf, fillSquads, lastDay, moveSquad, putSquadIds, reuseLast, setCount, squadName, squadsOn } from "../../domain/practice/squads.js";
import { isWaiting, jobsOf, jobTrouble, setJob, spotOf as spotIn, spotsOf, whatText } from "../../domain/practice/jobs.js";
import { act, btn, card, choose, field, hint, link, note as small, plainBtn, primary, SOFT_EDGE, sub, tint } from "../theme.js";

const chip = { ...btn, minHeight: 44, fontSize: 16 };
const go = { ...act, flex: "1 0 72px", width: "auto", padding: "8px 4px" };
const tag = { fontSize: 14, fontWeight: 400, color: C.muted };

export function SquadPanel({ practice, roster, date, lineup, manage, onPractice, onLineup, onJob = () => {}, stampOf = () => null }) {
  const [picked, setPicked] = useState([]);
  const [keep, setKeep] = useState(false);
  const [undo, setUndo] = useState(null);
  const { teams, record: off, learn } = squadsOn(practice, roster, date);
  const record = off.filter(isWaiting);
  const writers = off.filter((r) => !isWaiting(r));
  const of = (id) => roster.find((e) => e.id === id) || {};
  const nameOf = (id) => of(id).name || "？";
  const spotOf = (id) => spotIn(of(id), { liberoId: lineup.liberoId });
  const teamsOf = (id) => teams.filter((t) => t.ids.includes(id)).length;
  const sel = picked.filter((id) => teamsOf(id) || [...off, ...learn].some((r) => r.id === id));
  const some = teams.some((t) => t.ids.length);
  const gaps = (t) => t.lineup.court.filter((id) => !id).length;
  const fresh = (t) => !t.lineup.court.some(Boolean);
  const next = teams.findIndex((t) => t.ids.length && (fresh(t) || gaps(t)));
  const stateOf = (t) => (fresh(t) ? "還沒排" : gaps(t) ? `還差 ${gaps(t)} 個人` : `排好了，${MODE_LABEL[t.lineup.mode] || ""}`);
  const goText = (t) => (fresh(t) ? "開始排" : gaps(t) ? "繼續排" : "看站位");
  const clear = () => { setPicked([]); setKeep(false); };
  const change = (fn) => {
    setUndo({ ids: dayOf(practice, date).teams.map((t) => t.ids), jobs: jobsOf(practice, date) });
    onPractice(fn);
    clear();
  };
  const person = (id, wide) => {
    const on = sel.includes(id);
    return (
      <button key={id} disabled={!manage} aria-pressed={on} onClick={() => setPicked(on ? sel.filter((x) => x !== id) : [...sel, id])}
        style={{ ...chip, ...(on ? choose(true) : {}), minHeight: 44, fontSize: 16, ...(wide ? { width: "100%", padding: "4px 8px", textAlign: "left", display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 6 } : {}) }}>
        <span>{nameOf(id)}</span> <span style={tag}>{spotOf(id)}{teamsOf(id) > 1 ? " 兩邊都有" : ""}</span>
      </button>
    );
  };
  const learnText = (x) => {
    const t = teams[x.team];
    const spot = t && (spotsOf(t, roster).find((y) => y.id === x.who) || {}).spot;
    return `學${spot || "站位"}，看${squadName(x.team)}的${nameOf(x.who)}${x.sub ? `，等一下換${nameOf(x.sub)}` : "，整場在場下"}`;
  };
  const helper = (x, text) => {
    const bad = (x.who || x.what) && jobTrouble(x, teams, nameOf);
    return (
      <div key={x.id} className="flex items-center" style={{ gap: 10, marginTop: 8 }}>
        {person(x.id)}
        <div style={{ flex: 1, minWidth: 0, fontSize: 15 }}>{text}{bad && <div role="alert" style={{ color: C.red, fontWeight: 700 }}>{bad}</div>}</div>
      </div>
    );
  };
  return (
    <>
      {manage && (
        <div className="flex" style={{ gap: 6 }}>
          {[1, 2, 3].map((n) => <button key={n} aria-pressed={teams.length === n} onClick={() => { clear(); setUndo(null); onPractice((p) => setCount(p, date, n, lineup)); }} style={{ ...choose(teams.length === n), flex: 1, minHeight: 46, fontSize: 16 }}>{n} 隊</button>)}
        </div>
      )}
      {teams.length === 0 && <div style={{ ...small, marginTop: 8 }}>{manage ? "先選要分成幾隊。" : "還在排。"}</div>}
      {manage && teams.length > 0 && !some && record.length > 0 && (
        <>
          <button onClick={() => change((p) => fillSquads(p, roster, date))} style={{ ...act, marginTop: 12 }}>{teams.length === 1 ? `${record.length} 人都放進第 1 隊` : `幫我把 ${record.length} 人平均分成 ${teams.length} 隊`}</button>
          {teams.length > 1 && <div style={{ ...small, marginTop: 6 }}>打同一個位置的人會盡量分到不同隊，分完還可以換人。</div>}
        </>
      )}
      {manage && !some && lastDay(practice, date) && <button onClick={() => { clear(); setUndo(null); onPractice((p) => reuseLast(p, date)); }} style={{ ...plainBtn, marginTop: 8 }}>照上次的分隊和陣容</button>}
      {manage && teams.length > 0 && <div style={{ ...small, marginTop: 12 }}>{some ? "要換人：點名字，再選要去哪裡。可以一次點好幾個。" : "也可以自己分：點名字，再選要去哪一隊。可以一次點好幾個。"}</div>}
      {manage && (
        <div className="flex flex-wrap" style={{ columnGap: 20 }}>
          {some && teams.some((t) => !t.ids.length) && <button onClick={() => change((p) => fillSquads(putSquadIds(p, date, teams.map(() => [])), roster, date))} style={{ ...tint, minHeight: 44, marginTop: 8 }}>{`把大家重新分成 ${teams.length} 隊`}</button>}
          {undo && undo.ids.length === teams.length && <button onClick={() => { const back = undo; onPractice((p) => putSquadIds(p, date, back.ids, back.jobs)); setUndo(null); clear(); }} style={{ ...link, minHeight: 44 }}>復原剛剛的分隊</button>}
        </div>
      )}
      {teams.length > 0 && (
        <div style={{ display: "grid", gridTemplateColumns: `repeat(${teams.length}, minmax(0, 1fr))`, gap: 8, marginTop: 8 }}>
          {teams.map((t, i) => (
            <div key={i} role="group" aria-label={squadName(i)} style={{ background: C.paper, borderRadius: 10, padding: 8 }}>
              <div style={{ fontSize: 17, fontWeight: 700 }}>{squadName(i)} <span style={{ ...tag, whiteSpace: "nowrap" }}>{t.ids.length} 人</span></div>
              {stampOf(i) && <div style={{ color: C.muted, fontSize: 12 }}>{stampOf(i)}</div>}
              <div style={{ display: "grid", gap: 6, marginTop: 6 }}>
                {t.ids.map((id) => person(id, true))}
                {t.ids.length === 0 && <div style={small}>還沒有人</div>}
              </div>
            </div>
          ))}
        </div>
      )}
      {teams.length > 0 && (
        <div role="group" aria-label="沒分到隊的人">
          {(record.length > 0 || !some || (!learn.length && !writers.length)) && <div style={sub}>{some ? "還沒安排" : "還沒分隊的人"} <span style={tag}>{record.length} 人</span></div>}
          {record.length === 0 && !learn.length && !writers.length && <div style={small}>每個人都分到隊了。</div>}
          {manage && some && record.length > 0 && <div style={{ ...small, marginBottom: 6 }}>點名字，再選要去學習還是記錄。</div>}
          <div className="flex flex-wrap" style={{ gap: 8 }}>{record.map((r) => person(r.id))}</div>
          {manage && some && record.length > 0 && <button onClick={() => change((p) => fillSquads(p, roster, date))} style={{ ...plainBtn, marginTop: 10 }}>{teams.length === 1 ? `這 ${record.length} 人也放進第 1 隊` : `這 ${record.length} 人也平均分進去`}</button>}
          {learn.length > 0 && <div role="group" aria-label="學習"><div style={sub}>學習 <span style={tag}>{learn.length} 人</span></div>{learn.map((x) => helper(x, learnText(x)))}</div>}
          {writers.length > 0 && <div role="group" aria-label="記錄"><div style={sub}>記錄 <span style={tag}>{writers.length} 人</span></div>{writers.map((x) => helper(x, x.what ? `記${squadName(x.team)}，${whatText(x.what)}` : x.note))}</div>}
        </div>
      )}
      {some && (
        <div role="group" aria-label="站位" style={{ borderTop: `1px solid ${C.edge}`, marginTop: 18 }}>
          <div style={sub}>{manage && next >= 0 ? "分好隊以後，排誰站哪裡" : "誰站哪裡"}</div>
          {manage && next >= 0 && <div style={small}>每一隊選 6 個人上場，排好站的位置。這次不排也可以，回上一頁就能發布。</div>}
          {teams.map((t, i) => t.ids.length > 0 && (
            <div key={i} style={{ borderTop: i ? `1px solid ${C.edge}` : "none", padding: "12px 0" }}>
              <div className="flex items-center" style={{ gap: 10 }}>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <b style={{ fontSize: 16 }}>{squadName(i)}</b>
                  <div style={small}>{stateOf(t)}</div>
                </div>
                {manage && <button aria-label={`${squadName(i)}${goText(t)}`} onClick={() => onLineup(i)} style={{ ...(i === next ? primary : tint), minHeight: 44, minWidth: 104, fontSize: 16 }}>{goText(t)}</button>}
              </div>
              {t.away.length > 0 && <div role="alert" style={{ color: C.red, fontSize: 14.5, fontWeight: 700, marginTop: 4 }}>{t.away.map(nameOf).join("、")}請假了，要換人補上。</div>}
              {t.note && <div style={{ ...small, marginTop: 4 }}>提醒：{t.note}</div>}
            </div>
          ))}
        </div>
      )}
      {manage && sel.length > 0 && (
        <div role="group" aria-label="要去哪裡" style={{ position: "sticky", bottom: "calc(66px + env(safe-area-inset-bottom))", zIndex: 30, background: C.panel, border: `1px solid ${SOFT_EDGE}`, borderRadius: 12, padding: 10, marginTop: 12, boxShadow: "0 2px 10px rgba(0,0,0,.12)" }}>
          <div className="flex items-center" style={{ gap: 8 }}>
            <b style={{ flex: 1, fontSize: 16 }}>{sel.length > 3 ? `${sel.slice(0, 3).map(nameOf).join("、")}等 ${sel.length} 人` : sel.map(nameOf).join("、")}要去哪裡？</b>
            <button onClick={clear} style={{ ...btn, minHeight: 44 }}>取消</button>
          </div>
          <div className="flex flex-wrap" style={{ gap: 6, marginTop: 8 }}>
            {teams.map((t, i) => !sel.every((id) => t.ids.includes(id) && teamsOf(id) === 1) && <button key={i} onClick={() => change((p) => moveSquad(p, date, sel, i, keep))} style={go}>{squadName(i)}</button>)}
            {some && <button onClick={() => onJob("learn", sel)} style={go}>學習</button>}
            {some && <button onClick={() => onJob("record", sel)} style={go}>記錄</button>}
            {sel.some((id) => !record.some((r) => r.id === id)) && <button onClick={() => change((p) => sel.reduce((q, id) => setJob(q, date, id, null), moveSquad(p, date, sel, null)))} style={{ ...chip, flex: "1 0 72px", padding: "8px 4px" }}>先不安排</button>}
          </div>
          {teams.length > 1 && sel.some(teamsOf) && (
            <label className="flex items-center" style={{ gap: 8, fontSize: 15, minHeight: 44, marginTop: 4 }}>
              <input type="checkbox" checked={keep} onChange={(ev) => setKeep(ev.target.checked)} style={{ width: 20, height: 20 }} />人不夠，原本的隊也留著
            </label>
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
