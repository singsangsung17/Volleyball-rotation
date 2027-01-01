import { ACCENT } from "../theme.js";

const ORDER = [3, 2, 1, 4, 5, 0];

export function MiniCourt({ lineup, nameOf, me }) {
  return (
    <div role="img" aria-label={`站位：${ORDER.map((i) => nameOf(lineup.court[i]) || "還沒排").join("、")}`} style={{ marginTop: 12 }}>
      <div style={{ textAlign: "center", fontSize: 13, color: "#5F6B7A", borderBottom: "4px solid #333" }}>網子</div>
      <div style={{ display: "grid", gridTemplateColumns: "repeat(3, 1fr)", background: "#E3BD98" }}>
        {ORDER.map((i) => {
          const id = lineup.court[i];
          const mine = !!id && id === me;
          return (
            <div key={i} style={{ textAlign: "center", padding: "9px 2px", border: "1px solid #fff", background: mine ? ACCENT : "none", color: mine ? "#fff" : "#1B2430" }}>
              <b style={{ display: "block", fontSize: 17 }}>{nameOf(id) || "還沒排"}</b>
              <span style={{ fontSize: 13 }}>{((lineup.who || {})[id] || {}).role || "　"}</span>
            </div>
          );
        })}
      </div>
    </div>
  );
}
