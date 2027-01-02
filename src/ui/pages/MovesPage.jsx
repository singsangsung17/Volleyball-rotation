import { C, MODE_LABEL, recvLabel, ROLE_ABBR } from "../../foundation/constants.js";
import { DEF_MAP } from "../../domain/team/anchors.js";
import { showsReach } from "../../domain/rotation/rotation.js";
import { seenId, shotsOf } from "../../domain/team/moved.js";
import { moveNotes, movesOf } from "../../domain/rotation/moves.js";
import { dayText } from "../../domain/practice/practice.js";
import { paceOf } from "../../domain/match/reach.js";
import { NameCourt } from "../components/NameCourt.jsx";
import { BackHead } from "../components/BackHead.jsx";
import { nameOfSpot, placeNames } from "../spots.js";
import { markArrows } from "../marks.js";
import { sheetOf, SLOTS } from "../anchorSheets.js";
import { act, flat, link, note } from "../theme.js";

const SCENE = { serve: "發球", recv: "接發", d3: "防守：對方左邊打", d2: "防守：對方中間打", d1: "防守：對方右邊打" };
const MOST = 6;
const SIZE = 7.2;
const two = (n) => String(n).padStart(2, "0");
const isoOf = (d) => `${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}`;
const whenText = (at) => {
  const d = new Date(at);
  const y = new Date();
  const today = isoOf(y);
  y.setDate(y.getDate() - 1);
  const day = isoOf(d);
  const name = day === today ? "今天" : day === isoOf(y) ? "昨天" : dayText(day).split("（")[0];
  return `${name} ${two(d.getHours())}:${two(d.getMinutes())}`;
};

function Shot({ title, sign, spots, base, ball, reachOf, lines, why, onBack }) {
  return (
    <section aria-label={title} style={{ borderTop: `1px solid ${C.edge}`, padding: "12px 0" }}>
      <div className="flex items-baseline justify-between flex-wrap" style={{ columnGap: 10, marginBottom: 6 }}>
        <b style={{ fontSize: 17 }}>{title}</b><span style={{ fontSize: 14, color: C.muted }}>{sign}</span>
      </div>
      <div style={{ maxWidth: 270, margin: "0 auto" }}><NameCourt spots={spots} base={base} size={SIZE} ball={ball} reachOf={reachOf} /></div>
      {lines.map((n) => <div key={n.text} style={{ fontSize: 16, marginTop: 6, color: n.bad ? C.red : C.ink }}>{n.text}</div>)}
      {why && <div style={{ fontSize: 16, marginTop: 6 }}>「{why}」</div>}
      {onBack && <button onClick={onBack} style={{ ...link, minHeight: 44, color: C.muted }}>換回原本的</button>}
    </section>
  );
}

const anchorShot = ({ key, to, prev }, mode) => {
  const [side, a, b] = key.split(".");
  const sheet = sheetOf(key, side === "def" ? a : mode);
  const at = (set) => SLOTS[side].filter((k) => to[k]).map((k) => ({ pos: k, e: { name: sheet.labels[k] || k }, xy: set[k] || to[k] }));
  const title = side === "def" ? `${MODE_LABEL[a] || a}，${sheet.group ? `${sheet.group}，` : ""}${sheet.head}` : `接發（${recvLabel(mode, a)}），舉球在 ${b.slice(1)} 號位`;
  return { title, spots: at(to), base: at(prev), ball: sheet.ball };
};

export function MovesPage({ news, sets, mode, form, reachOf, whyOf, nameBy, onPutBack, onSeen, onClose }) {
  const shots = shotsOf(news).map((list) => {
    const [{ r, scene }] = list;
    const fm = form(r, scene);
    if (!fm.ok) return null;
    const prev = Object.fromEntries(list.map((x) => [x.pos, x.prev]));
    const base = fm.spots.map((s) => (prev[s.pos] ? { ...s, xy: prev[s.pos] } : s));
    const nameOf = (s) => nameOfSpot(s, false, ROLE_ABBR);
    const { hidden } = markArrows(base, placeNames(fm.spots.map((s) => ({ s, xy: s.xy, text: nameOf(s) })), SIZE));
    const last = [...list].sort((a, b) => b.at - a.at)[0];
    return { list, r, scene, base, spots: fm.spots, last, lines: movesOf(base, fm.spots).length ? moveNotes(scene, base, fm.spots, nameOf, hidden) : [] };
  }).filter(Boolean);
  const names = (list) => [...new Set(list.map((x) => nameBy(x.by)))].join("、");
  const empty = !shots.length && !sets.length;
  return (
    <div style={flat}>
      <BackHead text="移動過的站位" onBack={onClose} />
      <div style={{ ...note, marginBottom: 10 }}>{empty ? "沒有還沒看過的。" : "黃底是移動過的人，箭頭從移動前的位置出發。"}</div>
      {shots.map(({ list, r, scene, base, spots, last, lines }) => (
        <Shot key={`${r}:${scene}`} title={`第 ${r + 1} 輪 ${SCENE[scene]}`} sign={`${names(list)} ${whenText(last.at)}`} spots={spots} base={base}
          ball={DEF_MAP[scene]} reachOf={showsReach(scene) ? (s) => reachOf(s, paceOf(scene)) : null} lines={lines} why={whyOf(r, scene)} onBack={() => onPutBack(list)} />
      ))}
      {sets.length > 0 && (
        <div style={{ borderTop: `1px solid ${C.edge}`, paddingTop: 12 }}>
          <b style={{ fontSize: 19 }}>預設站位也改了</b>
          <div style={{ ...note, marginBottom: 10 }}>這會改到全部的練習和比賽。</div>
          {sets.slice(0, MOST).map((x) => { const { title, ...rest } = anchorShot(x, mode); return <Shot key={x.key} title={title} sign={`${nameBy(x.by)} ${whenText(x.at)}`} {...rest} reachOf={null} lines={[]} />; })}
          {sets.length > MOST && <div style={note}>還有 {sets.length - MOST} 張也改了，在「設定」的「每種陣形預設站哪裡」看得到。</div>}
        </div>
      )}
      <button onClick={() => { onSeen([...news, ...sets].map(seenId)); onClose(); }} style={{ ...act, marginTop: 8 }}>{empty ? "回上一頁" : "知道了"}</button>
    </div>
  );
}
