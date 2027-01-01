import { ACCENT, btn } from "../theme.js";

export function BackHead({ text, onBack }) {
  return (
    <div className="flex items-center gap-2 no-print" style={{ marginBottom: 12 }}>
      <button onClick={onBack} aria-label="回到上一頁" style={{ ...btn, border: "none", background: "none", padding: 0, minWidth: 44, minHeight: 44, fontSize: 30, lineHeight: 1, color: ACCENT, textAlign: "left" }}>‹</button>
      <h1 style={{ fontSize: 19, fontWeight: 800, margin: 0 }}>{text}</h1>
    </div>
  );
}
