import { C } from "../../foundation/constants.js";
import { btn } from "../theme.js";

export const Row = ({ name, text, right, stamp, onClick }) => (
  <button onClick={onClick} style={{ ...btn, display: "block", width: "100%", minHeight: 66, border: "none", borderBottom: `1px solid ${C.edge}`, borderRadius: 0, background: "none", padding: "10px 0", textAlign: "left" }}>
    <span className="flex items-baseline" style={{ gap: 10, fontSize: 19 }}><b style={{ flex: 1 }}>{name}</b><span style={{ whiteSpace: "nowrap" }}><b>{right}</b>{" "}<span aria-hidden style={{ color: C.muted }}>›</span></span></span>
    <span className="flex items-baseline" style={{ gap: 10, marginTop: 3 }}><span style={{ flex: 1, minWidth: 0, fontSize: 16 }}>{text}</span>{stamp && <span style={{ color: C.muted, fontSize: 12, whiteSpace: "nowrap" }}>{stamp}</span>}</span>
  </button>
);
