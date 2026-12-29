import { C } from "../../foundation/constants.js";

const LOOK = {
  3: { text: "強", background: C.ink, color: "#fff", borderColor: C.ink },
  2: { text: "普通", background: "transparent", color: C.ink, borderColor: "transparent" },
  1: { text: "弱", background: C.red, color: "#fff", borderColor: C.red },
  0: { text: "？", background: "#FBF0CF", color: C.ink, borderColor: "#C9A23A" },
};

export function Level({ v }) {
  const { text, ...look } = LOOK[v];
  return (
    <span aria-label={v ? text : "不確定"} style={{
      ...look, display: "inline-block", minWidth: 34, boxSizing: "border-box", padding: "5px 4px", borderRadius: 8,
      borderWidth: 1, borderStyle: "solid", fontSize: 13, fontWeight: 800, textAlign: "center", whiteSpace: "nowrap",
    }}>{text}</span>
  );
}
