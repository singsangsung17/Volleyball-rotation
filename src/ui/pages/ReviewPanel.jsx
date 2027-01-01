import { useState } from "react";
import { C } from "../../foundation/constants.js";
import { QUICK } from "../../domain/match/quick.js";
import { replayFrom } from "../../domain/match/video.js";
import { addBall, dropBall, patchBall, patchReview, pubReview, publishReview, reviewOf, reviewState } from "../../domain/practice/review.js";
import { setId } from "../../data/shareItems.js";
import { Fold } from "../components/Fold.jsx";
import { ClipPlayer } from "../components/ClipPlayer.jsx";
import { btn, primary, field, title, hint, pick } from "../theme.js";

const scoreAt = (x, i) => { const us = x.rallies.slice(0, i + 1).filter((r) => r.won).length; return `${us}：${i + 1 - us}`; };

function Ball({ ball, sets, children }) {
  const [film, setFilm] = useState(false);
  const x = sets.find((s) => setId(s) === ball.set);
  const i = x ? (x.rallies[ball.ri] && (!ball.at || x.rallies[ball.ri].at === ball.at) ? ball.ri : x.rallies.findIndex((r) => ball.at && r.at === ball.at)) : -1;
  const ra = i >= 0 ? x.rallies[i] : null;
  return (
    <div style={{ borderTop: `1px solid ${C.edge}`, marginTop: 10, paddingTop: 10 }}>
      <div className="flex items-center gap-2">
        <b style={{ flex: 1 }}>{ra ? `第 ${x.setNo} 局 ${scoreAt(x, i)}・第 ${ra.rot + 1} 輪` : "這一球已經刪掉了"}</b>
        {ra && ra.clip && Number.isFinite(ra.sec) && !film && <button onClick={() => setFilm(true)} style={btn}>▶ 看</button>}
      </div>
      {film && <ClipPlayer clip={ra.clip} from={replayFrom(x.rallies, i)} onClose={() => setFilm(false)}><div style={{ fontSize: 14 }}>{ball.note}</div></ClipPlayer>}
      {children}
    </div>
  );
}

function Seen({ pub, sets }) {
  return (
    <>
      <b>要討論的球</b>
      {pub.balls.length === 0 && <div style={hint}>這次沒有。</div>}
      {pub.balls.map((b) => <Ball key={`${b.set}-${b.ri}`} ball={b} sets={sets}><div style={{ fontSize: 15, marginTop: 4 }}>{b.note}</div></Ball>)}
      {pub.next && <div style={{ marginTop: 14 }}><b>下次練什麼</b><div style={{ fontSize: 16, marginTop: 4 }}>{pub.next}</div></div>}
    </>
  );
}

export function ReviewPanel({ gameId, date = null, sets, practice, role, onPractice }) {
  const [view, setView] = useState("edit");
  const pub = pubReview(practice, gameId);
  if (role === "member") {
    return pub && <div role="group" aria-label="檢討" style={{ margin: "18px 0", paddingTop: 14, borderTop: `1px solid ${C.edge}` }}><div style={title}>檢討</div><div style={{ marginTop: 8 }}><Seen pub={pub} sets={sets} /></div></div>;
  }
  const manage = role === "captain";
  const review = reviewOf(practice, gameId);
  const state = reviewState(practice, gameId);
  const change = (fn) => onPractice((p) => patchReview(p, gameId, fn));
  const stars = sets.reduce((n, x) => n + x.rallies.filter((ra) => ra.star).length, 0);
  const choices = sets.flatMap((x, k) => x.rallies.map((ra, i) => ({ k, i, ra, x })))
    .filter(({ i, x }) => !review.balls.some((b) => b.set === setId(x) && b.ri === i))
    .sort((a, b) => (b.ra.star ? 1 : 0) - (a.ra.star ? 1 : 0) || a.ra.won - b.ra.won);
  return (
    <div role="group" aria-label="檢討" style={{ marginTop: 18 }}>
      <b style={{ fontSize: 17 }}>下次練什麼</b>
      <input disabled={!manage} aria-label="下次練什麼" value={review.next} maxLength={120} placeholder="發布以後，會帶到下次的「練什麼」" onChange={(ev) => change((r) => ({ ...r, next: ev.target.value }))} style={{ ...field, marginTop: 6 }} />
      {manage && <button disabled={state === "same"} onClick={() => onPractice((p) => publishReview(p, gameId, Date.now(), date))} style={{ ...primary, width: "100%", minHeight: 48, marginTop: 12, opacity: state === "same" ? 0.4 : 1 }}>{state === "none" ? "發布檢討" : state === "same" ? "✓ 發布好了" : "再發布一次"}</button>}
      <div style={{ marginTop: 14, borderTop: `1px solid ${C.edge}` }}>
        <Fold name="要討論的球" text={review.balls.length ? `挑了 ${review.balls.length} 球` : stars ? `標記了 ${stars} 球` : "還沒挑"}>
          <div className="flex gap-1">
            {[["edit", "整理"], ["seen", "學妹會看到的"]].map(([k, l]) => <button key={k} aria-pressed={view === k} onClick={() => setView(k)} style={{ ...pick(view === k), flex: 1, minHeight: 42 }}>{l}</button>)}
          </div>
          <div style={{ marginTop: 12 }}>
            {view === "seen" ? <Seen pub={{ ...review, balls: review.balls.filter((b) => b.show) }} sets={sets} /> : (
              <>
                {review.balls.map((b, i) => (
                  <Ball key={`${b.set}-${b.ri}`} ball={b} sets={sets}>
                    <input disabled={!manage} aria-label={`第 ${i + 1} 個要討論的球發生什麼事`} value={b.note} maxLength={120} placeholder="發生什麼事？例如：一傳沒人喊" onChange={(ev) => change((r) => patchBall(r, i, { note: ev.target.value }))} style={{ ...field, marginTop: 6 }} />
                    {manage && <div className="flex gap-2" style={{ marginTop: 6 }}>
                      <button aria-pressed={b.show} onClick={() => change((r) => patchBall(r, i, { show: !b.show }))} style={pick(b.show)}>{b.show ? "學妹看得到" : "先不放"}</button>
                      <button onClick={() => change((r) => dropBall(r, i))} style={btn}>拿掉</button>
                    </div>}
                  </Ball>
                ))}
                {manage && (
                  <select aria-label="挑一球來討論" value="" onChange={(ev) => { const c = choices[Number(ev.target.value)]; change((r) => addBall(r, { set: setId(c.x), ri: c.i, ...(c.ra.at ? { at: c.ra.at } : {}) })); }} style={{ ...field, marginTop: 10 }}>
                    <option value="" disabled>＋ 挑一球（☆ 和失分的在前面）</option>
                    {choices.map((c, n) => <option key={`${c.k}-${c.i}`} value={n}>{c.ra.star ? "☆ " : ""}第 {c.x.setNo} 局{c.x.squad ? `（第 ${c.x.squad} 隊）` : ""} {scoreAt(c.x, c.i)} {(QUICK[c.ra.end] || {}).label || (c.ra.won ? "我們得分" : "對方得分")}</option>)}
                  </select>
                )}
                <div style={{ ...hint, marginTop: 6 }}>寫情況就好，不要寫名字。</div>
              </>
            )}
          </div>
        </Fold>
      </div>
    </div>
  );
}
