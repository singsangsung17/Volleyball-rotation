import { C, FONT } from "../../foundation/constants.js";
import { ACCENT } from "../theme.js";

export function TabBar({ tabs, now, onGo }) {
  return (
    <nav aria-label="主要頁面" className="no-print" style={{ position: "fixed", left: 0, right: 0, bottom: 0, zIndex: 40, background: C.panel, borderTop: `1px solid ${C.edge}`, paddingBottom: "env(safe-area-inset-bottom)" }}>
      <div className="flex" style={{ maxWidth: 1080, margin: "0 auto" }}>
        {tabs.map(([k, l]) => (
          <button key={k} onClick={() => onGo(k)} aria-current={now === k ? "page" : undefined}
            style={{ flex: 1, minHeight: 56, border: "none", background: "none", fontFamily: FONT, fontSize: 15, cursor: "pointer", color: now === k ? ACCENT : C.muted, fontWeight: now === k ? 800 : 400 }}>
            <span aria-hidden style={{ display: "block", width: 28, height: 4, borderRadius: 2, margin: "0 auto 6px", background: now === k ? ACCENT : "none" }} />
            {l}
          </button>
        ))}
      </div>
    </nav>
  );
}

export function SubTabs({ tabs, now, onGo, label }) {
  return (
    <div role="group" aria-label={label} className="flex gap-1 no-print" style={{ marginBottom: 8 }}>
      {tabs.map(([k, l]) => (
        <button key={k} onClick={() => onGo(k)} aria-pressed={now === k}
          style={{ flex: 1, minHeight: 44, padding: "0 4px", borderRadius: 10, border: `1px solid ${now === k ? C.ink : C.edge}`, fontFamily: FONT, fontSize: 14.5, fontWeight: 700, cursor: "pointer", background: now === k ? C.ink : C.panel, color: now === k ? C.paper : C.ink }}>
          {l}
        </button>
      ))}
    </div>
  );
}
