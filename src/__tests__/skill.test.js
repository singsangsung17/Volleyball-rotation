import { describe, it, expect } from "vitest";
import { serveOf, receiveOf, spikeOf, settingOf, steadyRank } from "../domain/match/skill.js";
import { rankItem, levelsOf } from "../domain/match/rating.js";

const mk = (src, kind, playerId) => ({ src, kind, playerId });
const court = ["s1", "a", "b", "s2", "c", "d"];
const setters = ["s1", "s1", "s1", "s2", "s2", "s2"];
const drawn = { court, setters, rallies: [
  { rot: 0, serving: true, serverId: "a", won: true, end: "ace" },
  { rot: 0, serving: true, serverId: "a", won: false, end: "serveMiss" },
  { rot: 0, serving: false, won: true, end: "atkPoint", marks: [mk("recv", "o", "b"), mk("atk", "o", "a"), mk("atk", "v", "a")] },
  { rot: 1, serving: true, serverId: "a", won: false, end: "atkMiss", marks: [mk("atk", "x", "a")] },
  { rot: 1, serving: false, won: false, end: "recvMiss", marks: [mk("recv", "x", "b")] },
] };
const quick = { input: "quick", court, setters, rallies: [
  { rot: 3, serving: true, serverId: "a", won: true, end: "usKill", who: "a" },
  { rot: 3, serving: true, serverId: "a", won: true, end: "usKill", who: "a" },
  { rot: 4, serving: false, won: false, end: "usGift", who: "b" },
] };
const sets = [drawn, quick];

describe("每個項目的算法", () => {
  it("按兩下多問的那一題，算得出有效發球和到位率，跳過的不算", () => {
    const r = (serving, first, firstBy) => ({ rot: 0, serving, won: first !== "miss", end: "usKill", who: "a", serverId: serving ? "a" : null, first, firstBy });
    const x = { input: "quick", court, setters, rallies: [
      r(true, "ace"), r(true, "good"), r(true, "plain"), r(true, "miss"), r(true, "none"), r(true, undefined),
      r(false, "good", "b"), r(false, "plain", "b"), r(false, "miss", "b"), r(false, "good", "c"), r(false, "none"),
    ] };
    const s = serveOf("a", [x]);
    expect([s.ok.pct, s.point.pct, s.good]).toEqual([75, 25, { part: 2, total: 4, pct: 50 }]);
    expect(serveOf("a", [x, drawn]).good.total).toBe(4);
    expect(receiveOf("b", [x])).toEqual({ good: { part: 1, total: 3, pct: 33 }, miss: { part: 1, total: 3, pct: 33 } });
    expect(settingOf("s1", [x]).hitters[0].part).toBe(10);
  });

  it("發球、接發球、攻擊只看用畫的那幾局", () => {
    expect(serveOf("a", sets)).toMatchObject({ ok: { part: 2, total: 3, pct: 67 }, point: { part: 1, total: 3, pct: 33 } });
    expect(receiveOf("b", sets).miss).toEqual({ part: 1, total: 2, pct: 50 });
    expect(spikeOf("a", sets)).toEqual({ point: { part: 1, total: 3, pct: 33 }, miss: { part: 1, total: 3, pct: 33 } });
    expect(serveOf("a", [quick]).ok.pct).toBe(null);
  });

  it("舉球：打下來的對到那一輪的舉球，發球得分不算", () => {
    const s1 = settingOf("s1", sets);
    expect(s1.team).toEqual({ part: 2, total: 5, pct: 40 });
    expect(s1.hitters).toEqual([{ id: "a", part: 1, total: 5, pct: 20 }]);
    expect(settingOf("a", sets).setters.map((x) => [x.id, x.pct, x.team.pct])).toEqual([["s2", 67, 67], ["s1", 20, 40]]);
    expect(settingOf("a", [{ ...quick, setters: undefined }]).setters).toEqual([]);
  });

  it("穩定度：送掉少的在前面，一樣多就同名次", () => {
    const list = steadyRank(["a", "b", "c", "z"].map((id) => ({ id })), sets);
    expect(list.map((x) => [x.id, x.gift, x.rank])).toEqual([["c", 0, 1], ["b", 1, 2], ["a", 2, 3]]);
  });

  it("強、普通、弱照 PR 分：80 以上強，20 以下弱", () => {
    const roster = Array.from({ length: 10 }, (_, i) => ({ id: `p${i}` }));
    const set = { input: "quick", court: [], rallies: roster.flatMap((e, i) => Array.from({ length: 10 }, (_, j) => (
      { rot: 0, serving: false, won: true, end: "oppMiss", first: j < i ? "good" : "plain", firstBy: e.id }))) };
    const list = rankItem("rcv", roster, [set]);
    expect(list.map((x) => x.pr)).toEqual([95, 85, 75, 65, 55, 45, 35, 25, 15, 5]);
    expect(list.map((x) => x.level)).toEqual([3, 3, 2, 2, 2, 2, 2, 2, 1, 1]);
    const lv = levelsOf(roster, [set]);
    expect([lv("p9", "rcv"), lv("p0", "rcv"), lv("p9", "blk")]).toEqual([3, 1, 0]);
  });

  it("攻擊和舉球的打下率，發球得分不算", () => {
    const roster = ["a", "b", "s1", "s2"].map((id) => ({ id }));
    expect(rankItem("atk", roster, sets)[0]).toMatchObject({ id: "a", text: "38%（3／8）", rank: 1 });
    expect(rankItem("set", roster, sets).map((x) => [x.id, x.text])).toEqual([["s2", "67%（2／3）"], ["s1", "20%（1／5）"]]);
    expect(rankItem("iq", roster, sets)).toEqual([]);
  });
});
