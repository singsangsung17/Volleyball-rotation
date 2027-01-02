import { useRef, useState } from "react";
import { C, FONT, recvChoices, recvLabel } from "../../foundation/constants.js";
import { DEF_MAP } from "../../domain/team/anchors.js";
import { checkLegal, showsReach } from "../../domain/rotation/rotation.js";
import { REACH, paceOf } from "../../domain/match/reach.js";
import { NameCourt } from "../components/NameCourt.jsx";
import { ACCENT, btn, card, choose, field, link, note, pick, plainBtn } from "../theme.js";

const TABS = [["serve", "發球"], ["recv", "接發"], ["def", "防守"]];
const SIDES = [["d3", "左邊打"], ["d2", "中間打"], ["d1", "右邊打"]];
const SHOW = [["name", "名字"], ["number", "背號"], ["role", "位置"]];
const ROUNDS = [0, 1, 2, 3, 4, 5];
const sideText = (scene) => (SIDES.find(([k]) => k === scene) || [])[1];

function Zoom({ r, scene, paces, draw, form, changed, moved, lookOnly, whyOf, onWhy, onMove, onUndo, onClose }) {
  const box = useRef(null);
  const [pace, setPace] = useState(paceOf(scene));
  const [held, setHeld] = useState(null);
  const fm = form(r, scene);
  const wrong = fm.ok && scene === "recv" ? checkLegal(fm.spots) : [];
  const move = (ev) => {
    if (!held || !box.current) return;
    const rect = box.current.getBoundingClientRect();
    const [, y, w] = box.current.getAttribute("viewBox").split(" ").map(Number);
    const k = w / rect.width;
    const at = [((ev.clientX - rect.left) * k) / 100, ((ev.clientY - rect.top) * k + y) / 100];
    onMove(r, scene, held, [+Math.max(0.04, Math.min(0.96, at[0])).toFixed(3), +Math.max(0, Math.min(1.15, at[1])).toFixed(3)]);
  };
  const side = sideText(scene);
  return (
    <div onClick={onClose} className="fixed inset-0 flex items-center justify-center no-print" style={{ background: "rgba(27,36,48,0.6)", zIndex: 50, padding: 12 }}>
      <div role="dialog" aria-label={`第 ${r + 1} 輪`} onClick={(ev) => ev.stopPropagation()} style={{ ...card, width: "100%", maxWidth: 440, maxHeight: "94vh", overflowY: "auto" }}>
        <div className="flex items-center justify-between" style={{ marginBottom: 10 }}>
          <b style={{ fontSize: 19 }}>第 {r + 1} 輪{"  "}{side ? `防守：對方${side}` : scene === "serve" ? "發球" : "接發"}</b>
          <button onClick={onClose} style={{ ...btn, minHeight: 44 }}>關閉</button>
        </div>
        {paces && showsReach(scene) && (
          <div role="group" aria-label="快球或慢球" className="flex gap-2" style={{ marginBottom: 12 }}>
            {Object.entries(REACH).map(([k, x]) => <button key={k} aria-pressed={pace === k} onClick={() => setPace(k)} style={{ ...choose(pace === k), flex: 1, minHeight: 44, fontSize: 16 }}>{x.name}</button>)}
          </div>
        )}
        <div onPointerMove={move} onPointerUp={() => setHeld(null)} onPointerLeave={() => setHeld(null)}>
          {draw(r, scene, { pace, size: 6.2, role: true, svgRef: box, holding: !!held, onDown: lookOnly ? undefined : (ev, pos) => { ev.preventDefault(); setHeld(pos); } })}
        </div>
        {wrong.length > 0 && <div style={{ fontSize: 15, color: C.red, marginTop: 8, lineHeight: 1.6 }}>站位錯誤：{wrong.join("；")}</div>}
        {!lookOnly && <div style={{ ...note, marginTop: 8 }}>站得不對，就按住名字拖過去，只會改這一張。</div>}
        {!lookOnly && moved(r, scene) && (
          <label style={{ display: "block", fontSize: 16, marginTop: 10 }}>為什麼這樣移？（可以不寫）
            <input value={whyOf(r, scene)} maxLength={60} onChange={(ev) => onWhy(r, scene, ev.target.value)} style={{ ...field, fontSize: 16, marginTop: 6 }} />
          </label>
        )}
        {!lookOnly && changed(r, scene) && <button onClick={() => onUndo(r, scene)} style={{ ...plainBtn, marginTop: 8 }}>還原這張</button>}
      </div>
    </div>
  );
}

