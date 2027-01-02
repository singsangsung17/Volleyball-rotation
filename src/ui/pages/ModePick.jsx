import { useId } from "react";
import { C, MODE_LABEL, MODE_ORDER } from "../../foundation/constants.js";
import { ACCENT, btn, flat, note } from "../theme.js";

const SHORT = {
  輪舉: "輪到 3 號位的人舉球，六個人都會舉到",
  "砲背(雙)": "兩位舉球，在前排的那位舉",
  "中砲(雙)": "兩位舉球，發球順序舉球、攔中、大砲",
  "砲中(雙)": "兩位舉球，發球順序舉球、大砲、攔中",
  單舉: "整隊一位舉球，六輪都是同一個人",
  "砲中背(雙)": "兩位舉球，在後排的那位舉",
};

export function ModePick({ onPick, title = "你們平常打哪一種？", hint = "選了就到排人，之後隨時可以換。", now = null }) {
  const id = useId();
  return (
    <div style={flat}>
      <h2 style={{ fontSize: 22, fontWeight: 800, margin: 0 }}>{title}</h2>
      <div style={note}>{hint}</div>
      {MODE_ORDER.map((k) => (
        <button key={k} onClick={() => onPick(k)} aria-labelledby={`${id}${k}`} aria-describedby={`${id}${k}說明`} className="flex items-center"
          style={{ ...btn, width: "100%", minHeight: 62, border: "none", borderBottom: `1px solid ${C.edge}`, borderRadius: 0, background: "none", padding: "10px 0", textAlign: "left" }}>
          <span style={{ flex: 1 }}>
            <b id={`${id}${k}`} style={{ display: "block", fontSize: 18 }}>{MODE_LABEL[k] || k}</b>
            <span id={`${id}${k}說明`} style={note}>{SHORT[k]}{now === k && <span style={{ display: "block", color: ACCENT }}>我們隊現在打這個</span>}</span>
          </span>
          <span aria-hidden style={{ color: C.muted, fontSize: 18 }}>›</span>
        </button>
      ))}
    </div>
  );
}
