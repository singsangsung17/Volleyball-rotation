import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { listIdOf, readList, listProblems, addList } from "../../domain/match/playlist.js";
import { readPlaylist } from "../youtube.js";
import { btn, primary, field, hint, title } from "../theme.js";
import { Field } from "../components/Field.jsx";

const small = { ...field, padding: "7px 8px", fontSize: 14 };
const alertStyle = { color: C.red, fontSize: 13, fontWeight: 700 };

export function ImportList({ team, games, onImport, onCancel }) {
  const [link, setLink] = useState("");
  const [busy, setBusy] = useState(null);
  const [err, setErr] = useState(null);
  const [name, setName] = useState("");
  const [rows, setRows] = useState(null);
  const patch = (i, f) => setRows((R) => R.map((r, j) => (j === i ? { ...r, ...f } : r)));

  const read = async (ev) => {
    ev.preventDefault();
    const list = listIdOf(link);
    if (!list) { setErr("這不是播放清單的連結。在 YouTube 打開播放清單，按「分享」複製連結。"); return; }
    setErr(null);
    setBusy("正在讀播放清單…");
    try {
      const got = await readPlaylist(list, (n, all) => setBusy(`正在讀影片名稱 ${n}／${all}`));
      setName(got.name);
      setRows(readList(got.videos, { cup: got.name, team: team.name, games: games.filter((g) => g.teamId === team.id) }));
    } catch {
      setErr("讀不到這個播放清單。請確認它是「公開」或「不公開」，不能是「私人」，也確認有網路。");
    }
    setBusy(null);
  };

  if (!rows) {
    return (
      <form onSubmit={read} noValidate style={{ marginTop: 14 }}>
        <Field label="播放清單連結"><input value={link} onChange={(ev) => { setLink(ev.target.value); setErr(null); }} inputMode="url" placeholder="貼上 YouTube 播放清單的連結" style={field} /></Field>
        <div style={{ ...hint, marginTop: 6 }}>會從影片名稱認出日期、對手、第幾局，匯入前可以先檢查。</div>
        {err && <div role="alert" style={{ ...alertStyle, marginTop: 6 }}>{err}</div>}
        <div className="flex items-center gap-2" style={{ marginTop: 10 }}>
          <button type="submit" disabled={!!busy} style={{ ...primary, opacity: busy ? 0.5 : 1 }}>讀清單</button>
          <button type="button" onClick={onCancel} style={btn}>取消</button>
          {busy && <span role="status" style={{ fontSize: 13, fontWeight: 700 }}>{busy}</span>}
        </div>
      </form>
    );
  }

  const problems = listProblems(rows);
  const wrong = problems.filter(Boolean).length;
  const on = rows.filter((r) => r.on).length;
  const plan = !wrong && on && name.trim() ? addList(games, team.id, name, rows) : null;
  const noDate = rows.some((r) => r.on && !r.date);
  return (
    <div style={{ marginTop: 14 }}>
      <div style={{ ...title, fontSize: 16 }}>認出來的結果，請檢查</div>
      <div style={{ display: "grid", gap: 10, gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", marginTop: 10 }}>
        <Field label="比賽名稱" need><input value={name} onChange={(ev) => setName(ev.target.value)} style={field} /></Field>
        {noDate && (
          <Field label="沒有日期的，都填這一天">
            <input type="date" value="" onChange={(ev) => { const date = ev.target.value; if (date) setRows((R) => R.map((r) => (r.date ? r : { ...r, date }))); }} style={field} />
          </Field>
        )}
      </div>
      {rows.map((r, i) => (
        <div key={r.clip} role="group" aria-label={`第 ${i + 1} 支影片`} style={{ borderTop: `1px solid ${C.edge}`, marginTop: 10, paddingTop: 10, opacity: r.on ? 1 : 0.5 }}>
          <label className="flex items-center gap-2" style={{ fontSize: 13.5, fontWeight: 700 }}>
            <input type="checkbox" checked={r.on} onChange={(ev) => patch(i, { on: ev.target.checked })} />
            <span style={{ flex: 1, minWidth: 0, overflowWrap: "anywhere" }}>{r.title || "看不到這支影片的名稱（可能是私人影片）"}</span>
            {r.old && <span style={hint}>匯入過了</span>}
          </label>
          {r.on && (
            <div style={{ display: "grid", gap: 6, gridTemplateColumns: "1.3fr 1.2fr 1fr", marginTop: 6 }}>
              <input type="date" aria-label="日期" value={r.date} onChange={(ev) => patch(i, { date: ev.target.value })} style={{ ...small, minWidth: 0, borderColor: r.date ? C.edge : C.red }} />
              <input aria-label="對手" placeholder="對手" value={r.opponent} onChange={(ev) => patch(i, { opponent: ev.target.value })} style={{ ...small, minWidth: 0 }} />
              <select aria-label="第幾局" value={r.setNo || ""} onChange={(ev) => patch(i, { setNo: Number(ev.target.value) || null })} style={{ ...small, minWidth: 0 }}>
                <option value="">整場</option>
                {[1, 2, 3, 4, 5].map((n) => <option key={n} value={n}>第 {n} 局</option>)}
              </select>
            </div>
          )}
          {problems[i] && <div style={{ ...alertStyle, marginTop: 4 }}>{problems[i]}</div>}
        </div>
      ))}
      <div className="flex items-center gap-2 flex-wrap" style={{ marginTop: 14 }}>
        <button disabled={!plan} onClick={() => onImport(plan)} style={{ ...primary, opacity: plan ? 1 : 0.4 }}>
          {plan ? `匯入 ${plan.made + plan.filled} 場、${on} 支影片` : "匯入"}
        </button>
        <button onClick={onCancel} style={btn}>取消</button>
        {wrong > 0 && <span style={alertStyle}>還有 {wrong} 支要改，不要的可以取消勾選。</span>}
        {!name.trim() && <span style={alertStyle}>請填比賽名稱</span>}
      </div>
    </div>
  );
}
