import { useState } from "react";
import { C, MODE_LABEL } from "../../foundation/constants.js";
import { GAME_KINDS, BEST_OF, BEST_LABEL, dateOf, gameProblem, setProblem, setsOf, nextSetNo, targetOf, gameScore, videoFor, countedSets } from "../../domain/match/game.js";
import { needsName } from "../../domain/match/quick.js";
import { setId } from "../../data/shareItems.js";
import { ReviewPanel } from "./ReviewPanel.jsx";
import { dayText, daysTo, practiceOf } from "../../domain/practice/practice.js";
import { ACCENT, SOFT_EDGE, act, btn, primary, card, field, flat, note, sub, title, hint, link, pick } from "../theme.js";
import { onCourt } from "../../domain/rotation/rotation.js";
import { Field } from "../components/Field.jsx";
import { Row } from "../components/Row.jsx";
import { Versus } from "../components/Versus.jsx";
import { ImportList } from "./ImportList.jsx";
import { ClashCard } from "./ClashCard.jsx";
import { clashesOf } from "../../domain/match/pairs.js";
import { PartsCard } from "./PartsCard.jsx";
import { stepBackOne, turnOne } from "../../domain/match/court.js";
import { PARTS, mainOf } from "../../domain/match/parts.js";
import { Fold } from "../components/Fold.jsx";
import { ResultPanel } from "./ResultPanel.jsx";

