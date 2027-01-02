import { describe, it, expect } from "vitest";
import { newTeam, PRESETS, rotateTeam, roundsAhead } from "../domain/team/team.js";
import { formation, liberoClash, onCourt, SCENES, showsReach, takesBall } from "../domain/rotation/rotation.js";
import { DEFAULT_ANCHORS } from "../domain/team/anchors.js";

const ids = ["a", "b", "c", "d", "e", "f"];
const team = () => ({ ...newTeam("甲隊"), id: "t1", court: ids, tweaks: { "0:d2:5": [0.1, 0.2], "5:recv:1": [0.3, 0.4] }, pri: { "2:L": "c" } });
const people = (mode, marked) => PRESETS[mode].map((role, i) => ({ id: ids[i], name: ids[i], role, libero: marked.includes(i) }));
const spots = (L, r, scene, weServe, back = "def") => formation(L, r, scene, DEFAULT_ANCHORS, "R5", {}, back, weServe, null, "砲背(雙)").spots;

describe("整隊輪轉", () => {
  it("微調和優先順序跟著同一批人換到新的輪次", () => {
    const t = rotateTeam(team(), 1);
    expect(t.court).toEqual(["b", "c", "d", "e", "f", "a"]);
    expect(t.tweaks).toEqual({ "5:d2:5": [0.1, 0.2], "4:recv:1": [0.3, 0.4] });
    expect(t.pri).toEqual({ "1:L": "c" });
    expect(rotateTeam(t, -1)).toEqual(team());
    let six = team();
    for (let i = 0; i < 6; i++) six = rotateTeam(six, 1);
    expect(six).toEqual(team());
  });

  it("比賽開始後再轉陣容，找得回比賽的輪次", () => {
    expect(roundsAhead(ids, ids)).toBe(0);
    expect(ids[(roundsAhead(rotateTeam(team(), -1).court, ids)) % 6]).toBe("b");
    const now = rotateTeam(team(), 1);
    const k = roundsAhead(now.court, ids);
    expect(k).toBe(5);
    expect(now.court[k]).toBe("a");
    expect(roundsAhead(["x", ...ids.slice(1)], ids)).toBe(0);
  });
});

describe("自由球員一次只換一個人", () => {
  it("對角可以，不是對角就擋", () => {
    expect(liberoClash(people("砲背(雙)", [1, 4]))).toBe(null);
    expect(liberoClash(people("砲背(雙)", [1]))).toBe(null);
    expect(liberoClash(people("砲背(雙)", [1, 2])).map((e) => e.id)).toEqual(["b", "c"]);
  });

  it("舊資料已經設了兩個，圖上最多也只有一個，六個人都在", () => {
    for (const marked of [[1, 2], [0, 2], [0, 1, 2, 3, 4, 5]]) for (const back of ["def", "none"]) for (let r = 0; r < 6; r++) {
      const L = people("砲背(雙)", marked);
      for (const s of SCENES) for (const we of [undefined, true, false]) {
        const out = spots(L, r, s.id, we, back);
        expect(out.filter((x) => x.lib).length).toBeLessThanOrEqual(1);
        expect(new Set(out.map((x) => x.e.id)).size).toBe(6);
        expect(new Set(out.map((x) => x.slot || x.pos)).size).toBe(6);
      }
      expect(onCourt(L, r, false).filter((x) => x.lib).length).toBeLessThanOrEqual(1);
    }
  });
});

describe("接發的防守範圍只畫接球的人", () => {
  const count = (mode, recv) => [0, 1, 2, 3, 4, 5].map((r) => {
    const fm = formation(PRESETS[mode].map((role, i) => ({ id: `p${i}`, name: `${i}`, role })), r, "recv", DEFAULT_ANCHORS, recv, {}, "def", undefined, null, mode);
    return fm.spots.filter(takesBall).length;
  });
  it("4-2 五人接發畫五個，三人和四人接發都畫四個", () => {
    expect(count("砲中(雙)", "R5")).toEqual([5, 5, 5, 5, 5, 5]);
    expect(count("砲中(雙)", "R4")).toEqual([4, 4, 4, 4, 4, 4]);
    expect(count("砲中(雙)", "R3")).toEqual([4, 4, 4, 4, 4, 4]);
  });
  it("單舉三人接發，舉球在前排畫四個，在後排畫三個", () => {
    expect(count("單舉", "R3").sort()).toEqual([3, 3, 3, 4, 4, 4]);
  });
  it("發球的圖不畫", () => {
    expect(["serve", "recv", "d1", "d2", "d3"].filter(showsReach)).toEqual(["recv", "d1", "d2", "d3"]);
  });
});
