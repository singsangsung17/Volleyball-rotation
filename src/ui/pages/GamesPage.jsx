import { useState } from "react";
import { C, MODE_LABEL } from "../../foundation/constants.js";
import { GAME_KINDS, BEST_OF, BEST_LABEL, dateOf, gameProblem, setProblem, setsOf, nextSetNo, targetOf, gameScore, videoFor, countedSets } from "../../domain/match/game.js";
import { setId } from "../../data/shareItems.js";
import { btn, primary, card, field, title, hint, pick } from "../theme.js";
import { Field } from "../components/Field.jsx";
import { ImportList } from "./ImportList.jsx";
import { ResultPanel } from "./ResultPanel.jsx";

const gridStyle = { display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))" };
const alertStyle = { color: C.red, fontSize: 13, fontWeight: 700, marginTop: 8 };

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

function StartSet({ game, sets, team, onStart, onLineup }) {
  const auto = nextSetNo(sets, game.id);
  const [typed, setTyped] = useState(null);
  const [more, setMore] = useState(false);
  const [input, setInput] = useState("quick");
  const no = typed === null ? auto : Number(typed);
  const bad = setProblem(game, sets, no);
  const names = team.court.map((id) => (team.roster.find((e) => e.id === id) || {}).name);
  const ready = team.court.every(Boolean);
  if (typed === null && auto > game.bestOf) return <div style={{ ...card, ...hint }}>這場的 {game.bestOf} 局都記完了。</div>;
  const score = gameScore(sets, game.id);
  if (!more && Math.max(score.us, score.them) * 2 > game.bestOf) {
    return (
      <div className="flex items-center gap-2 flex-wrap" style={card}>
        <div style={{ flex: 1, fontWeight: 700 }}>這場是{BEST_LABEL[game.bestOf] || `最多 ${game.bestOf} 局`}，已經 {score.us}：{score.them}，{score.us > score.them ? "我們贏了" : "對方贏了"}。</div>
        <button onClick={() => setMore(true)} style={btn}>還是要再記一局</button>
      </div>
    );
  }
  return (
    <div style={card}>
      <div style={title}>記下一局</div>
      <div style={{ ...gridStyle, marginTop: 12 }}>
        <Field label="第幾局" need>
          <input type="number" min="1" max={game.bestOf} value={typed === null ? auto : typed} onChange={(ev) => setTyped(ev.target.value)} style={field} />
        </Field>
        <div>
          <div style={{ fontSize: 12.5, fontWeight: 700, marginBottom: 4 }}>怎麼記</div>
          <div className="flex gap-1">
            <button onClick={() => setInput("quick")} aria-pressed={input === "quick"} style={pick(input === "quick")}>按兩下</button>
            <button onClick={() => setInput("draw")} aria-pressed={input === "draw"} style={pick(input === "draw")}>用畫的</button>
          </div>
        </div>
      </div>
      <div style={{ ...hint, marginTop: 10 }}>
        {input === "quick" ? "一球結束後，按怎麼得分或失分，再點一個名字。" : "一下一下畫圈、叉、勾，看得到落點。"}
        {!bad && `這一局打到 ${targetOf(game.bestOf, no)} 分，要贏 2 分。`}
        {!bad && videoFor(game, no) && `第 ${no} 局的影片已經有了，開始後會直接出現。`}
      </div>
      {bad && <div role="alert" style={alertStyle}>{bad}</div>}
      {ready ? (
        <>
          <div style={{ fontSize: 13, marginTop: 10 }}>
            <b>場上：</b>{names.map((n, i) => `${i + 1}號 ${n || "？"}`).join("、")}
            {team.mode && `（${MODE_LABEL[team.mode] || team.mode}）`}
            <button onClick={onLineup} style={{ ...btn, padding: "4px 9px", marginLeft: 8 }}>改陣容</button>
          </div>
          <div className="flex gap-2" style={{ marginTop: 12 }}>
            {[[true, "先發球"], [false, "先接發球"]].map(([s, l]) => (
              <button key={l} disabled={!!bad} onClick={() => onStart({ game, setNo: no, input, weServe: s, target: targetOf(game.bestOf, no) })}
                style={{ ...primary, flex: 1, padding: "13px 0", fontSize: 16, opacity: bad ? 0.4 : 1 }}>{l}</button>
            ))}
          </div>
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

const when = (ms) => {
  const d = new Date(ms);
  return `${d.getMonth() + 1}/${d.getDate()} ${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`;
};
const signText = (s) => (s ? `${s.by} 記的・${s.editor ? `${s.editor} ` : ""}${when(s.at)} 更新` : "");

function Lives({ list }) {
  return list.map((x) => (
    <div key={x.id} role="status" style={{ ...card, padding: 12, fontWeight: 700 }}>
      {x.who} 正在記「{x.name}」第 {x.setNo} 局，{x.us}：{x.them}
    </div>
  ));
}

export function GamesPage({ team, games, sets, match, openId, setOpenId, onCreate, onPatch, onRemove, onStart, onResume, onLineup, onRemoveSet, onWho, onStar, onImport, onReopen, canReopen, onAlign, sign = () => null, may = () => true, lives = [] }) {
  const [creating, setCreating] = useState(false);
  const [importing, setImporting] = useState(false);
  const [told, setTold] = useState(null);
  const [editing, setEditing] = useState(false);
  const [armed, setArmed] = useState(null);
  const mine = games.filter((g) => g.teamId === team.id).sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  const game = mine.find((g) => g.id === openId);
  const vs = (g) => [g.date, g.opponent && `對 ${g.opponent}`, g.kind || "沒分類", BEST_LABEL[g.bestOf]].filter(Boolean).join("・");
  const confirm = (key, run) => () => { if (armed === key) { run(); setArmed(null); } else setArmed(key); };
  const danger = (key) => ({ ...btn, color: armed === key ? "#fff" : C.red, background: armed === key ? C.red : C.panel });
  const isLive = match && (!match.teamId || match.teamId === team.id);

  if (game) {
    const list = setsOf(sets, game.id);
    const score = gameScore(sets, game.id);
    const counted = countedSets(list);
    const twin = (x) => list.filter((y) => y.setNo && y.setNo === x.setNo).length > 1;
    return (
      <div style={{ display: "grid", gap: 12 }}>
        <div style={card}>
          <button onClick={() => { setOpenId(null); setEditing(false); setArmed(null); }} style={{ ...btn, marginBottom: 12 }}>← 所有比賽</button>
          {editing ? (
            <GameForm start={game} submitLabel="存起來" onCancel={() => setEditing(false)}
              onSubmit={(f) => { onPatch(game.id, { ...f, name: f.name.trim(), opponent: f.opponent.trim(), video: (f.video || "").trim() }); setEditing(false); }} />
          ) : (
            <div className="flex items-center gap-2 flex-wrap">
              <div style={{ flex: 1, minWidth: 180 }}>
                <div style={{ fontSize: 22, fontWeight: 800 }}>{game.name}</div>
                <div style={hint}>{vs(game)}</div>
              </div>
              <div style={{ fontSize: 26, fontWeight: 800 }} aria-label="局數">{score.us}：{score.them}</div>
              {may("game", game.id) && <button onClick={() => setEditing(true)} style={btn}>改資料</button>}
              {!(match && match.gameId === game.id) && may("game", game.id) && (
                <button onClick={confirm("game", () => { onRemove(game.id); setOpenId(null); })} style={danger("game")}>
                  {armed === "game" ? `連同 ${list.length} 局一起刪除` : "刪除比賽"}
                </button>
              )}
            </div>
          )}
          {list.map((x) => (
            <div key={x._i} className="flex items-center gap-2 flex-wrap" style={{ borderTop: `1px solid ${C.edge}`, marginTop: 10, paddingTop: 10 }}>
              <span style={{ fontWeight: 800 }}>第 {x.setNo} 局</span>
              <span style={{ fontSize: 17, fontWeight: 800, color: x.us > x.them ? C.green : x.us < x.them ? C.red : C.ink }}>{x.us}：{x.them}</span>
              <span style={{ ...hint, flex: 1, minWidth: 90 }}>
                {x.rallies.length} 球{x.input === "draw" ? "・用畫的" : ""}
                {sign("set", setId(x)) && <span style={{ display: "block" }}>{signText(sign("set", setId(x)))}</span>}
                {twin(x) && <span style={{ display: "block", fontWeight: 700 }}>{counted.includes(x) ? "這一局有兩份以上，用球數最多的這一份算" : "這一份不算進比分和數據"}</span>}
              </span>
              {!match && canReopen(x) && may("set", setId(x)) && <button onClick={() => onReopen(x._i)} aria-label={`打開第 ${x.setNo} 局來改`} style={btn}>打開來改</button>}
              {may("set", setId(x)) && (
                <button onClick={confirm(`s${x._i}`, () => onRemoveSet(x._i))} aria-label={`刪除第 ${x.setNo} 局`} style={danger(`s${x._i}`)}>
                  {armed === `s${x._i}` ? "確定刪除" : "刪除"}
                </button>
              )}
            </div>
          ))}
        </div>
        <Lives list={lives.filter((x) => x.gameId === game.id)} />
        {match ? (
          <div className="flex items-center gap-2 flex-wrap" style={card}>
            <div style={{ flex: 1, fontWeight: 700 }}>
              {isLive ? `正在記「${match.name}」第 ${match.setNo} 局，${match.us}：${match.them}` : "另一支隊伍有一局還沒記完，先去那一隊結束，才能記新的。"}
            </div>
            {isLive && <button onClick={onResume} style={primary}>繼續記</button>}
          </div>
        ) : <StartSet key={`${game.id}-${list.length}`} game={game} sets={sets} team={team} onStart={onStart} onLineup={onLineup} />}
        <ResultPanel sets={list} tagOf={(x) => { const s = twin(x) && sign("set", setId(x)); return s ? `（${s.by}）` : ""; }} onWho={onWho} onStar={onStar}
          videoOf={(x) => videoFor(game, x.setNo) || x.video || ""} onAlign={onAlign} mayAlign={(x) => may("set", setId(x))} />
      </div>
    );
  }

  const wins = mine.map((g) => gameScore(sets, g.id));
  return (
    <div style={{ display: "grid", gap: 12 }}>
      <Lives list={lives} />
      {isLive && (
        <div className="flex items-center gap-2 flex-wrap" style={{ ...card, borderColor: C.ink }}>
          <div style={{ flex: 1, fontWeight: 700 }}>正在記「{match.name}」第 {match.setNo} 局，{match.us}：{match.them}</div>
          <button onClick={onResume} style={primary}>繼續記</button>
        </div>
      )}
      <div style={card}>
        <div className="flex items-center justify-between">
          <div>
            <div style={title}>比賽</div>
            {mine.length > 0 && <div style={hint}>{mine.length} 場，贏 {wins.filter((w) => w.us > w.them).length} 場、輸 {wins.filter((w) => w.us < w.them).length} 場</div>}
          </div>
          {!creating && !importing && (
            <div className="flex gap-1 flex-wrap" style={{ justifyContent: "flex-end" }}>
              <button onClick={() => { setImporting(true); setTold(null); }} style={btn}>匯入播放清單</button>
              <button onClick={() => { setCreating(true); setTold(null); }} style={primary}>＋ 新增比賽</button>
            </div>
          )}
        </div>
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
        {told && <div role="status" style={{ marginTop: 10, padding: 10, borderRadius: 10, background: "#E3F1E6", fontSize: 13.5, fontWeight: 700 }}>{told}</div>}
        {mine.length === 0 && !creating && !importing && <div style={{ ...hint, marginTop: 10 }}>還沒有比賽。先新增一場，填名稱和日期，再開始記第 1 局。</div>}
        {mine.map((g) => {
          const s = gameScore(sets, g.id);
          return (
            <button key={g.id} onClick={() => setOpenId(g.id)} className="flex items-center gap-2"
              style={{ ...btn, width: "100%", textAlign: "left", marginTop: 10, padding: "12px 14px" }}>
              <span style={{ flex: 1, minWidth: 0 }}>
                <span style={{ display: "block", fontSize: 16, fontWeight: 800 }}>{g.name}</span>
                <span style={hint}>{vs(g)}</span>
              </span>
              <span style={{ fontSize: 13, fontWeight: 700, color: s.us > s.them ? C.green : s.us < s.them ? C.red : C.muted }}>
                {s.us > s.them ? "贏" : s.us < s.them ? "輸" : ""}
              </span>
              <span style={{ fontSize: 20, fontWeight: 800 }}>{s.us}：{s.them}</span>
            </button>
          );
        })}
      </div>
    </div>
  );
}
