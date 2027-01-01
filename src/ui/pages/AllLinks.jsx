import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { share } from "../../data/share.js";
import { btn, primary, field, hint } from "../theme.js";
import { linkOf } from "../invite.js";

const red = { color: C.red, fontSize: 14, fontWeight: 700 };

const textOf = (teamName, made) => [
  `「${teamName}」一起更新的連結`,
  "每個人只點自己名字下面那一條，點錯了按「不是我」。",
  ...made.map((x) => `\n${x.name}\n${linkOf(x.token)}`),
].join("\n");

export function AllLinks({ rest, waiting, teamName, made, setMade, disabled, onBusy }) {
  const [renew, setRenew] = useState(false);
  const [going, setGoing] = useState(null);
  const [bad, setBad] = useState(null);
  const [copied, setCopied] = useState(null);
  const [armed, setArmed] = useState(false);
  const fresh = new Set(made.map((x) => x.key));
  const old = waiting.filter((p) => !fresh.has(p.id));
  const jobs = [
    ...rest.filter((e) => !made.some((x) => x.playerId === e.id)).map((e) => ({ name: e.name, playerId: e.id, run: () => share.invite({ name: e.name, role: "member", playerId: e.id }) })),
    ...(renew ? old.map((p) => ({ name: p.name, playerId: p.playerId, run: () => share.relink(p.id) })) : []),
  ];
  const make = async () => {
    setBad(null);
    setCopied(null);
    setArmed(false);
    onBusy(true);
    const got = [...made];
    for (let i = 0; i < jobs.length; i += 1) {
      setGoing(`${i + 1}／${jobs.length}`);
      const res = await jobs[i].run();
      if (!res.ok) { setBad(`做到${jobs[i].name}的時候停住了：${res.error}。已經產生的都在下面，再按一次會接著做剩下的。`); break; }
      got.push({ key: res.data.id, playerId: jobs[i].playerId, name: jobs[i].name, token: res.data.token });
      setMade([...got]);
    }
    setGoing(null);
    setRenew(false);
    onBusy(false);
  };
  const copy = (key, text) => async () => {
    try { await navigator.clipboard.writeText(text); setCopied(key); } catch { setCopied("fail"); }
  };
  const all = textOf(teamName, made);
  if (!rest.length && !waiting.length && !made.length) return null;
  return (
    <div style={{ marginTop: 14 }}>
      {(jobs.length > 0 || old.length > 0) && (
        <>
          <div style={{ fontWeight: 800 }}>一次拿大家的連結</div>
          {old.length > 0 && (
            <label className="flex items-center gap-2" style={{ fontSize: 14, marginTop: 6, lineHeight: 1.6 }}>
              <input type="checkbox" checked={renew} disabled={!!going} onChange={(ev) => setRenew(ev.target.checked)} />
              <span>還沒打開連結的 {old.length} 個人也換一條新的，之前傳給他們的會不能用</span>
            </label>
          )}
          <button disabled={disabled || !!going || !jobs.length} onClick={make} style={{ ...primary, marginTop: 8, minHeight: 44, opacity: disabled || going || !jobs.length ? 0.4 : 1 }}>
            {going ? `產生中 ${going}` : `產生 ${jobs.length} 個人的連結`}
          </button>
        </>
      )}
      {bad && <div role="alert" style={{ ...red, marginTop: 8 }}>{bad}</div>}
      {made.length > 0 && !going && (
        <div role="group" aria-label="大家的連結" style={{ background: "#E3F1E6", borderRadius: 10, padding: 12, marginTop: 10 }}>
          <div style={{ fontWeight: 800 }}>{made.length} 個人的連結好了</div>
          <div style={{ ...red, marginTop: 4, lineHeight: 1.7 }}>一條連結就是一個人的身分。貼在群組的話，別人也能點開，看到那個人的身高這類數值、志願和一句話。在意的話，用下面的「複製」一個一個私訊。</div>
          <div className="flex gap-2 flex-wrap" style={{ marginTop: 10 }}>
            <button onClick={copy("all", all)} style={{ ...primary, minHeight: 44 }}>{copied === "all" ? "✓ 全部複製好了" : `複製全部 ${made.length} 個人`}</button>
            {typeof navigator.share === "function" && <button onClick={() => { navigator.share({ text: all }).catch(() => {}); }} style={btn}>傳出去</button>}
          </div>
          {copied === "fail" && <div role="alert" style={{ ...red, marginTop: 8 }}>這個瀏覽器不讓我複製。點下面的框，全選再複製。</div>}
          <textarea readOnly value={all} rows={5} aria-label="全部的名字和連結" onFocus={(ev) => ev.target.select()} style={{ ...field, marginTop: 8, fontSize: 14, resize: "vertical" }} />
          {made.map((x) => (
            <div key={x.key} className="flex items-center gap-2" style={{ borderTop: `1px solid ${C.edge}`, padding: "6px 0", marginTop: 4 }}>
              <b style={{ flex: 1 }}>{x.name}</b>
              <button onClick={copy(x.key, linkOf(x.token))} aria-label={`複製${x.name}的連結`} style={btn}>{copied === x.key ? "✓ 複製好了" : "複製"}</button>
            </div>
          ))}
          <div style={{ ...hint, marginTop: 6 }}>關掉或離開這一頁就看不到了，先複製好。</div>
          <button onClick={() => { if (copied || armed) { setMade([]); setCopied(null); setArmed(false); } else setArmed(true); }}
            style={{ ...btn, marginTop: 6, ...(armed ? { background: C.red, color: "#fff" } : {}) }}>{armed ? "還沒複製，確定關掉" : "關掉"}</button>
        </div>
      )}
    </div>
  );
}
