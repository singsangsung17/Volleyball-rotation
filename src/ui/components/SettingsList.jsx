import { C } from "../../foundation/constants.js";
import { btn, note } from "../theme.js";

export function SettingsList({ rows }) {
  return rows.map(([name, text, run]) => (
    <button key={name} onClick={run} className="flex items-center" style={{ ...btn, width: "100%", minHeight: 60, border: "none", borderTop: `1px solid ${C.edge}`, borderRadius: 0, background: "none", padding: "8px 0", textAlign: "left" }}>
      <span style={{ flex: 1 }}><b style={{ display: "block", fontSize: 16 }}>{name}</b><span style={note}>{text}</span></span>
      <span aria-hidden style={{ color: C.muted, fontSize: 18 }}>›</span>
    </button>
  ));
}
