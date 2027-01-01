import { movesOf, moveNotes } from "../domain/rotation/moves.js";
import { NET_TOUCH } from "../domain/rotation/rotation.js";
import { BALL_X, C, FONT, ROLE_ABBR } from "../foundation/constants.js";
import { nameOfSpot, placeNames } from "./spots.js";
import { ACCENT, MARK, SOFT_EDGE } from "./theme.js";

const SIZE = 8.6;
const SHORTEST = 6;
const HEAD = 4;
const ROUNDS = [0, 1, 2, 3, 4, 5];

export const markArrows = (base, names) => {
  const moves = movesOf(base, names.map((p) => p.s));
  const arrows = [];
  const hidden = [];
  moves.forEach((m) => {
    const p = names.find((q) => q.s.pos === m.pos);
    const x = m.from[0] * 100;
    const y = m.from[1] > 1 ? 101 + p.h / 2 : Math.max(5, Math.min(97, m.from[1] * 100));
    const [dx, dy] = [x - p.x, y - p.y];
    const far = Math.hypot(dx, dy);
    const t = Math.min((p.w / 2 + 0.6) / Math.max(Math.abs(dx), 1e-6), (p.h / 2 + 0.2) / Math.max(Math.abs(dy), 1e-6));
    if (far * (1 - t) < SHORTEST) hidden.push(m.pos);
    else arrows.push({ pos: m.pos, from: [x, y], to: [p.x + dx * t, p.y + dy * t] });
  });
  return { moved: moves.map((m) => m.pos), arrows, hidden };
};

const namesFor = (spots, showRole, size) => placeNames(spots.map((s) => ({ s, xy: s.xy, text: nameOfSpot(s, showRole, ROLE_ABBR) })), size);

const write = (ctx, str, x, y, { size = 10, weight = 400, color = C.ink, align = "left" } = {}) => {
  ctx.font = `${weight} ${size}px ${FONT}`;
  ctx.fillStyle = color;
  ctx.textAlign = align;
  ctx.fillText(str, x, y);
};

const drawArrow = (ctx, { from, to }) => {
  const far = Math.hypot(to[0] - from[0], to[1] - from[1]);
  const [ux, uy] = [(to[0] - from[0]) / far, (to[1] - from[1]) / far];
  const [bx, by] = [to[0] - ux * HEAD, to[1] - uy * HEAD];
  ctx.strokeStyle = C.ink;
  ctx.fillStyle = C.ink;
  ctx.lineWidth = 1.1;
  ctx.beginPath();
  ctx.moveTo(...from);
  ctx.lineTo(bx, by);
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(...to);
  ctx.lineTo(bx - uy * 2, by + ux * 2);
  ctx.lineTo(bx + uy * 2, by - ux * 2);
  ctx.fill();
  ctx.fillStyle = C.panel;
  ctx.lineWidth = 0.9;
  ctx.fillRect(from[0] - 1.5, from[1] - 1.5, 3, 3);
  ctx.strokeRect(from[0] - 1.5, from[1] - 1.5, 3, 3);
};

export const drawCourt = (ctx, x, y, width, { spots, base = spots, ball = null, reach = null, showRole = false, size = 9.3, arrows = false }) => {
  const names = namesFor(spots, showRole, size);
  const marks = markArrows(base, names);
  ctx.save();
  ctx.translate(x, y);
  ctx.scale(width / 100, width / 100);
  ctx.fillStyle = "#FAFBFC";
  ctx.fillRect(0, 0, 100, 100);
  ctx.strokeStyle = C.edge;
  ctx.lineWidth = 0.6;
  ctx.strokeRect(0, 0, 100, 100);
  if (reach) {
    ctx.save();
    ctx.beginPath();
    ctx.rect(0, 0, 100, 100);
    ctx.clip();
    ctx.globalAlpha = 0.2;
    ctx.fillStyle = SOFT_EDGE;
    spots.filter((s) => s.xy[1] > NET_TOUCH && reach(s)).forEach((s) => {
      ctx.beginPath();
      ctx.arc(s.xy[0] * 100, s.xy[1] * 100, reach(s), 0, Math.PI * 2);
      ctx.fill();
    });
    ctx.restore();
  }
  ctx.save();
  ctx.setLineDash([2, 1.6]);
  ctx.strokeStyle = C.edge;
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.moveTo(0, 33.3);
  ctx.lineTo(100, 33.3);
  ctx.stroke();
  ctx.restore();
  ctx.fillStyle = C.ink;
  ctx.fillRect(0, 0, 100, 2.2);
  if (ball) {
    const at = BALL_X[ball] * 100;
    ctx.fillStyle = ACCENT;
    ctx.beginPath();
    ctx.moveTo(at - 4, -7.5);
    ctx.lineTo(at + 4, -7.5);
    ctx.lineTo(at, -1.5);
    ctx.fill();
  }
  ctx.fillStyle = MARK;
  names.filter((p) => marks.moved.includes(p.s.pos)).forEach((p) => ctx.fillRect(p.x - p.w / 2 - 0.6, p.y - p.h / 2 - 0.2, p.w + 1.2, p.h + 0.4));
  if (arrows) marks.arrows.forEach((a) => drawArrow(ctx, a));
  names.forEach((p) => write(ctx, p.text, p.x, p.y + p.font * 0.36, {
    size: p.font, align: "center", weight: p.s.lib || marks.moved.includes(p.s.pos) ? 700 : 400,
    color: p.s.lib ? ACCENT : !showRole && p.s.e && p.s.e.placeholder ? C.muted : C.ink,
  }));
  ctx.restore();
};

