import { C } from "../../foundation/constants.js";
import { btn, primary, card, title } from "../theme.js";

const jumpTo = (id) => document.getElementById(id)?.scrollIntoView({ behavior: "smooth", block: "center" });

export function StepStrip({ step, actions: given = [] }) {
  const actions = step.spot ? [[step.button, () => jumpTo(step.spot)]] : given;
  const over = step.at >= step.names.length;
  return (
    <div role="group" aria-label="現在要做什麼" className="no-print" style={{ ...card, padding: 12, marginBottom: 8, borderColor: C.ink }}>
      <div className="flex flex-wrap" style={{ gap: "2px 12px", fontSize: 13 }}>
        {step.names.map((n, i) => (
          <span key={n} aria-current={i === step.at ? "step" : undefined} style={{ color: i === step.at ? C.ink : i < step.at ? C.green : C.muted, fontWeight: i === step.at ? 800 : 400 }}>{i < step.at ? "✓" : `${i + 1}.`} {n}</span>
        ))}
      </div>
      <div style={{ fontSize: 15, fontWeight: 700, lineHeight: 1.6, marginTop: 6 }}>{over ? "" : `第 ${step.at + 1} 步：`}{step.text}</div>
      {actions.length > 0 && <div className="flex gap-2 flex-wrap" style={{ marginTop: 8 }}>{actions.map(([l, run]) => <button key={l} onClick={run} style={{ ...primary, flex: 1, minHeight: 46, fontSize: 15 }}>{l}</button>)}</div>}
    </div>
  );
}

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
