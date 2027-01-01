import { useState } from "react";
import { WISHES } from "../../foundation/constants.js";
import { choose, note, title } from "../theme.js";

export function WishPick({ player, onWish }) {
  const [saved, setSaved] = useState(false);
  const now = { wish1: player.wish1 || "", wish2: player.wish2 || "" };
  const tap = (k, v) => {
    const other = k === "wish1" ? "wish2" : "wish1";
    const same = now[other] === v;
    onWish(now[k] === v ? { ...now, [k]: "" } : { [k]: v, [other]: same ? now[k] : now[other] });
    setSaved(true);
  };
  return (
    <div role="group" aria-label="我想打的位置" style={{ marginTop: 16 }}>
      <div style={title}>我想打的位置</div>
      <div style={note}>隨時可以改，按了就存。管理員和教練看得到，其他隊員看不到。</div>
      {[["wish1", "第一志願"], ["wish2", "第二志願"]].map(([k, l]) => (
        <div key={k} role="group" aria-label={l} style={{ marginTop: 12 }}>
          <b style={{ fontSize: 16 }}>{l}</b>
          <div style={{ display: "grid", gridTemplateColumns: "repeat(5, minmax(0, 1fr))", gap: 6, marginTop: 6 }}>
            {WISHES.map((v) => <button key={v} aria-pressed={now[k] === v} onClick={() => tap(k, v)} style={{ ...choose(now[k] === v), minHeight: 48, fontSize: 16, padding: "6px 2px" }}>{v}</button>)}
          </div>
        </div>
      ))}
      <div role="status" style={{ ...note, minHeight: 24, marginTop: 6 }}>{saved ? "✓ 改好了" : ""}</div>
    </div>
  );
}
