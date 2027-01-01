import { useRef, useState } from "react";
import { C } from "../../foundation/constants.js";
import { IMPORT_FIELDS, readTable, guessColumns, readAnswers, planImport, answerText } from "../../domain/team/importPlayers.js";
import { btn, primary, field, hint, title } from "../theme.js";
import { Field } from "../components/Field.jsx";

const alertStyle = { color: C.red, fontSize: 14, fontWeight: 700 };
const readFile = async (file) => {
  const bytes = await file.arrayBuffer();
  try { return new TextDecoder("utf-8", { fatal: true }).decode(bytes); } catch { return new TextDecoder("big5").decode(bytes); }
};

export function ImportPlayers({ roster, onImport, onCancel }) {
  const [text, setText] = useState("");
  const [err, setErr] = useState(null);
  const [table, setTable] = useState(null);
  const [col, setCol] = useState({});
  const [list, setList] = useState([]);
  const [overwrite, setOverwrite] = useState(false);
  const [showCols, setShowCols] = useState(false);
  const fileRef = useRef(null);

  const read = (raw) => {
    const rows = readTable(raw);
    if (rows.length < 2 || rows[0].length < 2) { setErr("讀不到表格。請連同最上面那一列題目一起複製，至少要有一個人的答案。"); return; }
    const c = guessColumns(rows[0]);
    setErr(null);
    setTable(rows);
    setCol(c);
    setShowCols(c.name === null);
    setList(readAnswers(rows.slice(1), c, roster));
  };
  const pickFile = async (ev) => {
    const file = ev.target.files && ev.target.files[0];
    ev.target.value = "";
    if (!file) return;
    if (/\.(xlsx?|ods|numbers)$/i.test(file.name)) { setErr("這是 Excel 檔，不能直接讀。請打開它，全選、複製，貼到上面的框裡。"); return; }
    try { read(await readFile(file)); } catch { setErr("這個檔案打不開，請改用複製貼上。"); }
  };
  const setColumn = (key, v) => {
    const at = v === "" ? null : Number(v);
    const c = { ...Object.fromEntries(Object.entries(col).map(([k, i]) => [k, i === at ? null : i])), [key]: at };
    setCol(c);
    setList(readAnswers(table.slice(1), c, roster));
  };

  if (!table) {
    return (
      <form onSubmit={(ev) => { ev.preventDefault(); read(text); }}>
        <div style={{ ...title, fontSize: 16 }}>從表單匯入</div>
        <ol style={{ ...hint, margin: "8px 0 10px", paddingLeft: 20, listStyle: "decimal" }}>
          <li>打開 Google 表單，按「回覆」，再按「在試算表中查看」。</li>
          <li>在試算表按 Ctrl＋A 全選，再按 Ctrl＋C 複製（Mac 是 ⌘）。</li>
          <li>貼到下面的框，按「讀表單」。匯入前可以先檢查。</li>
        </ol>
        <textarea value={text} onChange={(ev) => { setText(ev.target.value); setErr(null); }} aria-label="貼上表單的答案" rows={5}
          placeholder="貼在這裡，要包含最上面那一列題目" style={{ ...field, resize: "vertical" }} />
        {err && <div role="alert" style={{ ...alertStyle, marginTop: 6 }}>{err}</div>}
        <div className="flex items-center gap-2 flex-wrap" style={{ marginTop: 10 }}>
          <button type="submit" disabled={!text.trim()} style={{ ...primary, opacity: text.trim() ? 1 : 0.4 }}>讀表單</button>
          <button type="button" onClick={() => fileRef.current && fileRef.current.click()} style={btn}>改用 CSV 檔</button>
          <button type="button" onClick={onCancel} style={btn}>取消</button>
          <input ref={fileRef} type="file" accept=".csv,.tsv,.txt,.xlsx,.xls,text/csv" aria-label="選 CSV 檔" onChange={pickFile} style={{ display: "none" }} />
        </div>
      </form>
    );
  }

  const head = table[0];
  const plan = planImport(list, roster, overwrite);
  const wrong = plan.errors.filter(Boolean).length;
  const count = plan.added + plan.updated;
  const found = IMPORT_FIELDS.filter(([k]) => col[k] !== null);
  const unused = head.filter((h, i) => h && !Object.values(col).includes(i));
  const clash = list.some((r) => r.to !== "new" && r.to !== "skip");
  return (
    <div>
      <div style={{ ...title, fontSize: 16 }}>認出來的結果，請檢查</div>
      <div style={{ ...hint, marginTop: 6 }}>
        認到：{found.map(([, l]) => l.split("（")[0]).join("、") || "沒有"}。
        {unused.length > 0 && `沒有用到、不會存的題目：${unused.join("、")}。`}
      </div>
      <button onClick={() => setShowCols(!showCols)} aria-expanded={showCols} style={{ ...btn, marginTop: 8 }}>題目對錯了，自己選</button>
      {showCols && (
        <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(150px, 1fr))", marginTop: 10 }}>
          {IMPORT_FIELDS.map(([k, l]) => (
            <Field key={k} label={l} need={k === "name"}>
              <select value={col[k] ?? ""} onChange={(ev) => setColumn(k, ev.target.value)} style={field}>
                <option value="">表單沒有這題</option>
                {head.map((h, i) => <option key={i} value={i}>{h || `第 ${i + 1} 欄`}</option>)}
              </select>
            </Field>
          ))}
        </div>
      )}
      {col.name === null && <div role="alert" style={{ ...alertStyle, marginTop: 8 }}>找不到名字是哪一題，請在上面選。</div>}
      {clash && (
        <label className="flex items-center gap-2" style={{ fontSize: 14, marginTop: 10 }}>
          <input type="checkbox" checked={overwrite} onChange={(ev) => setOverwrite(ev.target.checked)} />
          <span>已經填過的資料，也改成表單上的（不勾就只補空白的）</span>
        </label>
      )}
      {list.map((r, i) => (
        <div key={i} role="group" aria-label={`${r.name}的答案`} style={{ borderTop: `1px solid ${C.edge}`, marginTop: 10, paddingTop: 10, opacity: r.to === "skip" ? 0.55 : 1 }}>
          <div className="flex items-center gap-2">
            <b style={{ flex: 1, minWidth: 0, fontSize: 15, overflowWrap: "anywhere" }}>{r.name}</b>
            <select aria-label={`${r.name}要怎麼匯入`} value={r.to} onChange={(ev) => { const to = ev.target.value; setList((L) => L.map((x, j) => (j === i ? { ...x, to } : x))); }}
              style={{ ...field, width: "auto", maxWidth: "60%", padding: "7px 8px", fontSize: 14 }}>
              <option value="new">新增一個人</option>
              {roster.map((e) => <option key={e.id} value={e.id}>就是名單上的「{e.name || "？"}」</option>)}
              <option value="skip">不匯入</option>
            </select>
          </div>
          <div style={{ ...hint, marginTop: 2 }}>{answerText(r.fields) || "只有名字"}</div>
          {r.later && r.to === "skip" && <div style={hint}>這個人填了不只一次，用最後一次的。</div>}
          {r.to !== "skip" && r.skipped.length > 0 && <div style={{ fontSize: 14, color: C.warn }}>看不懂，先留空白：{r.skipped.join("、")}</div>}
          {plan.notes[i].map((n) => <div key={n} style={{ fontSize: 14, color: C.warn }}>{n}</div>)}
          {plan.errors[i] && <div role="alert" style={alertStyle}>{plan.errors[i]}</div>}
        </div>
      ))}
      <div className="flex items-center gap-2 flex-wrap" style={{ marginTop: 14 }}>
        <button disabled={!count || wrong > 0} onClick={() => onImport({ added: plan.added, updated: plan.updated, apply: (R) => planImport(list, R, overwrite).roster })} style={{ ...primary, opacity: count && !wrong ? 1 : 0.4 }}>
          {count ? [plan.added && `新增 ${plan.added} 人`, plan.updated && `補 ${plan.updated} 人的資料`].filter(Boolean).join("、") : "沒有要改的資料"}
        </button>
        <button onClick={() => setTable(null)} style={btn}>重新貼</button>
        <button onClick={onCancel} style={btn}>取消</button>
        {wrong > 0 && <span style={alertStyle}>還有 {wrong} 個人要改，不要的可以選「不匯入」。</span>}
      </div>
    </div>
  );
}
