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
