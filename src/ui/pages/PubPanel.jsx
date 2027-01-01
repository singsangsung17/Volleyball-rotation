import { C, MODE_LABEL, MODE_DESC, ZONE_NAME } from "../../foundation/constants.js";
import { squadName } from "../../domain/practice/squads.js";
import { MiniCourt } from "../components/MiniCourt.jsx";
import { act, btn, note, plainBtn, sub } from "../theme.js";

const clock = (ms) => new Date(ms).toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit", hour12: false });
const big = { fontSize: 25, fontWeight: 800, marginTop: 16 };

export function PubPanel({ pub, roster, playerId, onOpen }) {
  if (!pub) return <div style={{ marginTop: 16 }}><b style={{ fontSize: 18 }}>這次的隊伍還在排</b><div style={note}>排好發布以後，會出現在這裡。</div></div>;
  const nameOf = (id) => (roster.find((e) => e.id === id) || {}).name || "";
  const mine = pub.teams.map((t, i) => ({ t, i })).filter(({ t }) => t.ids.includes(playerId));
  const rec = pub.record.find((r) => r.id === playerId);
  const spot = ({ t }) => {
    const slot = t.lineup.court.indexOf(playerId);
    const role = (t.lineup.who[playerId] || {}).role;
    if (slot >= 0) return `${role ? `${role}，` : ""}從${ZONE_NAME[slot + 1].split("・")[0]}（${slot + 1} 號位）開始`;
    return t.lineup.liberoId === playerId ? "自由球員" : "替補";
  };
  return (
    <>
      {pub.at !== pub.first && <div role="note" style={{ ...note, marginTop: 12 }}>隊伍在 {clock(pub.at)} 改過，這是最新的。</div>}
      {mine.map((x) => (
        <div key={x.i}>
          <div style={big}>你在{squadName(x.i)}</div>
          <div style={{ fontSize: 16 }}>{spot(x)}</div>
          {x.t.note && <div style={{ fontSize: 16, marginTop: 4 }}><b>要注意</b>{" "}{x.t.note}</div>}
          <MiniCourt lineup={x.t.lineup} nameOf={nameOf} me={playerId} />
          {x.t.lineup.mode && <div style={{ ...note, marginTop: 8 }}><b style={{ color: C.ink }}>{MODE_LABEL[x.t.lineup.mode]}</b>{" "}{MODE_DESC[x.t.lineup.mode]}</div>}
          <button onClick={() => onOpen(x.i, "flow")} style={{ ...act, marginTop: 12 }}>先發球、先接發怎麼走</button>
          <button onClick={() => onOpen(x.i, "sheet")} style={{ ...plainBtn, marginTop: 8 }}>六輪全圖</button>
        </div>
      ))}
      {rec && pub.teams.length > 0 && <div><div style={big}>這次幫忙記錄</div><div style={{ fontSize: 16 }}>{rec.note || "要記哪一隊，問一下管理員。"}</div></div>}
      {pub.drills && (
        <div role="group" aria-label="這次練什麼">
          <div style={sub}>這次練什麼</div>
          {pub.drills.map((d) => <div key={d.name} style={{ fontSize: 16, lineHeight: 1.8 }}>{d.name}{d.note && <span style={note}>{" "}{d.note}</span>}</div>)}
        </div>
      )}
      <div style={sub}>這次的隊伍</div>
      {!pub.teams.length && <div style={note}>還沒分隊。</div>}
      {pub.teams.map((t, i) => (
        <div key={i} className="flex items-center gap-2" style={{ borderBottom: `1px solid ${C.edge}`, padding: "10px 0" }}>
          <div style={{ flex: 1 }}><b style={{ fontSize: 16 }}>{squadName(i)}</b><div style={note}>{t.ids.map((id) => nameOf(id) || "？").join("、")}</div></div>
          <button aria-label={`看${squadName(i)}怎麼站`} onClick={() => onOpen(i, "flow")} style={{ ...btn, minHeight: 44 }}>看怎麼站</button>
        </div>
      ))}
      {pub.teams.length > 0 && pub.record.length > 0 && <div style={{ ...note, marginTop: 10 }}>記錄：{pub.record.map((r) => (nameOf(r.id) || "？") + (r.note ? `（${r.note}）` : "")).join("、")}</div>}
    </>
  );
}
