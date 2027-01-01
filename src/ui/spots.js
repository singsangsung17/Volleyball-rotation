const wide = (ch) => (ch.charCodeAt(0) > 255 ? 1 : 0.6);
const widthOf = (text) => [...String(text)].reduce((n, ch) => n + wide(ch), 0);

export const placeNames = (list, size, role = false) => {
  const out = list.map((p) => {
    const font = Math.min(size, (size * 3.2) / Math.max(widthOf(p.text), 1));
    return { ...p, font, w: Math.max(widthOf(p.text) * font, role ? size * 1.9 : 0) + size * 0.25, h: size * (role ? 1.95 : 1.2), x: p.xy[0] * 100, y: p.xy[1] * 100, out: p.xy[1] > 1 };
  });
  const keep = (p) => {
    p.x = Math.min(99 - p.w / 2, Math.max(1 + p.w / 2, p.x));
    p.y = p.out ? 101 + p.h / 2 : Math.min(99 - p.h / 2, Math.max(3 + p.h / 2, p.y));
  };
  out.forEach(keep);
  for (let k = 0; k < 120; k += 1) {
    let moved = false;
    out.forEach((a, i) => out.slice(i + 1).forEach((b) => {
      const dx = (a.w + b.w) / 2 - Math.abs(a.x - b.x);
      const dy = (a.h + b.h) / 2 - Math.abs(a.y - b.y);
      if (dx <= 0.05 || dy <= 0.05 || a.out !== b.out) return;
      const up = a.y <= b.y ? -1 : 1;
      a.y += (up * dy) / 2;
      b.y -= (up * dy) / 2;
      moved = true;
    }));
    out.forEach(keep);
    if (!moved) break;
  }
  return out;
};
export const nameOfSpot = (s, byRole, abbr) => {
  if (byRole) return s.lib ? "自" : s.tag || abbr[s.e.role] || "？";
  return s.lib ? s.libName || "自由" : s.e.name || s.tag || abbr[s.e.role] || "？";
};
export const roleOfSpot = (s) => (s.lib ? "自由" : (s.e || {}).role || "");
