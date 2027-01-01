import { useState } from "react";
import { jobsOf, partnerOf, spotsOf, WHATS } from "../../domain/practice/jobs.js";
import { squadName, squadsOn } from "../../domain/practice/squads.js";
import { act, choose, link, note, sub } from "../theme.js";

const grid = (n) => ({ display: "grid", gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, gap: 8 });
const cell = (on) => ({ ...choose(on), minHeight: 48, fontSize: 16, padding: "8px 10px" });

export function JobPanel({ practice, roster, date, id, kind, left, onDone }) {
  const { teams } = squadsOn(practice, roster, date);
  const open = teams.map((t, i) => ({ t, i })).filter(({ t }) => t.ids.some((x) => x !== id));
  const had = jobsOf(practice, date)[id];
  const old = had && had.do === kind && open.some(({ i }) => i === had.team) ? had : null;
  const [at, setAt] = useState(old ? old.team : open.length ? open[0].i : 0);
  const [who, setWho] = useState(old && old.who ? old.who : null);
  const [plays, setPlays] = useState(old ? !!old.sub : true);
  const [sub2, setSub] = useState(old && old.sub ? old.sub : null);
  const [other, setOther] = useState(false);
  const [what, setWhat] = useState(old && old.what ? old.what : "all");
  const t = teams[at];
  if (!open.length) return <div style={note}>場上還沒有別人，先把隊伍分好再回來。</div>;
  const spots = spotsOf(t, roster).filter((x) => x.id !== id);
  const nameOf = (x) => (roster.find((e) => e.id === x) || {}).name || "？";
  const seen = spots.some((x) => x.id === who) ? who : null;
  const mate = seen && partnerOf(t, roster, seen);
  const out = spots.some((x) => x.id === sub2) ? sub2 : mate === id ? seen : mate;
  const ready = kind === "record" || !!seen;
  const unset = !(t.lineup.court || []).length || t.lineup.court.some((x) => !x);
  const done = () => onDone(kind === "learn" ? { do: "learn", team: at, who: seen, sub: plays ? out : null } : { do: "record", team: at, what });
  const team = open.length > 1 && (
    <>
      <div style={sub}>{kind === "learn" ? "看哪一隊" : "記哪一隊"}</div>
      <div role="group" aria-label={kind === "learn" ? "看哪一隊" : "記哪一隊"} style={grid(open.length)}>
        {open.map(({ i }) => <button key={i} aria-pressed={at === i} onClick={() => { setAt(i); setWho(null); setSub(null); setOther(false); }} style={cell(at === i)}>{squadName(i)}</button>)}
      </div>
    </>
  );
  return (
    <>
      {team}
      {kind === "learn" ? (
        <>
          <div style={sub}>看誰學</div>
          <div style={{ ...note, marginBottom: 6 }}>選打同一個位置、最穩的人。</div>
          <div role="group" aria-label="看誰學" style={grid(3)}>
            {spots.map((x) => (
              <button key={x.id} aria-pressed={seen === x.id} onClick={() => { setWho(x.id); setSub(null); setOther(false); }} style={{ ...cell(seen === x.id), textAlign: "left" }}>
                <b style={{ display: "block" }}>{x.spot || "位置還沒定"}</b><span style={{ fontSize: 15, fontWeight: 400 }}>{x.name}</span>
              </button>
            ))}
          </div>
          <div style={sub}>這次會上場嗎</div>
          <div role="group" aria-label="這次會上場嗎" style={grid(2)}>
            {[[true, "等一下會換上去"], [false, "整場在場下"]].map(([k, l]) => <button key={l} aria-pressed={plays === k} onClick={() => setPlays(k)} style={cell(plays === k)}>{l}</button>)}
          </div>
          {plays && seen && (
            <>
              <div className="flex items-center" style={{ gap: 14, marginTop: 8, fontSize: 16 }}>
                <span>換誰下來：<b>{nameOf(out)}</b></span>
                {spots.length > 1 && <button aria-expanded={other} onClick={() => setOther(!other)} style={{ ...link, minHeight: 44 }}>{other ? "收起來" : "換別人"}</button>}
              </div>
              {out !== seen && !other && <div style={note}>{nameOf(seen)}留在場上，{nameOf(id)}上去以後還可以看她。</div>}
              {other && <div role="group" aria-label="換誰下來" style={grid(3)}>{spots.map((x) => <button key={x.id} aria-pressed={out === x.id} onClick={() => { setSub(x.id); setOther(false); }} style={cell(out === x.id)}>{x.name}</button>)}</div>}
            </>
          )}
        </>
      ) : (
        <>
          <div style={sub}>記什麼</div>
          <div role="group" aria-label="記什麼">
            <button aria-pressed={what === "all"} onClick={() => setWhat("all")} style={{ ...cell(what === "all"), width: "100%", textAlign: "left" }}><b style={{ display: "block" }}>{WHATS[0][1]}</b><span style={{ fontSize: 15, fontWeight: 400 }}>怎麼得分、怎麼失分，是誰</span></button>
            <div style={{ ...note, margin: "12px 0 6px" }}>有兩個人以上一起記，才分開記一項：</div>
            <div style={grid(2)}>{WHATS.slice(1).map(([k, l]) => <button key={k} aria-pressed={what === k} onClick={() => setWhat(k)} style={cell(what === k)}>{l}</button>)}</div>
          </div>
        </>
      )}
      {unset && <div style={{ ...note, marginTop: 14 }}>{squadName(at)}的站位還沒排好。先安排沒關係，排好以後才能{kind === "learn" ? "看站位" : "開始記"}。</div>}
      <button disabled={!ready} onClick={done} style={{ ...act, marginTop: 18, opacity: ready ? 1 : 0.4 }}>{ready ? (left ? `好了，換下一個人（還有 ${left} 人）` : "好了") : "先選要看誰"}</button>
    </>
  );
}
