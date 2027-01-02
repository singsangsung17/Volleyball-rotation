import { dayText } from "./practice.js";
import { recordersOf, slotTeam } from "./picks.js";
import { whatText } from "./jobs.js";

const top = (list) => list.reduce((n, x) => Math.max(n, x.setNo || 0), 0);

export const keeperOf = ({ pub, sets, lives, personOf }) => {
  const phase = lives.length ? "on" : sets.length ? "done" : "before";
  const main = (list) => list.filter((x) => !x.part);
  const setNo = top(main(lives)) || top(lives) || top(main(sets)) || top(sets);
  const noIn = (team) => {
    const here = (list) => list.filter((x) => team === undefined || !x.squad || x.squad === team + 1);
    return top(main(here(lives))) || top(here(lives)) || top(main(here(sets))) || top(here(sets));
  };
  const rows = recordersOf(pub).map((r) => {
    const by = personOf(r.id);
    const team = pub.teams.length > 2 ? undefined : r.team;
    const live = by && lives.find((x) => x.by === by);
    const saved = by && !live && sets.find((x) => x.by === by && x.setNo === noIn(team));
    return { r, by, live: live || null, saved: saved || null, state: !by ? "nolink" : live ? "on" : saved ? "saved" : "none" };
  });
  const others = lives.filter((x) => !rows.some((y) => y.by === x.by));
  const scores = main(sets).filter((x) => x.setNo === noIn(x.squad ? x.squad - 1 : undefined));
  return { phase, setNo, rows, others, scores };
};

export const recordText = (pub, date, nameOf) => {
  const n = pub.teams.length;
  return `${dayText(date)}記錄：${recordersOf(pub).map((r) => `${nameOf(r.id)}記${n > 1 ? slotTeam(r, n) : ""}${r.what ? whatText(r.what).replace(/^每一球都記$/, "每一球").replace(/^只記/, n > 1 ? "的" : "") : r.note}`).join("，")}。`;
};
