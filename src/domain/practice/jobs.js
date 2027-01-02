export const WHATS = [["all", "記分"], ["score", "只記比分"], ["recv", "記接發"], ["atk", "記攻擊"], ["blk", "記攔網"]];
export const SERVE_TEXT = "記發球";
export const whatText = (k) => (k === "serve" ? SERVE_TEXT : (WHATS.find(([x]) => x === k) || WHATS[0])[1]);

export const jobsOf = (practice, date) => (practice.days[date] || {}).jobs || {};
export const setJob = (practice, date, id, job) => {
  const day = { teams: [], record: {}, ...(practice.days[date] || {}) };
  const jobs = { ...(day.jobs || {}) };
  const record = { ...day.record };
  if (job) jobs[id] = job;
  else { delete jobs[id]; delete record[id]; }
  return { ...practice, days: { ...practice.days, [date]: { ...day, record, jobs } } };
};

export const helpText = (x) => (x.do === "form" ? `幫第 ${x.team + 1} 隊練陣型` : `在旁邊練球${x.note ? `，${x.note}` : ""}`);

export const isWaiting = (r) => !r.what && !r.note;

export const spotOf = (e, lineup = {}) => (e.id && lineup.liberoId === e.id ? "自由" : ((lineup.who || {})[e.id] || {}).role || e.role || e.wish1 || "");
export const spotsOf = (t, roster) => {
  const court = t.lineup.court || [];
  const set = court.length > 0 && court.every(Boolean);
  const ids = set ? [...court, ...(t.lineup.liberoId && !court.includes(t.lineup.liberoId) ? [t.lineup.liberoId] : [])] : t.ids;
  return ids.map((id) => roster.find((e) => e.id === id)).filter(Boolean).map((e) => ({ id: e.id, name: e.name, spot: spotOf(e, t.lineup) }));
};
export const partnerOf = (t, roster, id) => {
  const spots = spotsOf(t, roster);
  const spot = (spots.find((x) => x.id === id) || {}).spot;
  const at = (t.lineup.court || []).indexOf(id);
  const across = at >= 0 ? spots.find((x) => x.id === t.lineup.court[(at + 3) % 6]) : null;
  const other = across && across.spot === spot ? across : spot && spots.find((x) => x.id !== id && x.spot === spot);
  return other ? other.id : id;
};

export const jobTrouble = (job, teams, nameOf) => {
  if (job.team === undefined) return "";
  const t = teams[job.team];
  if (!t || !t.ids.length) return `第 ${job.team + 1} 隊沒有了，要重選。`;
  if (!job.who) return "";
  const gone = [job.who, job.sub].find((id) => id && !t.ids.includes(id));
  return gone ? `${nameOf(gone) || "這個人"}不在第 ${job.team + 1} 隊了，要重選。` : "";
};
