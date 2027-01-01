export const WEEK = ["日", "一", "二", "三", "四", "五", "六"];
export const EMPTY_PRACTICE = { plan: { week: [], extra: [], off: [] }, leaves: {}, days: {}, pubs: {} };

export const practiceOf = (team) => {
  const p = (team && team.practice) || {};
  return { ...EMPTY_PRACTICE, ...p, plan: { ...EMPTY_PRACTICE.plan, ...(p.plan || {}) } };
};

const ms = (iso) => Date.parse(`${iso}T00:00:00Z`);
export const addDays = (iso, n) => new Date(ms(iso) + n * 86400000).toISOString().slice(0, 10);
export const daysTo = (from, to) => Math.round((ms(to) - ms(from)) / 86400000);
export const weekdayOf = (iso) => new Date(ms(iso)).getUTCDay();
export const dayText = (iso) => `${Number(iso.slice(5, 7))}/${Number(iso.slice(8))}（${WEEK[weekdayOf(iso)]}）`;

export const isPractice = (plan, iso) => !plan.off.includes(iso) && (plan.extra.includes(iso) || plan.week.includes(weekdayOf(iso)));

export const datesBetween = (plan, from, to) => {
  const out = [];
  for (let d = from; d <= to && out.length < 400; d = addDays(d, 1)) if (isPractice(plan, d)) out.push(d);
  return out;
};

export const nextGameOf = (games, teamId, today) => games
  .filter((g) => g.teamId === teamId && g.kind === "正式比賽" && g.date >= today)
  .sort((a, b) => (a.date < b.date ? -1 : a.date > b.date ? 1 : 0))[0] || null;

export const countLeft = (plan, today, gameDate) => datesBetween(plan, today, addDays(gameDate, -1)).length;

export const comingDates = (plan, today, game) => {
  const far = addDays(today, 55);
  return datesBetween(plan, today, game && game.date > far ? addDays(game.date, -1) : far);
};

const without = (list, x) => list.filter((y) => y !== x);
export const toggleWeek = (plan, w) => ({ ...plan, week: plan.week.includes(w) ? without(plan.week, w) : [...plan.week, w].sort() });
export const flipDate = (plan, iso) => {
  const usual = plan.week.includes(weekdayOf(iso));
  if (isPractice(plan, iso)) return { ...plan, extra: without(plan.extra, iso), off: usual ? [...without(plan.off, iso), iso].sort() : without(plan.off, iso) };
  return { ...plan, off: without(plan.off, iso), extra: usual ? without(plan.extra, iso) : [...without(plan.extra, iso), iso].sort() };
};

export const leaveOf = (practice, playerId, iso) => ((practice.leaves[playerId] || {}).dates || {})[iso] || null;
export const setLeave = (practice, playerId, iso, by, back = null) => {
  const had = practice.leaves[playerId] || {};
  const undone = { ...(had.back || {}) };
  if (!by && back) undone[iso] = back; else delete undone[iso];
  const dates = { ...((practice.leaves[playerId] || {}).dates || {}) };
  if (by) dates[iso] = by; else delete dates[iso];
  return { ...practice, leaves: { ...practice.leaves, [playerId]: { dates, ...(Object.keys(undone).length ? { back: undone } : {}) } } };
};
export const awayOn = (practice, roster, iso) => roster.filter((e) => leaveOf(practice, e.id, iso));

export const pastDates = (practice, today) => Object.keys(practice.days)
  .filter((d) => /^\d/.test(d) && d < today && d >= addDays(today, -14)).sort();

export const lastLeave = (practice, roster, iso) => roster
  .map((e) => leaveOf(practice, e.id, iso) || ((practice.leaves[e.id] || {}).back || {})[iso])
  .filter((x) => x && x.at && x.name).sort((a, b) => b.at - a.at)[0] || null;
