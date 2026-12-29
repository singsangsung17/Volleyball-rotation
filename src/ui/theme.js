import { C, FONT } from "../foundation/constants.js";

export const btn = {
  fontFamily: FONT, fontSize: 13, padding: "8px 12px", borderRadius: 10,
  border: `1px solid ${C.edge}`, background: C.panel, color: C.ink, cursor: "pointer",
};
export const primary = { ...btn, background: C.ink, borderColor: C.ink, color: C.paper, fontWeight: 700 };
export const card = { background: C.panel, border: `1px solid ${C.edge}`, borderRadius: 14, padding: 16 };
export const field = {
  width: "100%", boxSizing: "border-box", fontFamily: FONT, fontSize: 15, padding: "9px 11px",
  borderRadius: 10, border: `1px solid ${C.edge}`, background: "#fff", color: C.ink,
};
export const title = { fontSize: 18, fontWeight: 800 };
export const hint = { fontSize: 12.5, color: C.muted, lineHeight: 1.7 };
export const pick = (on) => (on ? primary : btn);
