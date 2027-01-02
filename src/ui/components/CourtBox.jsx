import { C, MODE_LABEL, MODE_ORDER } from "../../foundation/constants.js";
import { roleOfSeat, samePairs } from "../../domain/team/seats.js";
import { ACCENT, field, GRAB, held, link, plainBtn, SOFT, target } from "../theme.js";

const SEATS = [3, 2, 1, 4, 5, 0];
const cellStyle = { border: "none", background: "none", fontFamily: "inherit", color: C.ink, minHeight: 64, padding: "6px 2px", borderRadius: 8, textAlign: "center", width: "100%" };
const small = { display: "block", fontSize: 14, color: C.muted, fontWeight: 400, minHeight: 19 };

export function CourtBox({ lineup, nameOf, me = null, picked = null, gap = null, onTap = null, onGap = null, keyOf = null, drag = null, tagFor = null, kept = [] }) {
  const { court, liberoId } = lineup;
  const tag = (z) => [roleOfSeat(lineup, z) || (tagFor && court[z] ? tagFor(court[z]) : ""), z === 0 ? "先發球" : ""].filter(Boolean).join("・");
  const guards = court.filter((id) => id && ((lineup.who || {})[id] || {}).libero);
  const cell = (z, label, text) => {
    const id = z === "libero" ? liberoId : court[z];
    const on = id ? picked === id : gap === z;
    const mine = !!id && id === me;
    const own = !!id && !picked && gap === null && kept.includes(id);
    const key = keyOf ? keyOf(id, z) : undefined;
    const style = { ...cellStyle, ...(keyOf && id ? GRAB : {}), ...(z === "libero" ? { minHeight: 44 } : {}), ...(on || own ? { background: SOFT } : {}), ...(mine ? { background: ACCENT, color: "#fff" } : {}), ...(drag && drag.key === key ? held : drag && drag.over === key ? target : {}) };
    const inner = (
      <>
        <span style={{ display: "block", fontSize: 20, lineHeight: 1.3, fontWeight: on || mine || own ? 700 : 400, overflowWrap: "anywhere", ...(id ? {} : { fontSize: 17, color: on || picked ? ACCENT : z === "libero" || !onGap ? C.muted : C.red }) }}>
          {id ? nameOf(id) || "？" : picked ? "放這裡" : z === "libero" ? "沒有" : onGap ? "缺人" : "還沒排"}
        </span>
        {z !== "libero" && <span style={{ ...small, ...(mine ? { color: "#fff" } : {}) }}>{text}</span>}
      </>
    );
    return onTap ? (
      <button key={z} data-drag={key} aria-pressed={on} aria-description={own ? "你點的人" : undefined} aria-label={id ? nameOf(id) : `${label}空位`} onClick={() => (id ? onTap(id) : onGap(z))} style={{ ...style, cursor: "pointer" }}>{inner}</button>
    ) : <div key={z} style={style}>{inner}</div>;
  };
  const spare = roleOfSeat(lineup, 0) || liberoId;
  const order = court.map((id) => nameOf(id)).filter(Boolean);
  return (
    <div>
      <div role="group" aria-label="場上的位置" style={{ border: `1px solid ${C.edge}`, borderRadius: "0 0 10px 10px", borderTop: "none", background: "#FAFBFC" }}>
        <div style={{ borderTop: `4px solid ${C.ink}`, textAlign: "center", fontSize: 13, color: C.muted, paddingTop: 2 }}>網子</div>
        <div style={{ display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 4, padding: "0 4px 2px" }}>{SEATS.slice(0, 3).map((z) => cell(z, roleOfSeat(lineup, z), tag(z)))}</div>
        <div style={{ borderTop: `1px dashed ${C.edge}`, display: "grid", gridTemplateColumns: "repeat(3, minmax(0, 1fr))", gap: 4, padding: "2px 4px 4px" }}>{SEATS.slice(3).map((z) => cell(z, roleOfSeat(lineup, z), tag(z)))}</div>
      </div>
      {spare && (liberoId || onGap) && (
        <div className="flex items-center" style={{ gap: 12, marginTop: 4 }}>
          <span style={{ fontSize: 16, color: C.muted }}>自由</span>
          <div style={{ width: 84 }}>{cell("libero", "自由", "")}</div>
          {liberoId && guards.length > 0 && <span style={{ fontSize: 14, color: C.muted }}>後排替{guards.map(nameOf).join("、")}</span>}
        </div>
      )}
      {order.length === 6 && <div style={{ fontSize: 15, color: C.muted, marginTop: 8 }}>發球順序：{order.join(" ")}</div>}
    </div>
  );
}

export function ModeSelect({ mode, onMode, disabled }) {
  return (
    <label className="flex items-center" style={{ gap: 10, margin: "4px 0 10px", fontSize: 17, color: C.muted }}>陣形
      <select aria-label="陣形" disabled={disabled} value={mode || ""} onChange={(ev) => onMode(ev.target.value)} style={{ ...field, flex: 1, maxWidth: 260, fontSize: 17, minHeight: 44, fontWeight: 700 }}>
        {!mode && <option value="" disabled>還沒選</option>}
        {MODE_ORDER.map((k) => <option key={k} value={k}>{MODE_LABEL[k] || k}</option>)}
      </select>
    </label>
  );
}

export function CourtTools({ lineup, onTurn, onSwap, onSheet, onMore, onFlow = null, news = "", onNews }) {
  const tool = { ...plainBtn, minHeight: 46, padding: "4px 2px", fontSize: 15 };
  const row = (n) => ({ display: "grid", gridTemplateColumns: `repeat(${n}, minmax(0, 1fr))`, gap: 6 });
  const pairs = samePairs(lineup);
  return (
    <>
      <div role="group" aria-label="換位置" style={{ display: "grid", gap: 6, marginTop: 10 }}>
        <div style={row(2)}>
          <button onClick={() => onTurn(-1)} style={tool}>逆轉一格</button>
          <button onClick={() => onTurn(1)} style={tool}>輪轉一格</button>
        </div>
        {pairs.length > 0 && <div style={row(pairs.length)}>{pairs.map(({ role, ids }) => <button key={role} onClick={() => onSwap(...ids)} style={tool}>{role}互換</button>)}</div>}
      </div>
      <div className="flex flex-wrap" style={{ columnGap: 22 }}>
        <button onClick={onSheet} style={{ ...link, minHeight: 44 }}>看六輪全圖</button>
        {onFlow && <button onClick={onFlow} style={{ ...link, minHeight: 44 }}>一球一球走</button>}
        <button onClick={onMore} style={{ ...link, minHeight: 44, color: C.muted }}>其他設定</button>
      </div>
      {news && <button onClick={onNews} style={{ ...link, display: "block", minHeight: 44, color: C.muted }}>{news} ›</button>}
    </>
  );
}