export function SheetPage({ mode, form, base = form, changed, moved = changed, signOf = () => "", whyOf = () => "", onWhy = () => {}, news = "", onNews, reachOf, paces = false, show, onShow, recvMode, onRecv, lookOnly, onMove, onUndo, onExport, busy }) {
  const [tab, setTab] = useState("recv");
  const [side, setSide] = useState("d3");
  const [zoom, setZoom] = useState(null);
  const scene = tab === "def" ? side : tab;
  const more = paces ? `，放大可以看${tab === "recv" ? "快球" : "慢球"}，在「球員」的「防守範圍」設定。虛線的圈是還不確定的人。` : "。";
  const draw = (r, k, { pace = paceOf(k), ...more } = {}) => {
    const fm = form(r, k);
    if (!fm.ok) return <div style={{ aspectRatio: "1", border: `1px dashed ${C.edge}`, display: "flex", alignItems: "center", justifyContent: "center", textAlign: "center", fontSize: 14, color: C.muted, padding: 8 }}>{fm.reason}</div>;
    const old = base(r, k);
    return <NameCourt spots={fm.spots} base={old.ok ? old.spots : fm.spots} byRole={show === "role"} ball={DEF_MAP[k]} reachOf={showsReach(k) ? (s) => reachOf(s, pace) : null} red={k === "recv" && checkLegal(fm.spots).length > 0} {...more} />;
  };
  return (
    <div style={{ ...card, fontFamily: FONT }}>
      <div className="print-title" style={{ fontSize: 16, fontWeight: 800, marginBottom: 6 }}>排球輪轉表</div>
      {news && <button onClick={onNews} className="no-print" style={{ ...link, display: "block", minHeight: 44, color: C.muted }}>{news} ›</button>}
      <div role="group" aria-label="看哪一種站位" className="flex" style={{ gap: 24, marginBottom: 12 }}>
        {TABS.map(([k, l]) => (
          <button key={k} aria-pressed={tab === k} onClick={() => setTab(k)} style={{ border: "none", borderBottom: `3px solid ${tab === k ? ACCENT : "transparent"}`, background: "none", fontFamily: "inherit", cursor: "pointer", padding: "4px 0", minHeight: 44, fontSize: 20, color: tab === k ? C.ink : C.muted, fontWeight: tab === k ? 700 : 400 }}>{l}</button>
        ))}
      </div>
      {tab === "def" && (
        <div role="group" aria-label="對方從哪裡打" className="flex gap-2" style={{ marginBottom: 12 }}>
          {SIDES.map(([k, l]) => <button key={k} aria-pressed={side === k} onClick={() => setSide(k)} style={{ ...choose(side === k), flex: 1, minHeight: 44, fontSize: 16 }}>{l}</button>)}
        </div>
      )}
      <div className="sheet-grid" style={{ display: "grid", gap: "14px 12px" }}>
        {ROUNDS.map((r) => (
          <button key={r} className="sheet-row" aria-label={`放大第 ${r + 1} 輪`} disabled={!form(r, scene).ok} onClick={() => setZoom(r)} style={{ border: "none", background: "none", padding: 0, fontFamily: "inherit", color: C.ink, textAlign: "left", cursor: "pointer", minWidth: 0, alignSelf: "start" }}>
            <span className="flex items-baseline justify-between" style={{ fontSize: 15, fontWeight: 700, marginBottom: 4 }}><span style={{ whiteSpace: "nowrap" }}>第 {r + 1} 輪</span>{moved(r, scene) && <span style={{ color: C.muted, fontSize: 13, fontWeight: 400 }}>{signOf(r, scene) || "改過"}</span>}</span>
            {draw(r, scene)}
          </button>
        ))}
      </div>
      <div style={{ ...note, marginTop: 12 }}>{ROUNDS.some((r) => moved(r, scene)) && "黃底是移動過的人，箭頭從原本的位置出發。"}藍字是自由球員。點一張可以放大{lookOnly ? "" : "，也可以改站位"}。{tab === "recv" && `淺藍色是接球的人慢球的防守範圍${more}這一輪的舉球和站在三米線前面的人不畫。`}{tab === "def" && `藍色箭頭是對方打過來的地方，淺藍色是快球的防守範圍${more}這是我們發球之後的防守，發球的人留在場上，自由球員不會替這個人。`}</div>
      <div className="no-print" style={{ borderTop: `1px solid ${C.edge}`, marginTop: 14, paddingTop: 12 }}>
        {!lookOnly && tab === "recv" && (
          <label className="flex items-center" style={{ gap: 10, fontSize: 16, marginBottom: 10 }}>幾個人接發球
            <select aria-label="幾個人接發球" value={recvMode} onChange={(ev) => onRecv(ev.target.value)} style={{ fontFamily: FONT, fontSize: 16, minHeight: 44, padding: "0 8px", borderRadius: 10, border: `1px solid ${C.edge}`, background: C.panel, color: C.ink }}>
              {Object.keys(recvChoices(mode)).map((k) => <option key={k} value={k}>{recvLabel(mode, k)}</option>)}
            </select>
          </label>
        )}
        <div className="flex items-center gap-2">
          <span style={{ fontSize: 16 }}>顯示：</span>
          {SHOW.map(([k, l]) => <button key={k} aria-pressed={show === k} onClick={() => onShow(k)} style={{ ...pick(show === k), minHeight: 44, fontSize: 15 }}>{l}</button>)}
        </div>
        <button onClick={() => onExport(scene, tab === "def" ? `防守：對方${sideText(scene)}` : tab === "serve" ? "發球" : `接發（${recvLabel(mode, recvMode)}）`)} disabled={busy} style={{ ...plainBtn, marginTop: 12, opacity: busy ? 0.5 : 1 }}>{busy ? "產生中…" : "輸出圖片"}</button>
      </div>
      {zoom !== null && <Zoom r={zoom} scene={scene} paces={paces} draw={draw} form={form} changed={changed} moved={moved} whyOf={whyOf} onWhy={onWhy} lookOnly={lookOnly} onMove={onMove} onUndo={onUndo} onClose={() => setZoom(null)} />}
    </div>
  );
}
