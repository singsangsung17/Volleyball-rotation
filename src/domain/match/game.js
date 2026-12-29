import { uid } from "../team/team.js";
import { videoProblem } from "./video.js";

export const GAME_KINDS = ["練習賽", "友誼賽", "正式比賽"];
export const BEST_OF = [3, 5, 1];
export const BEST_LABEL = { 1: "只打一局", 3: "三局兩勝", 5: "五局三勝" };

const pad = (n) => String(n).padStart(2, "0");
export const dateOf = (ms = Date.now()) => {
  const d = new Date(ms);
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
};

export const newGame = (teamId, { name, date, opponent = "", kind = "", bestOf = 3, video = "" }) => ({
  id: uid("gm"), teamId, name: name.trim(), date, opponent: opponent.trim(), kind, bestOf,
  ...(video.trim() ? { video: video.trim() } : {}),
});

export const videoFor = (game, setNo) => (game.videos || {})[setNo] || game.video || "";

export const gameProblem = ({ name, date, video }) => {
  if (!name || !name.trim()) return "請填比賽名稱";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date || "")) return "請選比賽日期";
  return videoProblem(video);
};

export const setsOf = (sets, gameId) =>
  sets.map((x, i) => ({ ...x, _i: i })).filter((x) => x.gameId === gameId).sort((a, b) => (a.setNo || 0) - (b.setNo || 0) || a._i - b._i);

export const countedSets = (sets) => {
  const best = new Map();
  const keyOf = (x) => JSON.stringify([x.teamId, x.gameId, x.setNo, x.squad || 0]);
  sets.forEach((x) => {
    if (!x.gameId || !x.setNo) return;
    const had = best.get(keyOf(x));
    if (!had || (x.rallies || []).length > (had.rallies || []).length
      || ((x.rallies || []).length === (had.rallies || []).length && (x.startedAt || 0) < (had.startedAt || 0))) best.set(keyOf(x), x);
  });
  return sets.filter((x) => !x.gameId || !x.setNo || best.get(keyOf(x)) === x);
};

export const nextSetNo = (sets, gameId) =>
  sets.reduce((m, x) => (x.gameId === gameId ? Math.max(m, x.setNo || 0) : m), 0) + 1;

export const targetOf = (bestOf, setNo) => (bestOf > 1 && setNo >= bestOf ? 15 : 25);

export const setProblem = (game, sets, setNo) => {
  if (!Number.isInteger(setNo) || setNo < 1) return "請填第幾局";
  if (setNo > game.bestOf) return `這場是${BEST_LABEL[game.bestOf]}，沒有第 ${setNo} 局`;
  if (sets.some((x) => x.gameId === game.id && x.setNo === setNo)) return `第 ${setNo} 局已經記過了`;
  return null;
};

export const gameScore = (sets, gameId) => {
  let us = 0, them = 0;
  const all = countedSets(setsOf(sets, gameId));
  const first = all.every((x) => x.squad) ? Math.min(...all.map((x) => x.squad)) : 0;
  all.filter((x) => (x.squad || 0) === first).forEach((x) => { if (x.us > x.them) us += 1; else if (x.them > x.us) them += 1; });
  return { us, them };
};

export const gamesFromSets = (sets, match, activeId) => {
  const games = [];
  const byKey = new Map();
  const place = (teamId, name, ms) => {
    const date = dateOf(ms || 0);
    const key = JSON.stringify([teamId, name, date]);
    if (!byKey.has(key)) {
      const game = { id: `gm-old-${games.length + 1}`, teamId, name: name || date, date, opponent: "", kind: "", bestOf: 5 };
      byKey.set(key, { game, n: 0 });
      games.push(game);
    }
    const hit = byKey.get(key);
    hit.n += 1;
    hit.game.bestOf = hit.n > 5 ? hit.n : 5;
    return { gameId: hit.game.id, setNo: hit.n };
  };
  const nextSets = (sets || []).map((x) => ({
    ...x, ...place(x.teamId || null, x.name || "", x.startedAt || x.at), input: "draw",
  }));
  const nextMatch = match
    ? { ...match, teamId: activeId || null, ...place(activeId || null, match.name || "", match.startedAt), input: "draw", target: 25 }
    : null;
  return { games, sets: nextSets, match: nextMatch };
};
