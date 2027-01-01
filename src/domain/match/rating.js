import { serveOf, receiveOf, spikeRateOf, settingOf, steadyRank } from "./skill.js";

export const STRONG_PR = 80;
export const WEAK_PR = 20;
export const FEW = 5;
const share = (r) => (r.total ? { score: r.part / r.total, n: r.total, short: `${r.pct}%`, text: `${r.pct}%（${r.part}／${r.total}）` } : null);

export const RATED = {
  srv: { by: "有效發球率", of: (id, sets) => share(serveOf(id, sets).good) },
  rcv: { by: "到位率", of: (id, sets) => share(receiveOf(id, sets).good) },
  atk: { by: "打下率（打下的顆數 ÷ 在場的球數，不算發球和攔網得分）", of: (id, sets) => share(spikeRateOf(id, sets)) },
  set: { by: "輪到這個人舉球時，隊友的打下率", of: (id, sets) => share(settingOf(id, sets).kills) },
  std: { by: "能改的顆數，越少越前面" },
};

const scoresOf = (k, roster, sets) => {
  if (k === "std") return steadyRank(roster, sets).map((x) => ({ id: x.id, score: -x.gift, short: `${x.gift} 顆`, text: `能改 ${x.gift} 顆` }));
  return roster.map((e) => ({ id: e.id, ...RATED[k].of(e.id, sets) })).filter((x) => x.score !== undefined);
};

export const rankItem = (k, roster, sets) => {
  if (!RATED[k]) return [];
  const list = scoresOf(k, roster, sets);
  return list.map((x) => {
    const below = list.filter((y) => y.score < x.score).length;
    const same = list.filter((y) => y.score === x.score).length;
    const pr = Math.round(((below + same / 2) / list.length) * 100);
    return { ...x, pr, rank: list.length - below - same + 1, level: pr >= STRONG_PR ? 3 : pr <= WEAK_PR ? 1 : 2 };
  }).sort((a, b) => a.rank - b.rank);
};

export const levelsOf = (roster, sets, least = 0, people = 1) => {
  const out = {};
  Object.keys(RATED).forEach((k) => {
    const list = rankItem(k, roster, sets);
    if (list.length < people) return;
    list.filter((x) => x.n === undefined || x.n >= least).forEach((x) => { (out[x.id] = out[x.id] || {})[k] = x.level; });
  });
  return (id, k) => (out[id] && out[id][k]) || 0;
};
