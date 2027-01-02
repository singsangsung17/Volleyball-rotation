import { Fragment, useState } from "react";
import { C } from "../../foundation/constants.js";
import { END_LABEL } from "../../domain/match/match.js";
import { QUICK, QUICK_WIN, QUICK_LOSE, TEAM, groupOf, whoOf, HOW, firstChoices, howChoices, fixedFirst, needsName } from "../../domain/match/quick.js";
import { subRows } from "../../domain/match/court.js";
import { btn, field, hint, pick, title } from "../theme.js";

const SHOW = 5;

export function RallyList({ match, roster, busy, onChange, onDrop, onAdd, onServe, onStar, onUnswap }) {
  const [open, setOpen] = useState(null);
  const [all, setAll] = useState(false);
  const [adding, setAdding] = useState(null);
  const [armed, setArmed] = useState(null);
  const quick = match.input === "quick";
  const subs = subRows(match);
  const [stuck, setStuck] = useState(null);
  const swapsAt = (at) => subs.filter((s) => s.at === at).reverse().map((s) => (
    <div key={`s${s.k}`} style={{ marginTop: 6, padding: "4px 10px", borderRadius: 10, background: C.paper }}>
      <div className="flex items-center gap-2">
        <span style={{ flex: 1, fontSize: 14, fontWeight: 700 }}>換人：{nameOf(s.in)} 換 {nameOf(s.out)}</span>
        <button disabled={busy} onClick={() => setStuck(onUnswap(s.k) ? null : s.k)} aria-label={`拿掉換人：${nameOf(s.in)} 換 ${nameOf(s.out)}`} style={{ ...btn, padding: "6px 10px", color: C.red, opacity: busy ? 0.5 : 1 }}>按錯了，拿掉</button>
      </div>
      {stuck === s.k && <div role="alert" style={{ fontSize: 14, fontWeight: 700, color: C.red }}>後面還有換人跟這一次有關，先拿掉後面的。</div>}
    </div>
  ));
  const rows = match.rallies.map((ra, i) => {
    const us = match.rallies.slice(0, i + 1).filter((x) => x.won).length;
    return { ra, i, us, them: i + 1 - us };
  });
  const list = (all ? rows : rows.slice(-SHOW)).reverse();
  const nameOf = (id) => (id === TEAM ? "全隊" : id === "__libero" ? "自由球員" : (roster.find((e) => e.id === id) || {}).name || "不確定");
  const go = (i) => { setOpen(open === i ? null : i); setAdding(null); setArmed(null); };
  const kinds = (value, run) => (
    <div style={{ display: "grid", gap: 6, gridTemplateColumns: "1fr 1fr" }}>
      {[QUICK_WIN, QUICK_LOSE].map((ks, n) => (
        <div key={n} style={{ display: "grid", gap: 6 }}>
          {ks.map((k) => <button key={k} onClick={() => run(k)} aria-pressed={value === k} style={{ ...pick(value === k), ...(value === k ? {} : { color: QUICK[k].won ? C.green : C.red }), fontWeight: 700 }}>{QUICK[k].label}</button>)}
        </div>
      ))}
    </div>
  );
  const startServe = match.rallies.length ? match.rallies[0].serving : match.serving;
  return (
    <div style={{ marginTop: 14, borderTop: `1px solid ${C.edge}`, paddingTop: 12 }}>
      <div style={{ ...title, fontSize: 16 }}>記過的球</div>
      <div style={hint}>記錯了，點那一球就能改。比分、輪次和發球的人會跟著重算。</div>
      {busy && <div style={{ fontSize: 14, fontWeight: 700, color: C.warn }}>先把現在這一球記完，才能改前面的。</div>}
      {!rows.length && <div style={{ ...hint, marginTop: 6 }}>還沒有記球。</div>}
      {swapsAt(rows.length)}
      {list.map(({ ra, i, us: a, them: b }) => {
        const k = groupOf(ra);
        const who = whoOf(ra);
        const on = open === i && !busy;
        return (
          <Fragment key={i}>
          <div style={{ marginTop: 6, border: `1px solid ${on ? C.ink : C.edge}`, borderRadius: 10 }}>
            <div className="flex items-center">
              <button onClick={() => onStar(i)} aria-pressed={!!ra.star} aria-label={`標記第 ${i + 1} 球`}
                style={{ ...btn, border: "none", padding: 0, width: 44, height: 44, fontSize: 24, lineHeight: 1, color: ra.star ? "#D9A621" : C.muted }}>{ra.star ? "★" : "☆"}</button>
              <button disabled={busy} onClick={() => go(i)} aria-expanded={on} aria-label={`改第 ${i + 1} 球`} className="flex items-center gap-2"
                style={{ ...btn, flex: 1, minWidth: 0, border: "none", textAlign: "left", minHeight: 44, opacity: busy ? 0.5 : 1 }}>
                <span style={{ color: C.muted, minWidth: 48 }}>第 {i + 1} 球</span>
                <b style={{ minWidth: 48 }}>{a}：{b}</b>
                <span style={{ flex: 1, wordBreak: "keep-all", fontWeight: 700, color: ra.won ? C.green : C.red }}>{quick ? QUICK[k].label : END_LABEL[ra.end]}{HOW[ra.how] ? `・${HOW[ra.how]}` : ""}{who ? `・${nameOf(who)}` : needsName(ra) ? "・是誰？" : ""}</span>
                <span style={{ color: C.muted }}>{on ? "收起" : "改"}</span>
              </button>
            </div>
            {on && (
              <div style={{ padding: "4px 10px 12px", display: "grid", gap: 10 }}>
                <div style={{ fontSize: 14, fontWeight: 700 }}>這一球是</div>
                {kinds(ra.end, (kind) => { if (kind !== ra.end) onChange(i, { end: kind }); })}
                {!quick && ra.marks.length > 0 && <div style={hint}>改了結果，這一球畫的記號會拿掉。</div>}
                {quick && ra.end === "usGift" && (
                  <div role="group" aria-label={`第 ${i + 1} 球怎麼失誤的`}>
                    <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>怎麼失誤的？</div>
                    <div className="flex gap-1 flex-wrap">
                      {[...howChoices(ra), ["none", "不確定"]].map(([h, l]) => (
                        <button key={h} onClick={() => onChange(i, { how: h })} aria-pressed={(ra.how || "none") === h} style={pick((ra.how || "none") === h)}>{l}</button>
                      ))}
                    </div>
                  </div>
                )}
                {QUICK[ra.end] && QUICK[ra.end].ask && ra.how !== "serve" && (
                  <label style={{ fontSize: 14, fontWeight: 700 }}>{QUICK[ra.end].ask}
                    <select aria-label={`第 ${i + 1} 球是誰`} value={ra.who || ""} onChange={(ev) => onChange(i, { who: ev.target.value || null })} style={{ ...field, marginTop: 4 }}>
                      <option value="">不確定</option>
                      {k === "usGift" && <option value={TEAM}>全隊</option>}
                      {ra.who === "__libero" && <option value="__libero">自由球員</option>}
                      {roster.map((e) => <option key={e.id} value={e.id}>{e.name || "？"}</option>)}
                    </select>
                  </label>
                )}
                {quick && !fixedFirst(ra) && (
                  <div>
                    <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 4 }}>{ra.serving ? "我們的發球，對方一傳呢？" : "誰接發？接得怎麼樣？"}</div>
                    <div className="flex gap-1 flex-wrap">
                      {[...firstChoices(ra), ["none", "不確定"]].map(([f, l]) => (
                        <button key={f} onClick={() => onChange(i, { first: f, firstBy: f === "none" ? null : ra.firstBy || null })} aria-pressed={(ra.first || "none") === f} style={pick((ra.first || "none") === f)}>{l}</button>
                      ))}
                    </div>
                    {!ra.serving && ra.first && ra.first !== "none" && (
                      <select aria-label={`第 ${i + 1} 球誰接發`} value={ra.firstBy || ""} onChange={(ev) => onChange(i, { firstBy: ev.target.value || null })} style={{ ...field, marginTop: 6 }}>
                        <option value="">不確定是誰接的</option>
                        {ra.firstBy === "__libero" && <option value="__libero">自由球員</option>}
                        {roster.map((e) => <option key={e.id} value={e.id}>{e.name || "？"}</option>)}
                      </select>
                    )}
                  </div>
                )}
                <div className="flex gap-1 flex-wrap">
                  {[["前面", i], ["後面", i + 1]].map(([l, at]) => (
                    <button key={l} onClick={() => setAdding(adding === at ? null : at)} aria-pressed={adding === at} style={pick(adding === at)}>{l}漏記一球</button>
                  ))}
                  <button onClick={() => { if (armed === i) { setOpen(null); setArmed(null); onDrop(i); } else setArmed(i); }}
                    style={{ ...btn, color: armed === i ? C.paper : C.red, background: armed === i ? C.red : C.panel }}>{armed === i ? "確定刪掉" : "刪掉這一球"}</button>
                </div>
                {adding !== null && (
                  <div role="group" aria-label="補一球" style={{ padding: 8, borderRadius: 10, background: C.paper }}>
                    <div style={{ fontSize: 14, fontWeight: 700, marginBottom: 6 }}>漏掉的那一球是</div>
                    {kinds(null, (kind) => { onAdd(adding, kind); setOpen(adding); setAdding(null); })}
                  </div>
                )}
              </div>
            )}
          </div>
          {swapsAt(i)}
          </Fragment>
        );
      })}
      <div className="flex gap-1 flex-wrap" style={{ marginTop: 8 }}>
        {rows.length > SHOW && <button onClick={() => setAll(!all)} style={btn}>{all ? "只看最近 5 球" : `看全部 ${rows.length} 球`}</button>}
        <button disabled={busy} onClick={onServe} style={{ ...btn, opacity: busy ? 0.5 : 1 }}>一開始是{startServe ? "我們" : "對方"}先發球，按這裡改成{startServe ? "對方" : "我們"}</button>
      </div>
    </div>
  );
}
