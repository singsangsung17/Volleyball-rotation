export const TALLY_ITEMS = [["serve", "發球", "發進"], ["receive", "接發", "到位"]];
export const BALLS = [10, 15, 20];
export const LATELY = 3;

export const tallyOf = (e, date, key) => ((((e && e.tally) || {})[date] || {})[key]) || null;
export const putTally = (roster, id, date, key, value) => roster.map((e) => {
  if (e.id !== id) return e;
  const all = { ...(e.tally || {}) };
  const day = { ...(all[date] || {}) };
  if (value) day[key] = value; else delete day[key];
  if (Object.keys(day).length) all[date] = day; else delete all[date];
  const next = { ...e, tally: all };
  if (!Object.keys(all).length) delete next.tally;
  return next;
});
export const ballsOn = (roster, date, key) => (roster.map((e) => tallyOf(e, date, key)).find(Boolean) || { n: BALLS[0] }).n;
export const setBalls = (roster, date, key, n) => roster.map((e) => {
  const had = tallyOf(e, date, key);
  return had ? { ...e, tally: { ...e.tally, [date]: { ...e.tally[date], [key]: { ...had, n } } } } : e;
});
export const mostOn = (roster, date, key) => Math.max(0, ...roster.map((e) => (tallyOf(e, date, key) || { ok: 0 }).ok));
export const countOn = (roster, date, key) => roster.filter((e) => tallyOf(e, date, key)).length;

const rate = (list) => {
  const part = list.reduce((a, x) => a + x.ok, 0);
  const total = list.reduce((a, x) => a + x.n, 0);
  return { part, total, pct: total ? Math.round((part / total) * 100) : null };
};
export const tallyTrend = (e, key) => {
  const dots = Object.keys((e && e.tally) || {}).sort().map((date) => [date, tallyOf(e, date, key)]).filter(([, x]) => x)
    .map(([date, x]) => ({ date, ok: x.ok, n: x.n, pct: rate([x]).pct }));
  return { dots, now: rate(dots.slice(-LATELY)), before: rate(dots.slice(0, -LATELY)), enough: dots.length >= LATELY * 2 };
};
