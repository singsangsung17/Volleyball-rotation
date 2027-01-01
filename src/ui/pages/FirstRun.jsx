import { useState } from "react";
import { EMPTY_PRACTICE } from "../../domain/practice/practice.js";
import { ROSTER_LIMIT, newPlayer, splitNames } from "../../domain/team/team.js";
import { BackHead } from "../components/BackHead.jsx";
import { act, btn, field, flat, link, note } from "../theme.js";
import { ImportPlayers } from "./ImportPlayers.jsx";
import { WeekPick } from "./PracticeParts.jsx";

const big = { fontSize: 24, fontWeight: 800, margin: "2px 0 0" };

export function FirstRun({ onDone, onBack, backup }) {
  const [step, setStep] = useState(1);
  const [name, setName] = useState("");
  const [text, setText] = useState("");
  const [filled, setFilled] = useState([]);
  const [plan, setPlan] = useState(EMPTY_PRACTICE.plan);
  const [side, setSide] = useState(null);
  const cut = splitNames(text, filled);
  const names = [...filled.map((e) => e.name), ...cut.add];
  const go = (n) => { setStep(n); setSide(null); window.scrollTo(0, 0); };
  const finish = (daily) => onDone({ name: name.trim(), roster: [...filled, ...cut.add.map((n) => newPlayer({ name: n }))], plan, daily });
  const next = (ok, label, run) => <button disabled={!ok} onClick={run} style={{ ...act, marginTop: 20, opacity: ok ? 1 : 0.4 }}>{label}</button>;
  const count = <div style={note}>第 {step} 件，共 3 件</div>;

  if (side === "form") return <div style={flat}><ImportPlayers roster={filled} onCancel={() => setSide(null)} onImport={(p) => { setFilled(p.apply(filled)); setSide(null); }} /></div>;
  return (
    <div style={{ maxWidth: 560, margin: "0 auto" }}>
      {(step > 1 || onBack) && <BackHead text={step > 1 ? name.trim() : "新增一隊"} onBack={step > 1 ? () => go(step - 1) : onBack} />}
      <div style={flat}>
        {count}
        {step === 1 && (<>
          <h1 style={big}>你們隊叫什麼？</h1>
          <form onSubmit={(ev) => { ev.preventDefault(); if (name.trim()) go(2); }}>
            <input value={name} onChange={(ev) => setName(ev.target.value)} aria-label="隊名" style={{ ...field, fontSize: 18, minHeight: 50, marginTop: 14 }} />
            {next(!!name.trim(), "下一步")}
          </form>
          {!onBack && <button aria-expanded={side === "backup"} onClick={() => setSide(side ? null : "backup")} style={link}>我有備份檔，要匯入</button>}
          {side === "backup" && backup}
        </>)}
        {step === 2 && (<>
          <h1 style={big}>隊上有誰？</h1>
          <textarea value={text} rows={3} onChange={(ev) => setText(ev.target.value)} aria-label="全隊的名字" placeholder="小安 小琪 小雨" style={{ ...field, fontSize: 18, lineHeight: 1.6, marginTop: 14 }} />
          <div style={note}>用空白、逗號或換行分開。背號和身高之後再補。</div>
          {names.length > 0 && <b style={{ display: "block", fontSize: 17, marginTop: 14 }}>{names.length} 個人</b>}
          <div className="flex flex-wrap" style={{ gap: 8, marginTop: 8 }}>{names.map((n) => <span key={n} style={{ ...btn, fontSize: 16, cursor: "default" }}>{n}</span>)}</div>
          {cut.over.length > 0 && <div role="alert" style={{ ...note, marginTop: 8 }}>一隊最多 {ROSTER_LIMIT} 人，這些不會加進去：{cut.over.join("、")}</div>}
          {next(names.length > 0, "下一步", () => go(3))}
          <button onClick={() => setSide("form")} style={link}>從表單匯入</button>
        </>)}
        {step === 3 && (<>
          <h1 style={big}>每週哪幾天練習？</h1>
          <WeekPick plan={plan} onPlan={setPlan} />
          <div style={{ ...note, marginTop: 10 }}>之後臨時加練或停練，可以再改。</div>
          {next(plan.week.length > 0, "完成", () => finish(false))}
          <button onClick={() => finish(true)} style={link}>沒有固定，一天一天加</button>
        </>)}
      </div>
    </div>
  );
}
