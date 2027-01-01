import { C } from "../../foundation/constants.js";
import { btn, title } from "../theme.js";

export function Guide({ list, onGo }) {
  return (
    <div style={{ marginTop: 14 }}>
      <div style={title}>怎麼用</div>
      {list.map((x) => (
        <section key={x.title} style={{ borderTop: `1px solid ${C.edge}`, marginTop: 12, paddingTop: 12 }}>
          <div className="flex items-center gap-2"><b style={{ flex: 1, fontSize: 16 }}>{x.title}</b><button onClick={() => onGo(x.go)} style={btn}>{x.button}</button></div>
          <ol style={{ margin: "6px 0 0", paddingLeft: 20, listStyle: "decimal", fontSize: 14, lineHeight: 1.8 }}>{x.lines.map((l) => <li key={l}>{l}</li>)}</ol>
        </section>
      ))}
    </div>
  );
}
