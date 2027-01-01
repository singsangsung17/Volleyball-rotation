import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { btn } from "../theme.js";

export function Fold({ name, text, start = false, open: held, onOpen, children }) {
  const [own, setOwn] = useState(start);
  const open = held === undefined ? own : held;
  return (
    <div style={{ borderBottom: `1px solid ${C.edge}` }}>
      <button aria-expanded={open} onClick={onOpen || (() => setOwn(!own))} className="flex items-center" style={{ ...btn, width: "100%", minHeight: 52, border: "none", background: "none", borderRadius: 0, padding: 0, gap: 8, textAlign: "left" }}>
        <b style={{ flex: 1, fontSize: 17 }}>{name}</b><span style={{ fontSize: 15, color: C.muted }}>{text}</span>
        <span aria-hidden style={{ color: C.muted, fontSize: 18, display: "inline-block", transform: open ? "rotate(90deg)" : "none" }}>›</span>
      </button>
      {open && <div style={{ padding: "4px 0 16px" }}>{children}</div>}
    </div>
  );
}
