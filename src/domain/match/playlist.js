import { newGame, dateOf } from "./game.js";
import { videoIdOf } from "./video.js";

const NUM = { 一: 1, 二: 2, 三: 3, 四: 4, 五: 5 };
const JUNK = /[一三五135]\s*局\s*[一二兩三123]\s*勝|準決賽|冠軍賽|季軍賽|小組賽|循環賽|練習賽|友誼賽|排球賽|預賽|複賽|決賽|八強|四強|全場|完整|錄影|影片|直播|精華|比賽|男排|女排|男子組?|女子組?|排球|1080p|720p/gi;
const CUP = /[^\s\d|/()[\]【】「」_,、-]*?(?:盃|杯|聯賽|大專賽)/g;
const EDGE = /^[\s\-–—_.:~]+|[\s\-–—_.:~]+$/g;

export const listIdOf = (text) => {
  const raw = (text || "").trim();
  if (!raw) return null;
  try {
    const url = new URL(/^https?:\/\//i.test(raw) ? raw : `https://${raw}`);
    const host = url.hostname.toLowerCase().replace(/^(www|m|music)\./, "");
    const id = ["youtube.com", "youtu.be"].includes(host) ? url.searchParams.get("list") : null;
    return id && /^[\w-]{10,}$/.test(id) ? id : null;
  } catch {
    return null;
  }
};

const real = (y, m, d) => {
  const at = new Date(y, m - 1, d);
  return at.getFullYear() === y && at.getMonth() === m - 1 && at.getDate() === d ? dateOf(at.getTime()) : null;
};
const nearYear = (m, d, today) => {
  const y = Number(today.slice(0, 4));
  const day = real(y, m, d);
  return day && day > today ? real(y - 1, m, d) : day || real(y - 1, m, d);
};
const era = (y) => (y < 1000 ? y + 1911 : y);
const DATES = [
  [/(^|\D)(20\d{2}|1\d{2})\s*[-/.年]\s*(\d{1,2})\s*[-/.月]\s*(\d{1,2})日?(?!\d)/, (m) => real(era(+m[2]), +m[3], +m[4])],
  [/(^|\D)(20\d{2}|1\d{2})(\d{2})(\d{2})(?!\d)/, (m) => real(era(+m[2]), +m[3], +m[4])],
  [/(^|\D)(2\d)(\d{2})(\d{2})(?!\d)/, (m) => real(2000 + +m[2], +m[3], +m[4])],
  [/(^|\D)(\d{1,2})\s*[/月]\s*(\d{1,2})日?(?!\d)/, (m, today) => nearYear(+m[2], +m[3], today)],
  [/(^|\D)(\d{2})[-.]?(\d{2})(?!\d)/, (m, today) => nearYear(+m[2], +m[3], today)],
];
const takeDate = (text, today) => {
  for (const [re, read] of DATES) {
    const m = re.exec(text);
    const date = m && read(m, today);
    if (date) return { date, rest: text.replace(m[0], `${m[1]} `) };
  }
  return { date: "", rest: text };
};

const SETS = [
  /第\s*([一二三四五1-5])\s*[局盤]()/,
  /(?:^|[^a-z])(?:set|game|g)\s*[.#-]?\s*([1-5])(?!\d)/i,
  /(?:^|\D)([1-5])\s*局(?!\s*[\d一二兩三]\s*勝)/,
];
const takeSet = (text) => {
  for (const re of SETS) {
    const m = re.exec(text);
    if (m) return { setNo: NUM[m[1]] || Number(m[1]), rest: text.replace(m[0], " ") };
  }
  return { setNo: null, rest: text };
};

const tidy = (text) => {
  const plain = text.replace(JUNK, " ").replace(/\s+/g, " ").replace(EDGE, "");
  return plain || text.replace(/\s+/g, " ").replace(EDGE, "");
};
const pieces = (text) => text.split(/[|/()[\]【】「」_,、#]+/).map((x) => x.replace(EDGE, "")).filter(Boolean);
const isUs = (side, team) => {
  const [a, b] = [side, team].map((x) => tidy(x || "").toLowerCase());
  return a.length > 1 && b.length > 1 && (a.includes(b) || b.includes(a));
};

const readTitle = (title, { today, cup }) => {
  const full = (title || "").normalize("NFKC");
  const day = takeDate(full, today);
  const set = takeSet(day.rest);
  let rest = set.rest.replace(/\d{1,2}\s*[:比]\s*\d{1,2}/g, " ");
  const known = (cup || "").normalize("NFKC").trim();
  if (known) rest = rest.replace(known, " ");
  for (const c of known.match(CUP) || []) rest = rest.replace(c, " ");
  const sides = rest.replace(/(^|[^a-z])v\.?s\.?(?=[^a-z]|$)/gi, "$1對").split(/對戰|對上|對/);
  const dropCup = (x) => (tidy(x.replace(CUP, " ")) ? x.replace(CUP, " ") : x);
  if (sides.length > 1) {
    const left = pieces(dropCup(sides[0]));
    const right = pieces(dropCup(sides[1]));
    return { date: day.date, setNo: set.setNo, left: tidy(left[left.length - 1] || ""), right: tidy(right[0] || "") };
  }
  return { date: day.date, setNo: set.setNo, words: rest.replace(CUP, " ").replace(JUNK, " ").split(/[\s|/()[\]【】「」_,、#-]+/).filter((w) => w && !/^\d+$/.test(w)) };
};

export const readList = (videos, { cup = "", team = "", today = dateOf(), games = [] } = {}) => {
  const seen = new Set(games.flatMap((g) => [g.video, ...Object.values(g.videos || {})]).map(videoIdOf).filter(Boolean));
  const read = videos.map((v) => readTitle(v.title, { today, cup }));
  const pairs = read.filter((r) => !r.words && r.left && r.right);
  const one = (k) => new Set(pairs.map((r) => r[k])).size === 1;
  const usOnRight = pairs.length > 1 && one("right") && !one("left");
  const opponentOf = (r) => {
    if (r.words) {
      const others = r.words.filter((w) => !isUs(w, team));
      return others.length === 1 ? others[0] : "";
    }
    if (isUs(r.right, team)) return r.left;
    if (isUs(r.left, team)) return r.right;
    return usOnRight ? r.left : r.right || r.left;
  };
  const cupDate = takeDate((cup || "").normalize("NFKC"), today).date;
  return videos.map((v, i) => ({
    clip: v.clip, title: v.title || "", on: !seen.has(v.clip), old: seen.has(v.clip),
    date: read[i].date || cupDate, setNo: read[i].setNo, opponent: opponentOf(read[i]),
  }));
};

const keyOf = (r) => JSON.stringify([r.date, r.opponent.trim()]);
export const listProblems = (rows) => {
  const used = new Map();
  rows.forEach((r) => { if (r.on && r.date) { const k = `${keyOf(r)}${r.setNo || 0}`; used.set(k, (used.get(k) || 0) + 1); } });
  return rows.map((r) => {
    if (!r.on) return null;
    if (!r.date) return "認不出日期，請填日期";
    if (used.get(`${keyOf(r)}${r.setNo || 0}`) > 1) return r.setNo ? `同一場有兩支第 ${r.setNo} 局` : "同一場有兩支沒有寫第幾局";
    return null;
  });
};

export const addList = (games, teamId, name, rows) => {
  const next = [...games];
  let made = 0, filled = 0;
  const groups = new Map();
  rows.filter((r) => r.on).forEach((r) => groups.set(keyOf(r), [...(groups.get(keyOf(r)) || []), r]));
  [...groups.values()].sort((a, b) => (a[0].date < b[0].date ? -1 : a[0].date > b[0].date ? 1 : 0)).forEach((list) => {
    const { date, opponent } = list[0];
    let at = next.findIndex((g) => g.teamId === teamId && g.name === name.trim() && g.date === date && (g.opponent || "") === opponent.trim());
    if (at < 0) {
      next.push(newGame(teamId, { name, date, opponent, kind: "正式比賽", bestOf: 3 }));
      at = next.length - 1;
      made += 1;
    } else filled += 1;
    const g = { ...next[at], videos: { ...next[at].videos } };
    list.forEach((r) => {
      const url = `https://youtu.be/${r.clip}`;
      if (r.setNo) g.videos[r.setNo] = url;
      else g.video = url;
    });
    g.bestOf = Math.max(...Object.keys(g.videos).map(Number), 0) > g.bestOf ? 5 : g.bestOf;
    if (!Object.keys(g.videos).length) delete g.videos;
    next[at] = g;
  });
  return { games: next, made, filled };
};