const wrap = (ctx, text, width, size) => {
  ctx.font = `400 ${size}px ${FONT}`;
  return [...text].reduce((rows, ch) => {
    const last = rows[rows.length - 1];
    if (last && ctx.measureText(last + ch).width > width) return [...rows, ch];
    return [...rows.slice(0, -1), (last || "") + ch];
  }, []);
};

export const drawSheet = ({ title, scene, form, base, ball = null, reach = null, showRole = false }) => {
  const W = 390;
  const PAD = 16;
  const GAP = 14;
  const CW = (W - PAD * 2 - GAP) / 2;
  const unit = CW / 100;
  const label = (s) => { const t = nameOfSpot(s, showRole, ROLE_ABBR); return /^\d+$/.test(t) ? `${t} 號` : t; };
  const cv = document.createElement("canvas");
  const ctx = cv.getContext("2d");
  const cells = ROUNDS.map((r) => {
    const now = form(r, scene);
    const old = base(r, scene);
    if (!now.ok || !old.ok) return { r, reason: now.reason || old.reason, notes: [], moved: false };
    const names = namesFor(now.spots, showRole, SIZE);
    const { moved, hidden } = markArrows(old.spots, names);
    return {
      r, spots: now.spots, base: old.spots, moved: moved.length > 0, out: names.some((p) => p.out) || old.spots.some((s) => s.xy[1] > 1),
      notes: moveNotes(scene, old.spots, now.spots, label, hidden).flatMap((n) => wrap(ctx, n.text, CW, 14).map((text) => ({ text, bad: n.bad }))),
    };
  });
  const top = ball ? 9 * unit : 0;
  const rows = [0, 2, 4].map((i) => {
    const pair = cells.slice(i, i + 2);
    const low = pair.some((c) => c.out) ? 13 * unit : 0;
    return { pair, low, height: 24 + top + CW + low + Math.max(...pair.map((c) => c.notes.length)) * 20 + 16 };
  });
  const anyMoved = cells.some((c) => c.moved);
  const headRows = wrap(ctx, title, W - PAD * 2, 19);
  const headH = PAD + headRows.length * 25 + (anyMoved ? 24 : 0) + 8;
  const H = headH + rows.reduce((n, x) => n + x.height, 0) + 4;
  const S = 3;
  cv.width = W * S;
  cv.height = Math.ceil(H * S);
  ctx.scale(S, S);
  ctx.textBaseline = "alphabetic";
  ctx.fillStyle = C.panel;
  ctx.fillRect(0, 0, W, H);
  headRows.forEach((t, i) => write(ctx, t, PAD, PAD + 18 + i * 25, { size: 18, weight: 700 }));
  if (anyMoved) write(ctx, "黃底是移動過的人，箭頭從原本的位置出發。", PAD, PAD + headRows.length * 25 + 14, { size: 14, color: C.muted });
  let y = headH;
  rows.forEach(({ pair, low, height }) => {
    pair.forEach((c, i) => {
      const x = PAD + i * (CW + GAP);
      write(ctx, `第 ${c.r + 1} 輪`, x, y + 15, { size: 15, weight: 700 });
      const courtY = y + 24 + top;
      if (!c.spots) {
        ctx.strokeStyle = C.edge;
        ctx.lineWidth = 1;
        ctx.strokeRect(x, courtY, CW, CW);
        wrap(ctx, c.reason || "", CW - 16, 14).forEach((t, n) => write(ctx, t, x + CW / 2, courtY + CW / 2 + n * 20, { size: 14, color: C.muted, align: "center" }));
        return;
      }
      drawCourt(ctx, x, courtY, CW, { spots: c.spots, base: c.base, ball, reach, showRole, size: SIZE, arrows: true });
      c.notes.forEach((n, k) => write(ctx, n.text, x, courtY + CW + low + 18 + k * 20, { size: 14, color: n.bad ? C.red : C.ink }));
    });
    y += height;
  });
  return cv.toDataURL("image/png");
};
