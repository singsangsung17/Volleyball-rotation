import { useRef, useState } from "react";
import { C, VB_H, MODE_KEYS, MODE_ORDER, MODE_LABEL, recvChoices, recvOf, recvLabel } from "../../foundation/constants.js";
import { DEFAULT_ANCHORS } from "../../domain/team/anchors.js";
import { PRESETS } from "../../domain/team/team.js";
import { anchorSetKeys } from "../../domain/rotation/rotation.js";
import { ACCENT, act, btn, card, plainBtn, field, title, hint, pick } from "../theme.js";
import { sheetOf, SLOTS } from "../anchorSheets.js";
import { Court } from "../components/Court.jsx";

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);

const spotsOf = (sheet, anchors, badges) => {
  const set = sheet.get(anchors) || {};
  return SLOTS[sheet.side].filter((k) => set[k]).map((k) => ({
    key: k, label: sheet.labels[k] || k, xy: set[k], strong: sheet.labels[k] === "舉",
    badge: badges && sheet.side === "recv" ? k : null,
  }));
};

export function AnchorPage({ team, teams, anchors, setAnchors, recvMode: asked, onRecvMode, onCopy, warn = false }) {
  /* 定點頁的模式：只決定「要編哪一組定點」，不會動到 team.mode／court／roster。
     預設跟著隊伍模式；隊伍還沒選模式就用第一個 */
  const [picked, setPicked] = useState(null);
  const [side, setSide] = useState("recv");
  const [chosen, setChosen] = useState({});
  const [drag, setDrag] = useState(null);
  const [more, setMore] = useState(false);
  const [source, setSource] = useState("");
  const [armed, setArmed] = useState(null);
  const [asking, setAsking] = useState(false);
  const [sure, setSure] = useState(!warn);
  const svgRef = useRef(null);

  const mode = picked || (PRESETS[team.mode] ? team.mode : MODE_KEYS[0]);
  const recvMode = recvOf(mode, asked);
  const sheets = anchorSetKeys(mode, recvMode).map((k) => sheetOf(k, mode)).filter((s) => s.side === side);
  const cur = sheets.find((s) => s.key === chosen[side]) || sheets[0];
  const groups = [...new Set(sheets.map((s) => s.group))];
  const others = teams.filter((t) => t.id !== team.id);
  const changed = !same(cur.get(anchors), cur.get(DEFAULT_ANCHORS));

  const write = (change) =>
    setAnchors((A) => {
      const next = JSON.parse(JSON.stringify(A));
      let node = next;
      cur.key.split(".").forEach((seg) => { node = node[seg]; });
      Object.assign(node, change);
      return next;
    });
  const onPointerMove = (e) => {
    if (!drag || !svgRef.current) return;
    const rect = svgRef.current.getBoundingClientRect();
    const x = ((e.clientX - rect.left) / rect.width) * 100;
    const y = ((e.clientY - rect.top) / rect.height) * VB_H;
    write({
      [drag]: [
        Math.max(0.04, Math.min(0.96, x / 100)),
        Math.max(-0.2, Math.min(1.15, (y - 30) / 100)),
      ],
    });
  };
  const twice = (key, run) => () => { if (armed === key) { run(); setArmed(null); } else setArmed(key); };
  const danger = (key) => (armed === key ? { ...btn, background: C.red, color: "#fff" } : btn);
  const show = (s) => { setChosen({ ...chosen, [side]: s.key }); setArmed(null); };

  return (
    <div style={card}>
      <div className="flex items-center gap-2 flex-wrap">
        <div style={{ ...title, fontSize: 20 }}>站位</div>
        <select value={mode} aria-label="要改哪個陣形的站位" onChange={(ev) => { setPicked(ev.target.value); setArmed(null); }} style={{ ...field, width: "auto", fontWeight: 700 }}>
          {MODE_ORDER.map((m) => <option key={m} value={m}>{MODE_LABEL[m] || m}</option>)}
        </select>
        <button onClick={() => { setMore(!more); setArmed(null); }} aria-expanded={more} style={{ ...btn, marginLeft: "auto" }}>更多</button>
      </div>
      {PRESETS[team.mode] && mode !== team.mode && (
        <div style={{ ...hint, marginTop: 6 }}>這隊現在用的是 {MODE_LABEL[team.mode]}。在這裡換陣形只是挑要改哪一套，不會動到陣容。</div>
      )}
      {more && (
        <div style={{ marginTop: 10, padding: 12, borderRadius: 10, background: C.paper, display: "grid", gap: 10 }}>
          {others.length > 0 && (
            <div className="flex items-center gap-2 flex-wrap">
              <select value={source} aria-label="複製哪一隊的定點" onChange={(ev) => { setSource(ev.target.value); setArmed(null); }} style={{ ...field, width: "auto" }}>
                <option value="">複製其他隊的定點…</option>
                {others.map((t) => <option key={t.id} value={t.id}>{t.name || "未命名"}</option>)}
              </select>
              {source && (
                <button onClick={twice("copy", () => { onCopy(source); setSource(""); })} style={danger("copy")}>
                  {armed === "copy" ? "會蓋掉這隊的定點，確定複製" : "複製過來"}
                </button>
              )}
            </div>
          )}
          <div>
            <button onClick={twice("all", () => setAnchors(JSON.parse(JSON.stringify(DEFAULT_ANCHORS))))} style={danger("all")}>
              {armed === "all" ? "這隊拖過的位置都會不見，確定還原" : "全部還原成預設"}
            </button>
          </div>
          <div style={hint}>定點只屬於「{team.name || "未命名"}」，改了不影響其他隊伍。</div>
        </div>
      )}

      <div className="flex gap-1" style={{ margin: "14px 0" }}>
        {[["recv", "接發"], ["def", "防守"]].map(([k, l]) => (
          <button key={k} onClick={() => { setSide(k); setArmed(null); }} aria-pressed={side === k} style={{ ...pick(side === k), flex: 1, fontSize: 16, padding: "11px 0" }}>{l}</button>
        ))}
      </div>

      <div style={{ display: "flex", gap: 24, flexWrap: "wrap", alignItems: "flex-start" }}>
        <div style={{ flex: "1 1 290px", minWidth: 0 }}>
          {side === "recv" && (
            <div className="flex items-center gap-1 flex-wrap" role="group" aria-label="幾個人接" style={{ marginBottom: 12, fontSize: 14 }}>
              幾個人接：
              {Object.keys(recvChoices(mode)).map((m) => [m, recvLabel(mode, m)]).map(([m, l]) => (
                <button key={m} onClick={() => { onRecvMode(m); setChosen({ ...chosen, recv: cur.key.replace(recvMode, m) }); }} aria-label={`${l}接發`} aria-pressed={recvMode === m} style={pick(recvMode === m)}>{l}</button>
              ))}
              <span style={hint}>全圖也會跟著換</span>
            </div>
          )}
          {groups.map((g) => (
            <div key={g} style={{ marginBottom: 12 }}>
              {groups.length > 1 && <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 6 }}>{g}</div>}
              <div style={{ display: "grid", gap: 8, gridTemplateColumns: "repeat(3, minmax(0, 1fr))", maxWidth: 420 }}>
                {sheets.filter((s) => s.group === g).map((s) => (
                  <button key={s.key} onClick={() => show(s)} aria-pressed={s.key === cur.key} aria-label={groups.length > 1 ? `${g}${s.name}` : s.name}
                    style={{ ...btn, padding: 5, border: `2px solid ${s.key === cur.key ? ACCENT : C.edge}` }}>
                    <Court spots={spotsOf(s, anchors)} labels ball={s.ball} fluid />
                    <span style={{ fontSize: 14, fontWeight: s.key === cur.key ? 800 : 400 }}>{s.name}</span>
                  </button>
                ))}
              </div>
            </div>
          ))}
        </div>

        <div style={{ flex: "1 1 290px", minWidth: 0 }}>
          <div style={{ ...title, fontSize: 18 }}>{groups.length > 1 && `${cur.group}，`}{cur.head}</div>
          <div style={{ ...hint, margin: "3px 0 10px" }}>
            按住圓圈拖動，放開就存好。{side === "recv" ? "藍色數字是號位。" : "藍點是球的位置，碰到網線的人算攔網。"}
          </div>
          <div onPointerMove={onPointerMove} onPointerUp={() => setDrag(null)} onPointerLeave={() => setDrag(null)}
            style={{ maxWidth: 340, margin: "0 auto", userSelect: "none", WebkitUserSelect: "none" }}>
            <Court spots={spotsOf(cur, anchors, true)} labels ball={cur.ball} fluid
              svgRef={svgRef} onDown={(e, k) => { e.preventDefault(); if (!sure) { setAsking(true); return; } setDrag(k); setArmed(null); }} />
          </div>
          {changed && (
            <button onClick={twice("one", () => write(JSON.parse(JSON.stringify(cur.get(DEFAULT_ANCHORS)))))} style={{ ...danger("one"), marginTop: 4 }}>
              {armed === "one" ? "確定還原這一張" : "還原這一張"}
            </button>
          )}
          <details style={{ marginTop: 10 }}>
            <summary style={{ fontSize: 14, cursor: "pointer" }}>說明</summary>
            <ul style={{ ...hint, margin: "6px 0 0", paddingLeft: 18, listStyle: "disc" }}>
              <li>這裡改的是每一輪共用的站位，改一次，全圖同一種情況都會跟著變。</li>
              <li>按鈕上寫的是真的會接的人數。不接的人也要注意前面的小球。</li>
              <li>{recvChoices(mode).R5 ? "4 人・壓左：接發的人往左邊站，前排的舉球和另一個不接的人在網前。" : "3 人：舉球和副攻不接，前排的攔中也不接。"}</li>
              <li>防守的「左、中、右」是後排三格，誰站哪一格，看「陣容」裡「其他設定」的後排防守。</li>
            </ul>
          </details>
        </div>
      </div>
      {asking && (
        <div onClick={() => setAsking(false)} className="fixed inset-0 flex items-center justify-center" style={{ background: "rgba(27,36,48,0.6)", zIndex: 60, padding: 12 }}>
          <div role="dialog" aria-label="改預設站位" onClick={(ev) => ev.stopPropagation()} style={{ ...card, width: "100%", maxWidth: 400 }}>
            <b style={{ fontSize: 19 }}>這會改到全部的練習和比賽</b>
            <div style={{ fontSize: 16, lineHeight: 1.6, margin: "8px 0 14px" }}>只想改這一次的話，到那一隊的「六輪全圖」移動就好。</div>
            <button onClick={() => { setSure(true); setAsking(false); }} style={act}>還是要改預設</button>
            <button onClick={() => setAsking(false)} style={{ ...plainBtn, marginTop: 8 }}>先不改</button>
          </div>
        </div>
      )}
    </div>
  );
}
