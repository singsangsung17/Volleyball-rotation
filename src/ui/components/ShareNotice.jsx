import { useEffect, useState } from "react";
import { C } from "../../foundation/constants.js";
import { share } from "../../data/share.js";
import { ROLE_NAME } from "../invite.js";
import { btn, primary, card, title, hint } from "../theme.js";

const amber = { ...card, borderColor: "#D9A621", background: "#F6E3A1", marginBottom: 8, padding: 10, fontSize: 13, fontWeight: 700 };

export function ShareNotice({ shared, refused, onSeen, onManage }) {
  return (
    <div className="no-print">
      {shared.status === "offline" && <div role="status" style={amber}>連不上共用的資料庫。先照常記，資料存在這台裝置，連上會自動補存。</div>}
      {shared.status === "revoked" && (
        <div role="alert" className="flex items-center gap-2 flex-wrap" style={amber}>
          <span style={{ flex: 1, minWidth: 180 }}>你的連結已經不能用了，之後記的只會存在這台裝置。要再一起更新，請管理員傳新的連結給你。</span>
          <button onClick={() => share.leave()} style={btn}>知道了</button>
        </div>
      )}
      {shared.status === "ok" && (
        <div className="flex items-center gap-2" style={{ fontSize: 12, color: C.muted, marginBottom: 6 }}>
          <span aria-hidden style={{ width: 8, height: 8, borderRadius: 8, background: C.green }} />
          <span style={{ flex: 1 }}>跟「{shared.team.name}」一起更新・你是{shared.me.name}（{ROLE_NAME[shared.me.role]}）</span>
          {shared.me.role === "captain" && <button onClick={onManage} style={{ ...btn, padding: "3px 9px", fontSize: 12 }}>管理連結</button>}
        </div>
      )}
      {refused && (
        <div role="alert" className="flex items-center gap-2" style={amber}>
          <span style={{ flex: 1 }}>{refused}</span>
          <button onClick={onSeen} style={btn}>知道了</button>
        </div>
      )}
    </div>
  );
}

export function JoinCard({ token, shared, disabled, onDone }) {
  const [who, setWho] = useState(null);
  const [busy, setBusy] = useState(false);
  const [bad, setBad] = useState(null);
  const [turn, setTurn] = useState(0);
  useEffect(() => {
    let live = true;
    share.who(token).then((res) => {
      if (!live) return;
      if (res.ok) { setWho(res.data); setBad(null); } else setBad(res.status === 401 ? "這條連結已經不能用了，請管理員再傳一條新的。" : res.error);
    });
    return () => { live = false; };
  }, [token, turn]);
  const close = (id) => {
    window.history.replaceState(null, "", window.location.pathname + window.location.search);
    onDone(id);
  };
  const join = async () => {
    setBusy(true);
    const res = await share.join(token);
    setBusy(false);
    if (res.ok) close(who.team.id); else setBad(res.error);
  };
  const same = shared.on && who && shared.me.id === who.me.id;
  return (
    <div role="dialog" aria-label="加入隊伍" className="no-print" style={{ ...card, borderColor: C.ink, borderWidth: 2, marginBottom: 12 }}>
      {!who && !bad && <div style={hint}>正在打開你的連結…</div>}
      {who && (
        <>
          <div style={title}>{who.me.name}，加入「{who.team.name}」</div>
          <div style={{ ...hint, marginTop: 6 }}>
            你是{ROLE_NAME[who.me.role]}。你記的比賽會寫上你的名字，全隊都看得到。這條連結就是你的身分，不要傳給別人。
          </div>
          {who.me.joined && !same && (
            <div role="alert" style={{ color: C.red, fontSize: 13, fontWeight: 700, marginTop: 8 }}>
              這條連結已經有人用過了。如果那不是你，先不要加入，請管理員換一條新的給你。
            </div>
          )}
          {shared.on && !same && (
            <div role="alert" style={{ color: C.red, fontSize: 13, fontWeight: 700, marginTop: 8 }}>
              這台裝置現在是{shared.me.name}（{ROLE_NAME[shared.me.role]}）。按下去會換成{who.me.name}，還沒傳出去的資料會用{who.me.name}的名字送出。
            </div>
          )}
        </>
      )}
      {bad && <div role="alert" style={{ color: C.red, fontSize: 13, fontWeight: 700, marginTop: 8 }}>{bad}</div>}
      <div className="flex gap-2" style={{ marginTop: 12 }}>
        {who && <button onClick={join} disabled={busy || disabled} style={{ ...primary, opacity: busy || disabled ? 0.5 : 1 }}>{busy ? "加入中…" : "我是" + who.me.name + "，加入"}</button>}
        {bad && !who && <button onClick={() => { setBad(null); setTurn(turn + 1); }} style={btn}>再試一次</button>}
        <button onClick={() => close(null)} style={btn}>{who ? "不是我" : "先不加入"}</button>
      </div>
    </div>
  );
}
