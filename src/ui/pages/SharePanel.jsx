import { useEffect, useState } from "react";
import { C } from "../../foundation/constants.js";
import { share } from "../../data/share.js";
import { btn, primary, field, title, hint, pick } from "../theme.js";
import { Field } from "../components/Field.jsx";
import { ROLE_NAME, roleText, isTrial, linkOf } from "../invite.js";
import { AllLinks } from "./AllLinks.jsx";

const box = { marginTop: 16, paddingTop: 14, borderTop: `1px solid ${C.edge}` };
const red = { color: C.red, fontSize: 14, fontWeight: 700, marginTop: 8 };

function Begin({ teams }) {
  const [setup, setSetup] = useState({ ready: false, problem: null });
  const [mode, setMode] = useState(null);
  const [code, setCode] = useState("");
  const [peek, setPeek] = useState(false);
  const [name, setName] = useState("");
  const [pickId, setPickId] = useState(null);
  const [found, setFound] = useState(null);
  const [bad, setBad] = useState(null);
  const [busy, setBusy] = useState(false);
  useEffect(() => {
    let live = true;
    share.ready().then((s) => { if (live) setSetup(s); });
    return () => { live = false; };
  }, []);
  if (setup.problem) {
    return (
      <div style={box}>
        <div style={title}>大家一起更新</div>
        <div role="alert" style={red}>還不能用。{setup.problem}</div>
      </div>
    );
  }
  if (!setup.ready) return null;
  const list = mode === "back" ? found || [] : teams;
  const chosen = list.find((t) => t.id === pickId) || list[0];
  const open = (m) => { setMode(m); setBad(null); setFound(null); setPickId(null); };
  const run = async (ev) => {
    ev.preventDefault();
    setBusy(true);
    setBad(null);
    const key = code.trim();
    if (mode === "back" && !found) {
      const res = await share.teams(key);
      setBusy(false);
      if (!res.ok) setBad(res.error);
      else if (!res.data.teams.length) setBad("還沒有隊伍開始共用。");
      else setFound(res.data.teams);
      return;
    }
    const res = mode === "back"
      ? await share.recover({ code: key, name, teamId: chosen.id })
      : await share.start({ code: key, name, team: { id: chosen.id, name: chosen.name } });
    if (res.ok) return;
    setBusy(false);
    setBad(res.error);
  };
  const needMore = mode === "new" || found;
  return (
    <div style={box}>
      <div style={title}>大家一起更新</div>
      <div style={{ ...hint, marginTop: 4 }}>管理員開啟後，傳一條專屬連結給每個隊友。大家記的比賽會自動合在一起，寫上是誰記的。</div>
      {!mode ? (
        <div className="flex gap-2 flex-wrap" style={{ marginTop: 10 }}>
          <button onClick={() => open("new")} disabled={!teams.length} style={{ ...primary, opacity: teams.length ? 1 : 0.4 }}>我來管理，開始共用</button>
          <button onClick={() => open("back")} style={btn}>找回管理員身分</button>
        </div>
      ) : (
        <form onSubmit={run} noValidate style={{ marginTop: 12, display: "grid", gap: 10 }}>
          <Field label="開通碼" need>
            <input type={peek ? "text" : "password"} value={code} onChange={(ev) => { setCode(ev.target.value); setFound(null); }} autoComplete="off" placeholder="你在 Vercel 設定的那一串" style={field} />
          </Field>
          <label className="flex items-center gap-2" style={{ fontSize: 14 }}>
            <input type="checkbox" checked={peek} onChange={(ev) => setPeek(ev.target.checked)} />顯示開通碼
          </label>
          {needMore && (
            <>
              <Field label="你的名字" need><input value={name} maxLength={64} onChange={(ev) => setName(ev.target.value)} style={field} /></Field>
              <Field label="要共用哪一隊" need>
                <select value={chosen ? chosen.id : ""} onChange={(ev) => setPickId(ev.target.value)} style={field}>
                  {list.map((t) => <option key={t.id} value={t.id}>{t.name || "未命名"}</option>)}
                </select>
              </Field>
              {mode === "new" && (
                <div style={{ ...hint, background: C.paper, borderRadius: 10, padding: 10 }}>
                  這一隊的名單、陣容和比賽會存到網路上的資料庫，拿到連結的人看得到。身高這類數值、志願和一句話，只有本人、管理員和教練看得到。開始前先跟隊友說一聲。
                </div>
              )}
            </>
          )}
          {bad && <div role="alert" style={red}>{bad}</div>}
          <div className="flex gap-2">
            <button type="submit" disabled={busy || !code.trim() || (needMore && !name.trim())} style={{ ...primary, opacity: busy || !code.trim() || (needMore && !name.trim()) ? 0.4 : 1 }}>
              {busy ? "連線中…" : needMore ? (mode === "new" ? "開始共用" : "找回身分") : "下一步"}
            </button>
            <button type="button" onClick={() => setMode(null)} style={btn}>取消</button>
          </div>
        </form>
      )}
    </div>
  );
}

