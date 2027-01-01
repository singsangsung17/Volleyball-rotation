import { useState } from "react";
import { PARTS } from "../../domain/match/parts.js";
import { squadName } from "../../domain/practice/squads.js";
import { act, choose, link, note, sub } from "../theme.js";

const grid = { display: "grid", gridTemplateColumns: "repeat(2, minmax(0, 1fr))", gap: 8, marginTop: 8 };
const cell = (on) => ({ ...choose(on), minHeight: 50, fontSize: 17 });
const isSet = (t) => t.lineup.court.length > 0 && t.lineup.court.every(Boolean);

export function PairPick({ teams, r, round, onGo }) {
  const [anew, setAnew] = useState(false);
  const [two, setTwo] = useState([]);
  const [first, setFirst] = useState(null);
  const part = PARTS[r.what] ? r.what : null;
  const go = (mine, other, serve, id) => onGo(mine, { vs: other, serve, round: id });
  const word = (i) => `開始記${squadName(i)}${part ? `的${PARTS[part].label}` : ""}`;
  if (round && !anew) {
    const mine = part ? [round.a, round.b][r.side || 0] : round.open[0];
    if (mine !== undefined) {
      const other = mine === round.a ? round.b : round.a;
      return (
        <>
          <div style={{ fontSize: 25, fontWeight: 800 }}>現在{squadName(round.a)}打{squadName(round.b)}</div>
          <div style={{ fontSize: 16, marginTop: 4 }}>{round.who}在記{squadName(round.a)}，{squadName(round.aServes ? round.a : round.b)}先發球。</div>
          <button onClick={() => go(mine, other, mine === round.a ? round.aServes : !round.aServes, round.id)} style={{ ...act, marginTop: 16 }}>{word(mine)}</button>
          <button onClick={() => setAnew(true)} style={{ ...link, minHeight: 44 }}>不是這兩隊，重選</button>
        </>
      );
    }
  }
  const tap = (i) => { setFirst(null); setTwo(two.includes(i) ? two.filter((x) => x !== i) : [...two, i].slice(-2)); };
  const ready = two.length === 2 && first !== null;
  const mine = two[r.side || 0];
  return (
    <>
      <div style={{ fontSize: 25, fontWeight: 800 }}>現在是哪兩隊打？</div>
      <div role="group" aria-label="現在是哪兩隊打" style={grid}>{teams.map((t, i) => <button key={i} disabled={!isSet(t)} aria-pressed={two.includes(i)} onClick={() => tap(i)} style={{ ...cell(two.includes(i)), opacity: isSet(t) ? 1 : 0.4 }}>{squadName(i)}</button>)}</div>
      {teams.some((t) => !isSet(t)) && <div style={{ ...note, marginTop: 6 }}>站位還沒排滿的隊不能選。</div>}
      {two.length === 2 && (
        <>
          <div style={sub}>誰先發球？</div>
          <div role="group" aria-label="誰先發球" style={grid}>{two.map((i) => <button key={i} aria-pressed={first === i} onClick={() => setFirst(i)} style={cell(first === i)}>{squadName(i)}</button>)}</div>
        </>
      )}
      <button disabled={!ready} onClick={() => go(mine, two.find((i) => i !== mine), first === mine)} style={{ ...act, marginTop: 18, opacity: ready ? 1 : 0.4 }}>{ready ? word(mine) : two.length < 2 ? "先選兩隊" : "先選誰先發球"}</button>
      {ready && !part && <div style={{ ...note, marginTop: 8 }}>記{squadName(two.find((i) => i !== mine))}的人打開，就直接跟上，不用再選。</div>}
    </>
  );
}
