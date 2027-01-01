import { isPart } from "./parts.js";

const NEAR = 15 * 60 * 1000;
export const openRound = ({ gameId, lives, sets, by = () => "", pair = null, now = Date.now() }) => {
  const live = lives.filter((x) => x.gameId === gameId && x.vs && !x.part).map((x) => ({ squad: x.squad, vs: x.vs, id: x.round, first: x.first, who: x.who, on: true }));
  const done = sets.filter((x) => x.gameId === gameId && x.vs && !isPart(x) && (x.rallies || []).length && now - (x.endedAt || x.at || 0) < NEAR)
    .map((x) => ({ squad: x.squad, vs: x.vs, id: x.round, first: x.rallies[0].serving, who: by(x), on: false }));
  const all = [...live, ...done].filter((x) => !pair || (pair.includes(x.squad) && pair.includes(x.vs)));
  const got = (x, n) => all.some((y) => y.id === x.id && y.squad === n);
  const hit = live.filter((x) => all.includes(x)).find((x) => !got(x, x.vs)) || live.find((x) => all.includes(x));
  if (!hit) return null;
  const open = [hit.squad, hit.vs].filter((n) => !got(hit, n)).map((n) => n - 1);
  return { id: hit.id, a: hit.squad - 1, b: hit.vs - 1, aServes: !!hit.first, who: hit.who, open };
};

export const startOf = (squad, n, find) => {
  if (!squad || n < 2) return null;
  const vs = squad.vs !== undefined ? squad.vs : n === 2 ? 1 - squad.i : null;
  if (vs === null) return { again: !!squad.ended };
  const round = find([squad.i + 1, vs + 1]);
  const fresh = round && (round.open.includes(squad.i) || (squad.what && squad.what !== "all")) ? round : null;
  return {
    vs: vs + 1, round: squad.round || (fresh ? fresh.id : null), who: fresh ? fresh.who : null,
    serve: squad.serve !== undefined ? squad.serve : fresh ? (fresh.a === squad.i ? fresh.aServes : !fresh.aServes) : null,
  };
};
