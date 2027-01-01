import { movesOf } from "../domain/rotation/moves.js";

const SHORTEST = 6;
export const HEAD = 4;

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
