export const MOVED = 0.03;
const SAME_TRY = 10 * 60 * 1000;
const keyOf = (r, scene, pos) => `${r}:${scene}:${pos}`;
const shotOf = (key) => key.split(":").slice(0, 2).join(":");
const apart = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]);
const without = (map, drop) => Object.fromEntries(Object.entries(map || {}).filter(([k]) => !drop(k)));
const isLive = (t, key) => {
  const had = (t.moved || {})[key];
  return !!had && !!(t.tweaks || {})[key] !== !!had.gone;
};
const inOneTry = (had, by, at) => had.by === by && at - had.at < SAME_TRY;

export const moveSpot = (t, { r, scene, pos, xy, base, by = null, at = Date.now() }) => {
  const key = keyOf(r, scene, pos);
  const cur = (t.tweaks || {})[key];
  const had = isLive(t, key) ? t.moved[key] : null;
  const from = (cur && had && had.from) || base;
  const prev = had && inOneTry(had, by, at) ? had.prev : cur || base;
  return { ...t, tweaks: { ...(t.tweaks || {}), [key]: xy }, moved: { ...(t.moved || {}), [key]: { from, prev, by, at } } };
};

export const resetSpots = (t, { r, scene, base, by = null, at = Date.now(), only = null }) => {
  const keys = Object.keys(base).filter((pos) => !only || only.includes(Number(pos))).map((pos) => [keyOf(r, scene, pos), base[pos]]).filter(([k]) => (t.tweaks || {})[k]);
  const moved = { ...(t.moved || {}) };
  keys.forEach(([k, home]) => {
    const had = isLive(t, k) ? moved[k] : null;
    const prev = had && inOneTry(had, by, at) ? had.prev : t.tweaks[k];
    if (apart(prev, home) < MOVED) delete moved[k];
    else moved[k] = { from: home, prev, by, at, gone: true };
  });
  const gone = new Set(keys.map(([k]) => k));
  const next = { ...t, tweaks: without(t.tweaks, (k) => gone.has(k)), moved };
  const left = Object.keys(next.tweaks).some((k) => shotOf(k) === `${r}:${scene}`);
  return left || !t.why ? next : { ...next, why: without(t.why, (k) => k === `${r}:${scene}`) };
};

export const clearMoves = (t, scene = null) => {
  const drop = (k) => !scene || k.split(":")[1] === scene;
  return { ...t, tweaks: without(t.tweaks, drop), ...(t.moved ? { moved: without(t.moved, drop) } : {}), ...(t.why ? { why: without(t.why, drop) } : {}) };
};

export const setWhy = (t, r, scene, text) => {
  const key = `${r}:${scene}`;
  return { ...t, why: text ? { ...(t.why || {}), [key]: text } : without(t.why, (k) => k === key) };
};

export const startSpots = (t) => Object.fromEntries(Object.keys(t.moved || {}).filter((k) => isLive(t, k) && !t.moved[k].gone).map((k) => [k, t.moved[k].from]));
export const lastMover = (t, r, scene) => Object.keys(t.moved || {}).filter((k) => shotOf(k) === `${r}:${scene}` && isLive(t, k) && !t.moved[k].gone)
  .map((k) => t.moved[k]).sort((a, b) => b.at - a.at)[0] || null;

export const seenId = (x) => `${x.at}:${x.pos || x.key}`;
export const newsOf = (t, me, seen) => (!me ? [] : Object.keys(t.moved || {}).filter((k) => isLive(t, k)).map((key) => {
  const [r, scene, pos] = key.split(":");
  const x = t.moved[key];
  return { ...x, key, r: Number(r), scene, pos: Number(pos), to: x.gone ? x.from : t.tweaks[key], who: (t.court || [])[(Number(pos) - 1 + Number(r)) % 6] };
}).filter((x) => x.by && x.by !== me && !seen.includes(seenId(x)) && apart(x.prev, x.to) >= MOVED));

const SCENE_ORDER = ["serve", "recv", "d3", "d2", "d1"];
export const shotsOf = (news) => {
  const all = {};
  news.forEach((x) => { const k = shotOf(x.key); all[k] = [...(all[k] || []), x]; });
  return Object.values(all).sort((a, b) => SCENE_ORDER.indexOf(a[0].scene) - SCENE_ORDER.indexOf(b[0].scene) || a[0].r - b[0].r);
};

const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
const setsIn = (A) => [
  ...Object.entries(A.recv || {}).flatMap(([m, all]) => Object.entries(all).map(([p, set]) => [`recv.${m}.${p}`, set])),
  ...Object.entries(A.def || {}).flatMap(([mode, vs]) => Object.entries(vs).flatMap(([v, ds]) => Object.entries(ds).map(([d, set]) => [`def.${mode}.${v}.${d}`, set]))),
];
export const logAnchors = (log, old, next, by, at = Date.now()) => {
  const was = Object.fromEntries(setsIn(old));
  const changed = setsIn(next).filter(([k, set]) => was[k] && !same(was[k], set));
  if (!changed.length) return log;
  const out = { ...(log || {}) };
  changed.forEach(([k]) => { out[k] = { prev: out[k] && inOneTry(out[k], by, at) ? out[k].prev : was[k], by, at }; });
  return out;
};
export const anchorNews = (log, anchors, me, seen) => {
  if (!me || !log) return [];
  const now = Object.fromEntries(setsIn(anchors));
  return Object.entries(log).map(([key, x]) => ({ ...x, key, to: now[key] }))
    .filter((x) => x.by && x.by !== me && x.to && !seen.includes(seenId(x)) && Object.keys(x.to).some((p) => x.prev[p] && apart(x.prev[p], x.to[p]) >= MOVED));
};

export const newsLine = (news, sets, nameBy) => {
  const names = (list) => [...new Set(list.map((x) => nameBy(x.by)))].join("、");
  return [
    news.length > 0 && `${names(news)}移動了 ${new Set(news.map((x) => x.who || x.key)).size} 個人`,
    sets.length > 0 && `${names(sets)}改了預設站位`,
  ].filter(Boolean).join("，");
};

export const outwardMoves = (lineup) => {
  const next = { ...lineup };
  delete next.why;
  delete next.moved;
  const from = startSpots(lineup);
  return Object.keys(from).length ? { ...next, moved: Object.fromEntries(Object.entries(from).map(([k, xy]) => [k, { from: xy }])) } : next;
};