function LinkBox({ made, onClose }) {
  const [copied, setCopied] = useState(false);
  const url = linkOf(made.token);
  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); } catch { setCopied(false); }
  };
  return (
    <div role="status" style={{ background: "#E3F1E6", borderRadius: 10, padding: 12, marginTop: 10 }}>
      <div style={{ fontWeight: 800 }}>{made.name}的連結</div>
      <div style={hint}>只傳給{made.name}本人，不要貼在群組。關掉後就看不到了，要再拿就換一條新的。</div>
      <input readOnly value={url} aria-label={`${made.name}的連結`} onFocus={(ev) => ev.target.select()} style={{ ...field, marginTop: 8, fontSize: 14 }} />
      <div className="flex gap-2" style={{ marginTop: 8 }}>
        <button onClick={copy} style={primary}>{copied ? "✓ 複製好了" : "複製連結"}</button>
        {typeof navigator.share === "function" && <button onClick={() => { navigator.share({ url }).catch(() => {}); }} style={btn}>傳出去</button>}
        <button onClick={onClose} style={btn}>關掉</button>
      </div>
    </div>
  );
}

function Manage({ shared, roster }) {
  const [made, setMade] = useState(null);
  const [links, setLinks] = useState([]);
  const [bad, setBad] = useState(null);
  const [busy, setBusy] = useState(false);
  const [other, setOther] = useState("");
  const [role, setRole] = useState("helper");
  const [mine, setMine] = useState("");
  const [armed, setArmed] = useState(null);
  const people = shared.people.filter((p) => !p.revoked);
  const linked = new Set(people.map((p) => p.playerId).filter(Boolean));
  const rest = roster.filter((e) => e.name && !linked.has(e.id));
  const run = async (name, job) => {
    setBusy(true);
    setBad(null);
    const res = await job();
    setBusy(false);
    if (!res.ok) { setBad(res.error); return false; }
    setMade(res.data.token ? { name, token: res.data.token } : null);
    return true;
  };
  const replace = async (p, job) => { if (await run(p.name, job)) setLinks((L) => L.filter((x) => x.key !== p.id)); };
  const twice = (key, job) => () => { if (armed === key) { setArmed(null); job(); } else setArmed(key); };
  const hot = (key) => ({ ...btn, padding: "5px 9px", ...(armed === key ? { background: C.red, color: "#fff" } : {}) });
  return (
    <>
      {bad && <div role="alert" style={red}>{bad}</div>}
      {made && <LinkBox key={made.token} made={made} onClose={() => setMade(null)} />}
      {isTrial() && <div role="alert" style={{ ...red, lineHeight: 1.7 }}>這裡是試用網址，要登入 Vercel 才看得到。在這裡產生的連結，隊友打不開。要傳給大家的，請到正式網址產生。</div>}
      <AllLinks rest={rest} waiting={people.filter((p) => p.role !== "captain" && !p.joined)} teamName={shared.team.name} made={links} setMade={setLinks} disabled={busy} onBusy={setBusy} />
      <div style={{ fontWeight: 800, marginTop: 14 }}>還沒有連結的球員</div>
      {rest.length === 0 ? <div style={hint}>名單上的人都有連結了。</div> : (
        <>
          <div style={hint}>只要一個人的，點名字就好。</div>
          <div className="flex gap-1 flex-wrap" style={{ marginTop: 6 }}>
            {rest.map((e) => (
              <button key={e.id} disabled={busy} onClick={() => run(e.name, () => share.invite({ name: e.name, role: "member", playerId: e.id }))} style={btn}>{e.name}</button>
            ))}
          </div>
        </>
      )}
      <div style={{ fontWeight: 800, marginTop: 16 }}>加一個不在名單上的人</div>
      <div className="flex gap-2 flex-wrap" style={{ marginTop: 6 }}>
        <input value={other} maxLength={64} onChange={(ev) => setOther(ev.target.value)} aria-label="不在名單上的人的名字" placeholder="名字" style={field} />
        <div role="group" aria-label="這個人是" className="flex gap-2" style={{ width: "100%" }}>
          {["helper", "coach"].map((k) => <button key={k} aria-pressed={role === k} onClick={() => setRole(k)} style={{ ...pick(role === k), flex: 1, minHeight: 44, fontSize: 16 }}>{ROLE_NAME[k]}</button>)}
        </div>
        <button disabled={busy || !other.trim()} onClick={async () => { if (await run(other.trim(), () => share.invite({ name: other, role }))) setOther(""); }}
          style={{ ...primary, width: "100%", minHeight: 46, opacity: other.trim() ? 1 : 0.4 }}>{other.trim() ? `產生${other.trim()}的連結` : "先填名字"}</button>
        <div style={hint}>{role === "helper" ? "球經看得到分隊、站位和比賽，也能分配誰來記錄。看不到每個人的練習成績、請假和志願。" : "教練看得到全部，不能改。"}</div>
      </div>
      <button disabled={busy} onClick={() => run(shared.me.name, () => share.invite({ name: shared.me.name, role: "captain", playerId: shared.me.playerId || null }))} style={{ ...btn, marginTop: 8 }}>我的另一台裝置也要用</button>
      {!shared.me.playerId && (
        <label style={{ display: "block", marginTop: 14 }}>
          <span style={{ fontWeight: 800 }}>你也是球員嗎？</span>
          <select aria-label="我是名單上的誰" value={mine} disabled={busy} onChange={(ev) => setMine(ev.target.value)} style={{ ...field, marginTop: 6 }}>
            <option value="">選名單上的自己</option>
            {rest.map((e) => <option key={e.id} value={e.id}>{e.name}</option>)}
          </select>
          <span style={{ ...hint, display: "block", marginTop: 4 }}>選了就看得到自己在第幾隊和自己的進步。找不到自己的話，你已經有一條球員連結，在下面幫那一條加管理權。</span>
          {mine && <button disabled={busy} onClick={async () => { if (await run(shared.me.name, () => share.setMember(shared.me.id, { playerId: mine }))) setMine(""); }} style={{ ...primary, marginTop: 6 }}>就是我</button>}
        </label>
      )}
      <div style={{ fontWeight: 800, marginTop: 16 }}>有連結的人</div>
      {people.map((p) => (
        <div key={p.id} className="flex items-center gap-2 flex-wrap" style={{ borderTop: `1px solid ${C.edge}`, padding: "8px 0", marginTop: 4 }}>
          <span style={{ flex: 1, minWidth: 110 }}><b>{p.name}</b> <span style={hint}>{roleText(p)}・{p.id === shared.me.id ? "這台裝置" : p.joined ? "已加入" : "還沒打開連結"}</span></span>
          {p.id !== shared.me.id && (
            <>
              {p.playerId && !["coach", "helper"].includes(p.role) && (
                <button disabled={busy} aria-label={`${p.role === "captain" ? "拿掉" : "加"}${p.name}的管理權`}
                  onClick={twice(`r${p.id}`, () => run(p.name, () => share.setMember(p.id, { role: p.role === "captain" ? "member" : "captain" })))} style={hot(`r${p.id}`)}>
                  {armed === `r${p.id}` ? (p.role === "captain" ? "確定拿掉" : "什麼都能改，確定") : p.role === "captain" ? "拿掉管理權" : "加管理權"}
                </button>
              )}
              <button disabled={busy} aria-label={`給${p.name}換一條新連結`} onClick={twice(`n${p.id}`, () => replace(p, () => share.relink(p.id)))} style={hot(`n${p.id}`)}>
                {armed === `n${p.id}` ? "舊的會不能用，確定" : "換新連結"}
              </button>
              <button disabled={busy} aria-label={`作廢${p.name}的連結`} onClick={twice(`x${p.id}`, () => replace(p, () => share.revoke(p.id)))} style={hot(`x${p.id}`)}>
                {armed === `x${p.id}` ? "確定作廢" : "作廢"}
              </button>
            </>
          )}
        </div>
      ))}
      <div style={{ ...hint, marginTop: 6 }}>加了管理權，那個人用原本的連結就能改名單、陣容和每一場比賽，也看得到大家的請假和數據。連結貼過群組的，先按「換新連結」，再私訊給本人。</div>
      <div style={{ ...hint, marginTop: 6 }}>作廢後，那個人不能再看到新的資料，也不能再傳資料上來。已經存在對方裝置裡的不會消失。</div>
    </>
  );
}

export function SharePanel({ shared, teams }) {
  const [armed, setArmed] = useState(false);
  if (!shared.on) return <Begin teams={teams} />;
  const team = teams.find((t) => t.id === shared.team.id);
  return (
    <div style={box}>
      <div style={title}>大家一起更新</div>
      <div style={{ ...hint, marginTop: 4 }}>「{shared.team.name}」正在共用。你是{shared.me.name}（{roleText(shared.me)}）。</div>
      {shared.me.role === "captain" && <Manage shared={shared} roster={team ? team.roster : []} />}
      <button onClick={() => { if (armed) { setArmed(false); share.leave(); } else setArmed(true); }}
        style={{ ...btn, border: "none", background: "none", paddingLeft: 0, color: armed ? C.red : C.muted, fontSize: 14, marginTop: 10 }}>
        {armed ? (shared.me.role === "captain" ? "確定停止，要用開通碼才能回來" : "確定停止，要用連結才能回來") : "這台裝置不要再一起更新"}
      </button>
    </div>
  );
}