const gridStyle = { display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" };
const alertStyle = { color: C.red, fontSize: 14, fontWeight: 700, marginTop: 8 };

function GameForm({ start, submitLabel, onSubmit, onCancel }) {
  const [d, setD] = useState(start);
  const [err, setErr] = useState(null);
  const set = (k) => (ev) => { setD({ ...d, [k]: ev.target.value }); setErr(null); };
  const submit = (ev) => {
    ev.preventDefault();
    const bad = gameProblem(d);
    if (bad) { setErr(bad); return; }
    onSubmit({ ...d, bestOf: Number(d.bestOf) });
  };
  return (
    <form onSubmit={submit} noValidate>
      <div style={gridStyle}>
        <Field label="比賽名稱" need><input value={d.name} onChange={set("name")} placeholder="例如：系際盃" style={field} /></Field>
        <Field label="日期" need><input type="date" value={d.date} onChange={set("date")} style={field} /></Field>
        <Field label="對手"><input value={d.opponent} onChange={set("opponent")} style={field} /></Field>
        <Field label="比賽種類">
          <select value={d.kind} onChange={set("kind")} style={field}>
            {GAME_KINDS.map((k) => <option key={k} value={k}>{k}</option>)}
            <option value="">沒分類</option>
          </select>
        </Field>
        <Field label="打幾局">
          <select value={d.bestOf} onChange={set("bestOf")} style={field}>
            {(BEST_OF.includes(Number(d.bestOf)) ? BEST_OF : [...BEST_OF, Number(d.bestOf)]).map((n) => (
              <option key={n} value={n}>{BEST_LABEL[n] || `最多 ${n} 局`}</option>
            ))}
          </select>
        </Field>
        <Field label="影片連結"><input value={d.video || ""} onChange={set("video")} inputMode="url" placeholder="貼上 YouTube 連結" style={field} /></Field>
      </div>
      {err && <div role="alert" style={alertStyle}>{err}</div>}
      <div className="flex gap-2" style={{ marginTop: 12 }}>
        <button type="submit" style={primary}>{submitLabel}</button>
        <button type="button" onClick={onCancel} style={btn}>取消</button>
      </div>
    </form>
  );
}

const ROLES = [["all", "全部"], ["score", "只記比分"], ...Object.entries(PARTS).map(([k, x]) => [k, `只記${x.label}`])];

const ANY = 999;
const ZONES = [4, 3, 2, 5, 6, 1];
function SmallCourt({ label, title: text, names, server = false }) {
  return (
    <div style={{ minWidth: 0 }}>
      <div style={{ fontSize: 15, fontWeight: 700, marginBottom: 4 }}>{text}</div>
      <div aria-label={label} style={{ display: "grid", gap: 3, gridTemplateColumns: "repeat(3, minmax(0, 1fr))", padding: 5, borderRadius: 10, background: C.court }}>
        {ZONES.map((pos) => (
          <div key={pos} style={{ display: "grid", placeItems: "center", minHeight: 50, borderRadius: 7, textAlign: "center", overflowWrap: "anywhere", fontSize: 15, fontWeight: 700, background: C.panel, ...(server && pos === 1 ? { background: ACCENT, color: "#fff" } : {}) }}>{names[pos - 1]}</div>
        ))}
      </div>
    </div>
  );
}

function StartSet({ want, game: whole, sets: every, parts, lives, team, canReopen, onStart, onLineup, pairing }) {
  const game = team.squadNo ? { ...whole, bestOf: ANY } : whole;
  const sets = every.filter((x) => (x.squad || 0) === (team.squadNo || 0));
  const [what, setWhat] = useState(want);
  const part = PARTS[what] ? what : null;
  const going = lives.find((x) => x.gameId === game.id && !x.part && !x.hand && (x.squad || 0) === (team.squadNo || 0));
  const done = sets.filter((x) => x.gameId === game.id).map((x) => x.setNo)
    .filter((n) => !parts.some((p) => p.gameId === game.id && p.part === part && p.setNo === n && (p.squad || 0) === (team.squadNo || 0)));
  const auto = part && going ? going.setNo : part && done.length ? Math.max(...done) : part ? Math.min(nextSetNo(sets, game.id), game.bestOf) : nextSetNo(sets, game.id);
  const [typed, setTyped] = useState(null);
  const [more, setMore] = useState(false);
  const [input, setInput] = useState("quick");
  const [tuning, setTuning] = useState(false);
  const [served, setWeServe] = useState(null);
  const weServe = served === null && pairing && pairing.serve !== undefined ? pairing.serve : served;
  const [back, setBack] = useState(true);
  const [aim, setAim] = useState(null);
  const no = typed === null ? auto : Number(typed);
  const main = part ? mainOf({ teamId: team.id, gameId: game.id, setNo: no, squad: team.squadNo }, countedSets(sets)) : null;
  const bad = setProblem(game, part ? [] : sets, no) || (main && main.input !== "quick" ? "這一局是用畫的記的，接發和攻擊已經在裡面了" : main && !canReopen(main) ? "這一局有人已經不在名單上，補不了" : null);
  const lineup = team.court.map((id) => team.roster.find((e) => e.id === id));
  const ready = lineup.every(Boolean);
  const target = aim === null ? targetOf(game.bestOf, no) : aim;
  const wide = tuning || !!bad || !!going;
  const nameOf = (e) => (e && e.name) || "？";
  const libero = team.roster.find((e) => e.id === team.liberoId);
  const swapped = lineup.filter((e) => e && e.libero);
  const start = ready && weServe === false && back ? stepBackOne(lineup) : lineup;
  const covered = ready && weServe !== null ? onCourt(start, 0, weServe).find((s) => s.lib) : null;
  const fillIn = <button onClick={() => { setWhat("recv"); setMore(true); setTuning(true); }} style={btn}>補記接發、攻擊或攔網</button>;
  if (!part && typed === null && auto > game.bestOf) return <div className="flex items-center gap-2 flex-wrap" style={card}><span style={{ ...hint, flex: 1 }}>這場的 {game.bestOf} 局都記完了。</span>{fillIn}</div>;
  const score = gameScore(sets, game.id);
  if (!part && !more && Math.max(score.us, score.them) * 2 > game.bestOf) {
    return (
      <div className="flex items-center gap-2 flex-wrap" style={card}>
        <div style={{ flex: 1, fontWeight: 700 }}>這場是{BEST_LABEL[game.bestOf] || `最多 ${game.bestOf} 局`}，已經 {score.us}：{score.them}，{score.us > score.them ? "我們贏了" : "對方贏了"}。</div>
        <button onClick={() => setMore(true)} style={btn}>還是要再記一局</button>{fillIn}
      </div>
    );
  }
  return (
    <div style={card}>
      <div style={title}>記第 {bad ? "？" : no} 局</div>
      <div className="flex items-center gap-2" style={{ marginTop: 6 }}>
        <span style={{ ...hint, flex: 1 }}>{what === "all" ? `這支手機全部都記・${input === "quick" ? "按兩下" : "用畫的"}` : ROLES.find(([k]) => k === what)[1]}・打到 {target} 分</span>
        {!bad && !going && <button onClick={() => setTuning(!tuning)} aria-expanded={wide} style={btn}>{wide ? "收起設定" : "改設定或分工記"}</button>}
      </div>
      {wide && <>
      <div style={{ fontSize: 14, fontWeight: 700, margin: "10px 0 4px" }}>這支手機記什麼</div>
      <div role="group" aria-label="這支手機記什麼" className="flex gap-1 flex-wrap">
        {ROLES.map(([k, l]) => <button key={k} onClick={() => { setWhat(k); setTyped(null); }} aria-pressed={what === k} style={{ ...pick(what === k), minHeight: 44 }}>{l}</button>)}
      </div>
      {what !== "all" && <div style={{ ...hint, marginTop: 6 }}>{part ? `${PARTS[part].tip}比分由另一個人記，存檔以後照第幾球合起來。` : "只按怎麼得分、失分，不問是誰。接發、攻擊、攔網由別人分開記。"}</div>}
      <div style={{ ...gridStyle, marginTop: 12 }}>
        <Field label="第幾局" need>
          <input type="number" min="1" max={game.bestOf} value={typed === null ? auto : typed} onChange={(ev) => setTyped(ev.target.value)} style={field} />
        </Field>
        {what === "all" && <div>
          <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>怎麼記</div>
          <div className="flex gap-1">
            <button onClick={() => setInput("quick")} aria-pressed={input === "quick"} style={pick(input === "quick")}>按兩下</button>
            <button onClick={() => setInput("draw")} aria-pressed={input === "draw"} style={pick(input === "draw")}>用畫的</button>
          </div>
        </div>}
      </div>
      </>}
      <div style={{ ...hint, marginTop: 10 }}>
        {what !== "all" ? "" : input === "quick" ? "一球結束後，按怎麼得分或失分，再點一個名字。" : "一下一下畫圈、叉、勾，看得到落點。"}
        {!bad && `先到 ${target} 分就贏，${target - 1}：${target - 1} 之後要領先 2 分。`}
        {!bad && videoFor(game, no) && `第 ${no} 局的影片已經有了，開始後會直接出現。`}
      </div>
      {bad && <div role="alert" style={alertStyle}>{bad}</div>}
      {main && !bad ? (
        <>
          <div style={{ ...hint, marginTop: 10 }}>這一局的比分已經存好了（{main.us}：{main.them}），場上的人和先發球的人照那一份。可以邊看影片邊補。</div>
          <button onClick={() => onStart({ game, setNo: no, input: "part", part, weServe: true, target, main })} style={{ ...primary, width: "100%", marginTop: 12, minHeight: 52, fontSize: 17 }}>開始記{PARTS[part].label}</button>
        </>
      ) : ready ? (
        <>
          {pairing && pairing.vs && <div style={{ fontSize: 16, marginTop: 10 }}>第 {team.squadNo} 隊打第 {pairing.vs} 隊{pairing.who && served === null ? `，先發球照${pairing.who}選的` : ""}</div>}
          <div role="group" aria-label="誰先發球" className="flex gap-2" style={{ marginTop: 12 }}>
            {[[true, "我們先發球"], [false, "我們先接發"]].map(([s, l]) => (
              <button key={l} onClick={() => setWeServe(s)} aria-pressed={weServe === s} style={{ ...pick(weServe === s), flex: 1, minHeight: 48, fontSize: 16, fontWeight: 700 }}>{l}</button>
            ))}
          </div>
          {wide && <div role="group" aria-label="打到幾分" className="flex gap-2" style={{ marginTop: 8 }}>
            {[25, 15].map((n) => (
              <button key={n} onClick={() => setAim(n)} aria-pressed={target === n} style={{ ...pick(target === n), flex: 1, minHeight: 44, fontSize: 15, fontWeight: 700 }}>打到 {n} 分</button>
            ))}
          </div>}
          <div className="flex items-baseline justify-between" style={{ marginTop: 16 }}>
            <b style={{ fontSize: 16 }}>場上六個人對嗎？</b>
            <span style={hint}>上面是網子{team.mode ? `・${MODE_LABEL[team.mode] || team.mode}` : ""}</span>
          </div>
          {weServe === false ? (
            <div style={{ display: "grid", gridTemplateColumns: "1fr 1fr", gap: 10, marginTop: 8 }}>
              <SmallCourt label="場上六個人" title="開局先站這樣" names={start.map(nameOf)} />
              <SmallCourt label="轉一格以後" title="拿到發球權轉一格" names={turnOne(start).map(nameOf)} server />
            </div>
          ) : <div aria-label="場上六個人" style={{ display: "grid", gap: 6, gridTemplateColumns: "repeat(3, 1fr)", padding: 8, marginTop: 6, borderRadius: 12, background: C.court }}>
            {ZONES.map((pos) => (
              <div key={pos} style={{ display: "grid", placeItems: "center", minHeight: 56, borderRadius: 10, background: C.panel, fontSize: 18, fontWeight: 800 }}>{nameOf(lineup[pos - 1])}</div>
            ))}
          </div>}
          <div style={{ ...hint, marginTop: 8 }}>
            {weServe === true && `右下角的${nameOf(lineup[0])}第一個發球。`}
            {weServe === false && `對方先發球。我們拿到發球權轉一格，${nameOf(start[1])}第一個發球。`}
            {swapped.length > 0 && `自由球員${libero ? nameOf(libero) : ""}替${swapped.map(nameOf).join("、")}${covered ? `，一開始會先替${nameOf(covered.e)}上場` : ""}。`}
          </div>
          {weServe === false && <button onClick={() => setBack(!back)} style={{ ...link, minHeight: 44 }}>{back ? "用原本的站法" : `改成退一格，讓${nameOf(lineup[0])}第一個發球`}</button>}
          <button disabled={!!bad || weServe === null} onClick={() => onStart({ game, setNo: no, input: part ? "part" : what === "score" ? "quick" : input, part, split: what === "score", weServe, back: weServe === false && back, target })}
            style={{ ...primary, width: "100%", marginTop: 12, minHeight: 52, fontSize: 17, opacity: bad || weServe === null ? 0.4 : 1 }}>
            {weServe === null ? "先選誰先發球" : "跟場上一樣，開始"}
          </button>
          <button onClick={onLineup} style={{ ...btn, width: "100%", marginTop: 8, minHeight: 46, fontSize: 15 }}>不一樣，改陣容</button>
        </>
      ) : (
        <div style={{ marginTop: 10 }}>
          <div style={{ ...hint, color: C.warn, marginBottom: 8 }}>場上六個位置還沒排滿，排滿才能記比賽。</div>
          <button onClick={onLineup} style={primary}>去排陣容</button>
        </div>
      )}
    </div>
  );
}

const groupCups = (list) => list.reduce((out, g) => {
  const last = out[out.length - 1];
  if (last && last[0].name === g.name) last.push(g); else out.push([g]);
  return out;
}, []);

const when = (ms) => {
  const d = new Date(ms);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};
const signText = (s) => (s ? `${s.by} 記的・${s.editor ? `${s.editor} ` : ""}${when(s.at)} 更新` : "");

function Lives({ list, free, busy, onGrab }) {
  return list.map((x) => (x.hand ? (
    <div key={x.id} role="status" className="flex items-center gap-2 flex-wrap" style={{ ...card, padding: 12, borderColor: SOFT_EDGE }}>
      <div style={{ flex: 1, minWidth: 180, fontWeight: 700 }}>
        {x.who} 把「{x.name}」第 {x.setNo} 局交出來了，現在 {x.us}：{x.them}
        {!free && <div style={hint}>先把你正在記的那一局結束，才能接。</div>}
      </div>
      <button disabled={busy || !free} onClick={() => onGrab(x.id)} style={{ ...primary, opacity: busy || !free ? 0.4 : 1 }}>我接著記</button>
    </div>
  ) : (
    <div key={x.id} role="status" style={{ ...card, padding: 12, fontWeight: 700 }}>
      {x.who} 正在記「{x.name}」{x.squad ? `第 ${x.squad} 隊的` : ""}第 {x.setNo} 局{x.part && PARTS[x.part] ? `的${PARTS[x.part].label}` : ""}，{x.us}：{x.them}
    </div>
  )));
}

export function GamesPage({ team, games, sets, match, openId, setOpenId, onCreate, onPatch, onRemove, onStart, onResume, onLineup, onRemoveSet, onWho, onStar, onImport, onReopen, onNames, formal, onFormal, canReopen, onAlign, sign = () => null, may = () => true, lives = [], hand = null, busy = false, onGrab, onTakeBack, role = "captain", myId = null, onPractice, parts = [], onRepair, want = "all", pairing = null, onNextPair = () => {}, onClash = () => {}, mineSet = () => true }) {
  const [tools, setTools] = useState(false);
  const [creating, setCreating] = useState(false);
  const [more, setMore] = useState(false);
  const [importing, setImporting] = useState(false);
  const [told, setTold] = useState(null);
  const [editing, setEditing] = useState(false);
  const [armed, setArmed] = useState(null);
  const mine = games.filter((g) => g.teamId === team.id).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const game = mine.find((g) => g.id === openId);
  const confirm = (key, run) => () => { if (armed === key) { run(); setArmed(null); } else setArmed(key); };
  const danger = (key) => ({ ...btn, color: armed === key ? "#fff" : C.red, background: armed === key ? C.red : C.panel });
  const free = !match && !hand;
  const handed = hand && (
    <div role="status" className="flex items-center gap-2 flex-wrap" style={{ ...card, borderColor: SOFT_EDGE }}>
      <div style={{ flex: 1, minWidth: 180, fontWeight: 700 }}>
        「{hand.name}」第 {hand.setNo} 局交出去了，等別人接。
        <div style={hint}>請接的人打開「比賽」，按「我接著記」。</div>
      </div>
      <button disabled={busy || !!match} onClick={onTakeBack} style={{ ...btn, opacity: busy || match ? 0.4 : 1 }}>拿回來自己記</button>
    </div>
  );
  const isLive = match && (!match.teamId || match.teamId === team.id);

  if (game) {
    const list = setsOf(sets, game.id);
    const score = gameScore(sets, game.id);
    const counted = countedSets(list);
    const twin = (x) => list.filter((y) => y.setNo && y.setNo === x.setNo && (y.squad || 0) === (x.squad || 0)).length > 1;
    const loose = list.some((x) => x.squad);
    const decided = !loose && !match && Math.max(score.us, score.them) > game.bestOf / 2;
    const unnamed = list.filter((x) => canReopen(x) && may("set", setId(x))).reduce((n, x) => n + x.rallies.filter(needsName).length, 0);
    const recorder = match ? (
          <div className="flex items-center gap-2 flex-wrap" style={card}>
            <div style={{ flex: 1, fontWeight: 700 }}>
              {isLive ? `正在記「${match.name}」第 ${match.setNo} 局${match.part ? `的${PARTS[match.part].label}` : ""}，${match.us}：${match.them}` : "另一支隊伍有一局還沒記完，先去那一隊結束，才能記新的。"}
            </div>
            {isLive && <button onClick={onResume} style={primary}>繼續記</button>}
          </div>
        ) : pairing && pairing.again ? (
          <div style={card}><div style={title}>下一局是哪兩隊？</div><button onClick={onNextPair} style={{ ...act, marginTop: 10 }}>選下一局的兩隊</button></div>
        ) : <StartSet pairing={pairing} key={`${game.id}-${list.length}-${want}`} want={want} game={game} sets={sets} parts={parts} lives={lives} canReopen={canReopen} team={team} onStart={onStart} onLineup={onLineup} />;
    return (
      <div style={{ display: "grid", gap: 12 }}>
        <div style={card}>
          <button onClick={() => { setOpenId(null); setEditing(false); setArmed(null); setTools(false); }} style={{ ...btn, marginBottom: 12 }}>← 所有比賽</button>
          {editing ? (
            <GameForm start={game} submitLabel="存起來" onCancel={() => setEditing(false)}
              onSubmit={(f) => { onPatch(game.id, { ...f, name: f.name.trim(), opponent: f.opponent.trim(), video: (f.video || "").trim() }); setEditing(false); }} />
          ) : (
            <>
              <div className="flex items-center" style={{ gap: 8 }}>
                <h1 style={{ flex: 1, fontSize: 22, fontWeight: 800, margin: 0 }}>{game.opponent ? <Versus team={game.opponent} /> : game.name}</h1>
                {may("game", game.id) && <button onClick={() => { setTools(!tools); setArmed(null); }} aria-label="這場比賽的更多功能" aria-expanded={tools} style={{ ...btn, minHeight: 44, minWidth: 44, fontWeight: 800 }}>⋯</button>}
              </div>
              <div className="flex items-baseline flex-wrap" style={{ gap: 14 }}>
                <span style={{ fontSize: 32, fontWeight: 800 }} aria-label="局數">{score.us}：{score.them}</span>
                <span style={{ fontSize: 17 }}>{counted.map((x) => `${x.us}：${x.them}`).join("　")}</span>
              </div>
              <div style={hint}>{[game.opponent && game.name, game.date, game.kind || "沒分類", !loose && BEST_LABEL[game.bestOf]].filter(Boolean).join("・")}</div>
              {tools && may("game", game.id) && (
                <div className="flex gap-2 flex-wrap" style={{ marginTop: 10 }}>
                  <button onClick={() => { setEditing(true); setTools(false); }} style={{ ...btn, minHeight: 44 }}>改資料</button>
                  {!(match && match.gameId === game.id) && (
                    <button onClick={confirm("game", () => { onRemove(game.id); setOpenId(null); setTools(false); })} style={{ ...danger("game"), minHeight: 44 }}>
                      {armed === "game" ? `連同 ${list.length} 局${parts.some((x) => x.gameId === game.id) ? "和分開記的" : ""}一起刪除` : "刪除比賽"}
                    </button>
                  )}
                </div>
              )}
            </>
          )}
        </div>
        {handed}
        <Lives list={lives.filter((x) => x.gameId === game.id)} free={free} busy={busy} onGrab={onGrab} />
        {clashesOf(list).map((c) => <ClashCard key={`${c.sets[0]._i}-${c.sets[1]._i}-${c.at}`} clash={c} may={(x) => may("set", setId(x))} mine={mineSet} byOf={(x) => (sign("set", setId(x)) || {}).by} onFix={(x, y, k) => onClash(x._i, y._i, k)} />)}
        {!decided && recorder}
        <PartsCard parts={parts.filter((x) => x.gameId === game.id)} counted={counted} roster={team.roster} seeOnly={role === "member" ? myId || "none" : null}
          may={(x) => may("set", setId(x))} signOf={(x) => (sign("set", setId(x)) || {}).by} canReopen={(x) => !match && canReopen(x)} onReopen={onReopen} onRemove={onRemoveSet} onRepair={onRepair} />
        <ResultPanel seeOnly={role === "member" ? myId || "none" : null} sets={list} tagOf={(x) => { const s = twin(x) && sign("set", setId(x)); return `${x.squad ? `・第 ${x.squad} 隊` : ""}${s ? `（${s.by}）` : ""}`; }} onWho={onWho} onStar={onStar}
          videoOf={(x) => videoFor(game, x.setNo) || x.video || ""} onAlign={onAlign} mayAlign={(x) => may("set", setId(x))}
          after={list.length > 0 && (
            <Fold key={decided} start={!decided} name="每一局" text={[`${list.length} 局`, unnamed && `${unnamed} 球還沒補是誰`, list.some(twin) && "有重複的"].filter(Boolean).join("，")}>
          {list.map((x) => (
            <div key={x._i} className="flex items-center gap-2 flex-wrap" style={{ borderTop: `1px solid ${C.edge}`, marginTop: 10, paddingTop: 10 }}>
              <span style={{ fontWeight: 800 }}>{x.squad ? `第 ${x.squad} 隊・` : ""}第 {x.setNo} 局</span>
              <span style={{ fontSize: 17, fontWeight: 800, color: x.us > x.them ? C.green : x.us < x.them ? C.red : C.ink }}>{x.us}：{x.them}</span>
              <span style={{ ...hint, flex: 1, minWidth: 90 }}>
                {x.vs ? `對第 ${x.vs} 隊・` : ""}{x.rallies.length} 球{x.input === "draw" ? "・用畫的" : ""}
                {x.rallies.some((ra) => ra.lent) && <span style={{ display: "block" }}>{x.rallies.filter((ra) => ra.lent).length} 球的發球或接發是從另一隊補的</span>}
                {sign("set", setId(x)) && <span style={{ display: "block" }}>{signText(sign("set", setId(x)))}</span>}
                {twin(x) && <span style={{ display: "block", fontWeight: 700 }}>{counted.includes(x) ? "這一局有兩份以上，用球數最多的這一份算" : "這一份不算進比分和數據"}</span>}
              </span>
              {canReopen(x) && may("set", setId(x)) && x.rallies.some(needsName) && (
                <button onClick={() => onNames(x._i)} aria-label={`補第 ${x.setNo} 局是誰`} style={btn}>補是誰（{x.rallies.filter(needsName).length} 球）</button>
              )}
              {!match && canReopen(x) && may("set", setId(x)) && <button onClick={() => onReopen(x._i)} aria-label={`打開第 ${x.setNo} 局來改`} style={btn}>打開來改</button>}
              {may("set", setId(x)) && (
                <button onClick={confirm(`s${x._i}`, () => onRemoveSet(x._i))} aria-label={`刪除第 ${x.setNo} 局`} style={danger(`s${x._i}`)}>
                  {armed === `s${x._i}` ? "確定刪除" : "刪除"}
                </button>
              )}
            </div>
          ))}
            </Fold>
          )}>
          {list.length > 0 && <ReviewPanel gameId={game.id} date={game.date} sets={list} practice={practiceOf(team)} role={role} onPractice={onPractice} />}
        </ResultPanel>
        {decided && recorder}
      </div>
    );
  }

  const wins = mine.filter((g) => !sets.some((x) => x.gameId === g.id && x.squad)).map((g) => gameScore(sets, g.id));
  const today = dateOf();
  const lineupText = [
    "先到「球員」加滿 6 個人",
    "還沒排，記比賽前排好就可以",
    formal.empty === 6 ? "還沒排，記比賽前排好就可以" : `還有 ${formal.empty} 格沒排人`,
    `6 個人都排好了，${MODE_LABEL[formal.mode] || formal.mode}`,
  ][formal.at];
  const coming = mine.filter((g) => {
    const s = gameScore(sets, g.id);
    const some = setsOf(sets, g.id).length > 0;
    return g.date >= today && Math.max(s.us, s.them) <= g.bestOf / 2 && !(some && g.kind === "練習賽");
  }).reverse();
  const played = mine.filter((g) => !coming.includes(g));
  const open = (id) => { setOpenId(id); window.scrollTo(0, 0); };
  const scoreOf = (g) => {
    if (!setsOf(sets, g.id).length) return "";
    const s = gameScore(sets, g.id);
    return <>{s.us !== s.them && <span style={{ fontSize: 14, marginRight: 8, color: s.us > s.them ? C.green : C.red }}>{s.us > s.them ? "贏" : "輸"}</span>}{s.us}：{s.them}</>;
  };
  const cups = groupCups(played);
  const dateIn = (d) => (daysTo(d, today) > 300 ? d : dayText(d));
  const row = (g, inCup = false) => (
    <Row key={g.id} name={g.opponent ? <Versus team={g.opponent} /> : g.name} right={scoreOf(g)} onClick={() => open(g.id)}
      text={<span style={note}>{[!inCup && g.opponent && g.name, dateIn(g.date), !inCup && (g.kind || "沒分類"), BEST_LABEL[g.bestOf]].filter(Boolean).join("・")}</span>} />
  );
  const winText = (list) => {
    const all = list.filter((g) => !sets.some((x) => x.gameId === g.id && x.squad)).map((g) => gameScore(sets, g.id));
    const [won, lost] = [all.filter((w) => w.us > w.them).length, all.filter((w) => w.us < w.them).length];
    return won + lost ? `贏 ${won} 場，輸 ${lost} 場` : "";
  };
  return (
    <div style={{ display: "grid", gap: 12 }}>
      {handed}
      <Lives list={lives} free={free} busy={busy} onGrab={onGrab} />
      {isLive && (
        <div className="flex items-center gap-2 flex-wrap" style={{ ...card, borderColor: SOFT_EDGE }}>
          <div style={{ flex: 1, fontWeight: 700 }}>正在記「{match.name}」第 {match.setNo} 局，{match.us}：{match.them}</div>
          <button onClick={onResume} style={primary}>繼續記</button>
        </div>
      )}
      <div style={flat}>
        {(role === "member" || formal.at < 3) && <Row name="正式陣容" text={<span style={note}>{formal.own ? "你自己試排的，只有你看得到" : lineupText}</span>} onClick={onFormal} />}
        <div className="flex items-center justify-between flex-wrap" style={{ marginTop: 18, gap: 8 }}>
          <h2 style={{ ...sub, margin: 0 }}>下一場</h2>
          {!creating && !importing && (
            <div className="flex gap-1">
              <button onClick={() => { setCreating(true); setTold(null); }} style={{ ...btn, minHeight: 44, fontSize: 15 }}>＋ 新增比賽</button>
              {role !== "member" && <button onClick={() => setMore(!more)} aria-label="比賽的更多功能" aria-expanded={more} style={{ ...btn, minHeight: 44, minWidth: 44, fontWeight: 800 }}>⋯</button>}
            </div>
          )}
        </div>
        {more && !creating && !importing && role !== "member" && <button onClick={() => { setMore(false); setImporting(true); setTold(null); }} style={{ ...btn, width: "100%", minHeight: 46, marginTop: 10 }}>匯入播放清單</button>}
        {creating && (
          <div style={{ marginTop: 14 }}>
            <GameForm submitLabel="建立比賽" onCancel={() => setCreating(false)}
              start={{ name: "", date: dateOf(), opponent: "", kind: GAME_KINDS[0], bestOf: 3, video: "" }}
              onSubmit={(f) => { setCreating(false); onCreate(f); }} />
          </div>
        )}
        {importing && (
          <ImportList team={team} games={games} onCancel={() => setImporting(false)}
            onImport={(plan) => { onImport(plan.games); setImporting(false); setTold(`匯入好了：新增 ${plan.made} 場${plan.filled ? `，另外 ${plan.filled} 場補上影片` : ""}。點一場進去，就能邊看影片邊記。`); }} />
        )}
        {told && <div role="status" style={{ marginTop: 10, padding: 10, borderRadius: 10, background: "#E3F1E6", fontSize: 14, fontWeight: 700 }}>{told}</div>}
        {!coming.length && !creating && !importing && <div style={{ ...note, marginTop: 8 }}>{mine.length ? "還沒有下一場。" : "還沒有比賽。按「＋ 新增比賽」，填名稱和日期。"}</div>}
        {coming.slice(0, 1).map((g) => row(g))}
        {coming.length > 0 && <button onClick={() => open(coming[0].id)} style={{ ...act, marginTop: 12 }}>記這場比賽</button>}
        {coming.length > 1 && <h2 style={sub}>之後的</h2>}
        {coming.slice(1).map((g) => row(g))}
        {played.length > 0 && <div className="flex items-baseline" style={{ gap: 10, marginTop: 24 }}>
          <h2 style={{ ...sub, margin: 0 }}>打過的</h2>
          {wins.some((w) => w.us !== w.them) && <span style={note}>贏 {wins.filter((w) => w.us > w.them).length} 場，輸 {wins.filter((w) => w.us < w.them).length} 場</span>}
        </div>}
        {cups.map((list) => (list.length < 2 ? row(list[0]) : (
          <div key={list[0].id} role="group" aria-label={list[0].name} style={{ marginTop: 16 }}>
            <div className="flex items-baseline" style={{ gap: 10, borderBottom: `1px solid ${C.edge}`, paddingBottom: 6 }}>
              <b style={{ flex: 1, fontSize: 16 }}>{list[0].name}<span style={{ ...note, fontWeight: 400, marginLeft: 8 }}>{list[0].kind || "沒分類"}</span></b>
              <span style={note}>{winText(list)}</span>
            </div>
            {list.map((g) => row(g, true))}
          </div>
        )))}
      </div>
    </div>
  );
}
