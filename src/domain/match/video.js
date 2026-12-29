const parse = (text) => {
  const raw = (text || "").trim();
  if (!raw) return null;
  try {
    return new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
  } catch {
    return null;
  }
};

export const videoIdOf = (text) => {
  const url = parse(text);
  if (!url) return null;
  const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
  const parts = url.pathname.split("/").filter(Boolean);
  let id = null;
  if (host === "youtu.be") id = parts[0];
  else if (host === "youtube.com" || host === "youtube-nocookie.com") {
    id = ["live", "shorts", "embed"].includes(parts[0]) ? parts[1] : url.searchParams.get("v");
  }
  return id && /^[\w-]{11}$/.test(id) ? id : null;
};

export const startOf = (text) => {
  const url = parse(text);
  const m = /^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s?)?$/.exec((url && (url.searchParams.get("t") || url.searchParams.get("start"))) || "");
  return m ? Number(m[1] || 0) * 3600 + Number(m[2] || 0) * 60 + Number(m[3] || 0) : 0;
};

export const videoProblem = (text) =>
  ((text || "").trim() && !videoIdOf(text) ? "看不懂這個影片連結，請貼 YouTube 的連結，或先空著" : null);

export const stampClip = (m, before, now) => {
  if (!now || m.rallies.length <= before) return m;
  return { ...m, rallies: m.rallies.map((ra, i) => (i === m.rallies.length - 1 ? { ...ra, ...now } : ra)) };
};

export const resumeAt = (rallies, text) => {
  const clip = videoIdOf(text);
  const last = rallies.filter((ra) => ra.clip === clip && Number.isFinite(ra.sec)).slice(-1)[0];
  return last ? last.sec : startOf(text);
};

const REPLAY_BACK = 15;
const DRIFT = 1.5;
const timed = (ra) => Number.isFinite(ra.sec) && !!ra.clip;
const gapOf = (ra) => ra.at / 1000 - ra.sec;

export const canAlign = (x) => {
  if (!x.rallies.some((ra) => ra.at)) return false;
  const gaps = x.rallies.filter((ra) => timed(ra) && ra.at).map(gapOf);
  return gaps.every((g) => Math.abs(g - gaps[0]) <= DRIFT);
};
export const isAligned = (x, clip) => x.rallies.some((ra) => timed(ra) && ra.clip === clip);

const placeAt = (rallies, clip, gap, length) => rallies.map((ra) => {
  const sec = ra.at ? Math.round((ra.at / 1000 - gap) * 10) / 10 : -1;
  const next = { ...ra };
  delete next.clip;
  delete next.sec;
  return sec >= 0 && (!length || sec <= length) ? { ...next, clip, sec } : next;
});

export const alignSets = (sets, { idx, ri, clip, sec, length }, urlOf, may = () => true) => {
  const base = sets[idx];
  const gap = base.rallies[ri].at / 1000 - sec;
  return sets.map((x, i) => {
    const same = x.gameId === base.gameId && x.teamId === base.teamId && videoIdOf(urlOf(x)) === clip && may(x);
    if (i !== idx && (!same || !canAlign(x) || x.rallies.some(timed))) return x;
    return { ...x, rallies: placeAt(x.rallies, clip, gap, length) };
  });
};

export const replayFrom = (rallies, i) => {
  const ra = rallies[i];
  if (!timed(ra)) return null;
  const before = rallies[i - 1];
  const floor = before && timed(before) && before.clip === ra.clip && before.sec < ra.sec ? before.sec : 0;
  return Math.max(0, floor, ra.sec - REPLAY_BACK);
};
