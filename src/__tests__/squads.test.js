import { describe, it, expect } from "vitest";
import { fillSquads, leaveSquad, moveSquad, publish, putInSquad, pubState, pubText, reuseLast, setCount, squadsOn, toggleSquad, patchSquad } from "../domain/practice/squads.js";
import { practiceOf, setLeave } from "../domain/practice/practice.js";
import { countedSets, gameScore } from "../domain/match/game.js";
import { squadLineup, wearLineup } from "../data/shareItems.js";
import { newTeam, newPlayer } from "../domain/team/team.js";

const D = "2027-01-02";
const roster = ["甲", "乙", "丙", "丁"].map((name, i) => newPlayer({ id: `p${i + 1}`, name }));
const team = { ...newTeam("隊"), id: "t", roster, court: ["p1", "p2", "p3", null, null, null], liberoId: "p4" };
const made = () => {
  let p = setCount(practiceOf(team), D, 2, squadLineup(team));
  p = toggleSquad(toggleSquad(p, D, 0, "p1"), D, 0, "p2");
  return toggleSquad(p, D, 1, "p3");
};
describe("分隊", () => {
  it("只留這一隊的人在場上；沒分到的是記錄；可以支援兩隊", () => {
    const x = squadsOn(made(), roster, D);
    expect(x.teams.map((t) => t.lineup.court.slice(0, 3))).toEqual([["p1", "p2", null], [null, null, "p3"]]);
    expect(x.teams[0].lineup.liberoId).toBe(null);
    expect(x.record).toEqual([{ id: "p4", note: "" }]);
    expect(squadsOn(toggleSquad(made(), D, 1, "p1"), roster, D).teams.map((t) => t.ids)).toEqual([["p1", "p2"], ["p3", "p1"]]);
  });
  it("排好才請假：空出那一格，發布的要再發一次；改回會來就回到原位", () => {
    const p = publish(made(), roster, D, 1);
    expect(pubState(p, roster, D)).toBe("same");
    const q = setLeave(p, "p1", D, { id: "m" });
    expect(squadsOn(q, roster, D).teams[0]).toMatchObject({ ids: ["p2"], away: ["p1"] });
    expect(pubState(q, roster, D)).toBe("changed");
    expect(q.pubs[D].teams[0].lineup.court[0]).toBe("p1");
    expect(pubState(setLeave(q, "p1", D, null), roster, D)).toBe("same");
    expect(publish(q, roster, D, 5).pubs[D]).toMatchObject({ first: 1, at: 5 });
  });
  it("少分一隊再改回來，排好的還在；可以照上次的", () => {
    const p = made();
    expect(squadsOn(setCount(setCount(p, D, 1, {}), D, 2, {}), roster, D).teams[1].ids).toEqual(["p3"]);
    expect(squadsOn(reuseLast(p, "2027-01-05"), roster, "2027-01-05").teams.map((t) => t.ids)).toEqual([["p1", "p2"], ["p3"]]);
  });
  it("貼到群組的文字", () => {
    const q = patchSquad(made(), D, 0, { note: "先喊再動" });
    const p = { ...q, days: { ...q.days, [D]: { ...q.days[D], record: { p4: "記第 1 隊" } } } };
    expect(pubText(publish(p, roster, D, 1).pubs[D], D, roster)).toBe("1/2（六）練習\n\n第 1 隊：甲、乙\n提醒：先喊再動\n\n第 2 隊：丙\n\n記錄：丁（記第 1 隊）");
  });
  it("各隊的陣容不含定點和隊名，穿回去不動名單", () => {
    const l = squadLineup(team);
    expect([l.anchors, l.name, l.practice]).toEqual([undefined, undefined, undefined]);
    expect(wearLineup(team, { ...l, anchors: team.anchors, name: team.name }).roster.map((e) => e.id)).toEqual(["p1", "p2", "p3", "p4"]);
  });
});
describe("兩隊各記一份", () => {
  const rec = (squad, us, them, n = 30) => ({ teamId: "t", gameId: "g", setNo: 1, squad, us, them, startedAt: squad, rallies: Array(n).fill({}) });
  it("兩份都算數據，局數只看第 1 隊；同一隊記兩份還是只算一份", () => {
    expect(countedSets([rec(1, 23, 25), rec(2, 25, 23)])).toHaveLength(2);
    expect(countedSets([rec(1, 23, 25), rec(1, 20, 25, 10)])).toHaveLength(1);
    expect(gameScore([rec(1, 23, 25), rec(2, 25, 23)], "g")).toEqual({ us: 0, them: 1 });
  });
});

describe("分隊一次分好", () => {
  const spots = ["舉球", "舉球", "大砲", "大砲", "大砲", "攔中", "攔中", "攔中", "攔中", "", "", "", "", ""];
  const many = spots.map((role, i) => ({ id: `q${i}`, name: `人${i}`, role }));
  const base = (n) => setCount(practiceOf({}), D, n, { court: [] });
  const ids = (p) => squadsOn(p, many, D).teams.map((t) => t.ids);
  it("每個人都分到一隊，人數最多差一個，同位置分開", () => {
    for (const n of [1, 2, 3]) {
      const got = ids(fillSquads(base(n), many, D));
      expect(got.flat().sort()).toEqual(many.map((e) => e.id).sort());
      const sizes = got.map((l) => l.length);
      expect(Math.max(...sizes) - Math.min(...sizes)).toBeLessThanOrEqual(1);
    }
    for (const t of ids(fillSquads(base(2), many, D))) expect(t.filter((id) => id === "q0" || id === "q1")).toHaveLength(1);
  });
  it("已經分好的人不會被動到", () => {
    const p = moveSquad(base(2), D, ["q0", "q1", "q2"], 1);
    const got = ids(fillSquads(p, many, D));
    expect(got[1].slice(0, 3)).toEqual(["q0", "q1", "q2"]);
    expect(got.map((l) => l.length)).toEqual([7, 7]);
  });
  it("換隊、兩隊都留、拿出來", () => {
    const p = moveSquad(base(2), D, ["q0", "q1"], 0);
    expect(ids(moveSquad(p, D, ["q0"], 1))).toEqual([["q1"], ["q0"]]);
    expect(ids(moveSquad(p, D, ["q0"], 1, true))).toEqual([["q0", "q1"], ["q0"]]);
    expect(ids(moveSquad(p, D, ["q0"], null))).toEqual([["q1"], []]);
    expect(ids(leaveSquad(p, D, ["q0"]))).toEqual([["q1"]]);
    expect(ids(leaveSquad(p, D, ["q0", "q1"]))).toEqual([]);
  });
  it("直接放進第 1 隊、第 2 隊，以前收起來的人不會跑回來", () => {
    const one = putInSquad(practiceOf({}), D, ["q0", "q1"], 0, { court: [] });
    expect(ids(one)).toEqual([["q0", "q1"]]);
    const two = putInSquad(one, D, ["q2"], 1, { court: [] });
    expect(ids(two)).toEqual([["q0", "q1"], ["q2"]]);
    expect(ids(putInSquad(setCount(two, D, 1, {}), D, ["q3"], 1, {}))).toEqual([["q0", "q1"], ["q3"]]);
  });
});
