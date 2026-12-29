import { MODE_LABEL, MODE_DESC, ZONE_NAME } from "../../foundation/constants.js";
import { squadName } from "../../domain/practice/squads.js";
import { btn, primary, card, title, hint } from "../theme.js";

const clock = (ms) => new Date(ms).toLocaleTimeString("zh-TW", { hour: "2-digit", minute: "2-digit", hour12: false });

export function PubPanel({ pub, roster, playerId, onOpen }) {
  if (!pub) return <div style={card}><b>這次的隊伍還在排</b><div style={hint}>排好發布以後，會出現在這裡。</div></div>;
  const nameOf = (id) => (roster.find((e) => e.id === id) || {}).name || "？";
  const mine = pub.teams.map((t, i) => ({ t, i })).filter(({ t }) => t.ids.includes(playerId));
  const rec = pub.record.find((r) => r.id === playerId);
  const spot = ({ t }) => {
    const slot = t.lineup.court.indexOf(playerId);
    const role = (t.lineup.who[playerId] || {}).role;
    if (slot >= 0) return `${role ? `${role}・` : ""}從 ${slot + 1} 號位（${ZONE_NAME[slot + 1].split("・")[0]}）開始`;
    return t.lineup.liberoId === playerId ? "自由球員" : "替補";
  };
  return (
    <>
      {pub.at !== pub.first && <div role="note" style={{ ...card, fontWeight: 700, padding: 10 }}>隊伍在 {clock(pub.at)} 改過，這是最新的。</div>}
      {mine.map((x) => (
        <div key={x.i} style={card}>
          <div style={{ fontSize: 22, fontWeight: 800 }}>你在{squadName(x.i)}</div>
          <div style={{ fontSize: 16, fontWeight: 700, marginTop: 4 }}>{spot(x)}</div>
          {x.t.lineup.mode && <div style={{ marginTop: 10 }}><b>{MODE_LABEL[x.t.lineup.mode]}</b><div style={hint}>{MODE_DESC[x.t.lineup.mode]}</div></div>}
          {x.t.note && <div style={{ marginTop: 10 }}><b>要注意</b><div style={{ fontSize: 15 }}>{x.t.note}</div></div>}
          <div className="flex gap-2" style={{ marginTop: 12 }}>
            <button onClick={() => onOpen(x.i, "flow")} style={{ ...primary, flex: 1, minHeight: 48 }}>先發球、先接發怎麼走</button>
            <button onClick={() => onOpen(x.i, "sheet")} style={{ ...btn, minHeight: 48 }}>六輪全圖</button>
          </div>
        </div>
      ))}
      {rec && <div style={card}><div style={{ fontSize: 22, fontWeight: 800 }}>這次幫忙記錄</div><div style={{ fontSize: 15, marginTop: 4 }}>{rec.note || "要記哪一隊，問一下管理員。"}</div></div>}
      <div style={card}>
        <div style={title}>這次的隊伍</div>
        {pub.teams.map((t, i) => (
          <div key={i} style={{ marginTop: 10 }}>
            <div className="flex items-center"><b style={{ flex: 1 }}>{squadName(i)}</b><button aria-label={`看${squadName(i)}怎麼站`} onClick={() => onOpen(i, "flow")} style={btn}>看怎麼站</button></div>
            <div style={{ fontSize: 14, marginTop: 4, lineHeight: 1.8 }}>{t.ids.map(nameOf).join("、")}</div>
          </div>
        ))}
        {pub.record.length > 0 && <div style={{ marginTop: 10 }}><b>記錄</b><div style={{ fontSize: 14 }}>{pub.record.map((r) => nameOf(r.id) + (r.note ? `（${r.note}）` : "")).join("、")}</div></div>}
      </div>
    </>
  );
}
