import { LATELY, tallyTrend } from "./tally.js";

const FEW = 10;
const STEADY = 30;
const HELPS = 0.3;
const mean = (sum, n) => (n ? sum / n : 0);

export const servingOf = (people, gameOf) => {
  const rows = people.map((e) => {
    const game = gameOf(e.id);
    const { now } = tallyTrend(e, "serve");
    return { id: e.id, game, work: { ok: now.part, n: now.total } };
  });
  const sum = (f) => rows.reduce((n, r) => n + f(r), 0);
  const teamGame = mean(sum((r) => r.game.point - r.game.miss), sum((r) => r.game.total));
  const teamWork = mean(sum((r) => r.work.ok), sum((r) => r.work.n));
  const teamBroke = mean(sum((r) => r.game.broke || 0), sum((r) => r.game.landed || 0));
  const by = Object.fromEntries(rows.map(({ id, game, work }) => {
    const practised = (work.ok + FEW * teamWork) / (work.n + FEW) - teamWork;
    const broke = ((game.broke || 0) + STEADY * teamBroke) / ((game.landed || 0) + STEADY);
    const score = (game.point - game.miss + FEW * (teamGame + practised)) / (game.total + FEW) + HELPS * broke;
    const say = game.total ? `比賽發 ${game.total} 球，得 ${game.point} 分${game.broke ? `、破壞一傳 ${game.broke} 球` : ""}、失誤 ${game.miss} 球`
      : work.n ? `最近 ${LATELY} 次練習發 ${work.n} 球，進 ${work.ok} 球` : null;
    return [id, { score, say }];
  }));
  return { scoreOf: (id) => (by[id] ? by[id].score : 0), sayOf: (id) => (by[id] ? by[id].say : null) };
};
