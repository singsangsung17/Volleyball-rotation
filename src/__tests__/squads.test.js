import { describe, it, expect } from "vitest";
import { publish, pubState, pubText, reuseLast, setCount, setRecord, squadsOn, toggleSquad, patchSquad } from "../domain/practice/squads.js";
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
    const p = setRecord(patchSquad(made(), D, 0, { note: "先喊再動" }), D, "p4", "記第 1 隊");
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
