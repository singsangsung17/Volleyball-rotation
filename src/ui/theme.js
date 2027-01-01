import { C, FONT } from "../foundation/constants.js";

export const btn = {
  fontFamily: FONT, fontSize: 14, padding: "8px 12px", borderRadius: 10,
  border: `1px solid ${C.edge}`, background: C.panel, color: C.ink, cursor: "pointer",
};
export const ACCENT = "#1F5F9E";
export const SOFT = "#E4EEF8";
export const SOFT_EDGE = "#8FB3D6";
export const MARK = "#FFE9A8";
export const primary = { ...btn, background: ACCENT, border: `1px solid ${ACCENT}`, color: "#fff", fontWeight: 700 };
export const tint = { ...btn, color: ACCENT, fontWeight: 700 };
export const lit = (on) => (on
  ? { background: SOFT, color: ACCENT, border: `1px solid ${SOFT_EDGE}`, fontWeight: 700 }
  : { background: C.panel, color: C.ink, border: `1px solid ${C.edge}` });
export const card = { background: C.panel, border: `1px solid ${C.edge}`, borderRadius: 14, padding: 16 };
export const field = {
  width: "100%", boxSizing: "border-box", fontFamily: FONT, fontSize: 15, padding: "9px 11px",
  borderRadius: 10, border: `1px solid ${C.edge}`, background: "#fff", color: C.ink,
};
export const title = { fontSize: 18, fontWeight: 800 };
export const hint = { fontSize: 14, color: C.muted, lineHeight: 1.6 };
export const pick = (on) => ({ ...btn, ...lit(on) });

export const flat = { background: C.panel, border: `1px solid ${C.edge}`, borderRadius: 14, padding: 16 };
export const act = { ...btn, width: "100%", minHeight: 48, fontSize: 16, fontWeight: 700, background: ACCENT, borderColor: ACCENT, color: "#fff" };
export const plainBtn = { ...btn, width: "100%", minHeight: 44, fontSize: 15 };
export const link = { ...btn, border: "none", background: "none", padding: "10px 0", fontSize: 15, color: ACCENT, textAlign: "left" };
export const choose = pick;
export const note = { fontSize: 14.5, color: C.muted, lineHeight: 1.6 };
export const sub = { fontSize: 17, fontWeight: 700, margin: "18px 0 6px" };
export const GRAB = { touchAction: "none", userSelect: "none", WebkitUserSelect: "none", WebkitTouchCallout: "none" };
export const held = { opacity: 0.35 };
export const target = { background: SOFT, boxShadow: `inset 0 0 0 2px ${ACCENT}` };
