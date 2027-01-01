import { describe, expect, it } from "vitest";
import { arrange, fitOf, modeFor } from "../domain/practice/arrange.js";
import { practiceOf } from "../domain/practice/practice.js";
import { putTeams, toItems } from "../data/shareItems.js";
import { canSee, canWrite, cleanBody } from "../../server/src/shareRules.js";

const D = "2027-01-05";
const mk = (id, wish1, able, more = {}) => ({ id, name: id, wish1, ...(able ? { able } : {}), ...more });
const base = { court: [] };
const go = (roster, goal = "game", levelOf = () => 0, lineup = base, p = practiceOf({})) => arrange(p, roster, D, lineup, goal, levelOf);
const team = [mk("s1", "舉球"), mk("s2", "舉球"), mk("x1", "大砲"), mk("x2", "大砲"), mk("x3", "大砲"), mk("b1", "副攻"), mk("b2", "副攻"), mk("l", "自由")];
const at = (t, role) => t.lineup.court.filter((id) => (t.lineup.who[id] || {}).role === role);

describe("系統先排一版", () => {
  it("練比賽：實力優先，同位置站對角，最強的大砲旁邊是比較弱的副攻", () => {
    const level = { x3: 3, x1: 2, x2: 1, b1: 3, b2: 1 };
    const [t] = go(team, "game", (id) => level[id] || 0);
    expect(t.lineup.mode).toBe("砲背(雙)");
    expect(at(t, "大砲").sort()).toEqual(["x1", "x3"]);
    const c = t.lineup.court;
    ["大砲", "副攻", "舉球"].forEach((r) => { const [a, b] = at(t, r); expect(c.indexOf(b) - c.indexOf(a)).toBe(3); });
    expect([1, 5]).toContain(Math.abs(c.indexOf("x3") - c.indexOf("b2")));
    expect(t.lineup.liberoId).toBe("l");
  });
  it("管理層勾的比志願重要；會打很多位置的人留去補缺", () => {
    const any = mk("multi", "大砲", { 舉球: 2, 大砲: 2, 副攻: 2 });
    const [t] = go([...team.filter((e) => e.id !== "b2"), any]);
    expect(at(t, "副攻")).toContain("multi");
    expect(fitOf(mk("z", "大砲", { 大砲: 1 }), "大砲")).toBe(1);
    const [u] = go([...team, mk("new", "大砲", { 大砲: 1 })]);
    expect(at(u, "大砲")).not.toContain("new");
  });
  it("陣形：沒有兩個會舉的打輪舉；上次或正式陣容的先用；舉砲中預設壓左邊", () => {
    expect(modeFor(team.slice(2), [])).toBe("輪舉");
    expect(modeFor(team, ["砲中(雙)"])).toBe("砲中(雙)");
    expect(modeFor(team.slice(2), ["砲中(雙)"])).toBe("輪舉");
    expect(go(team, "game", () => 0, { court: [], mode: "砲中(雙)", recvMode: "R5" })[0].lineup.recvMode).toBe("R3");
  });
  it("打開心：沒人想舉就輪舉，會舉的隔開；有兩個想舉就讓這兩個舉", () => {
    const all = Array.from({ length: 13 }, (_, i) => mk(`p${i}`, "大砲", i < 6 ? { 舉球: 2, 大砲: 2 } : undefined));
    const fun = go(all, "fun");
    expect(fun.map((t) => [t.lineup.mode, new Set(t.ids).size])).toEqual([["輪舉", 6], ["輪舉", 6]]);
    fun.forEach((t) => expect([0, 2, 4].map((z) => Number(t.lineup.court[z].slice(1)) < 6)).toEqual([true, true, true]));
    const [one, two] = go(all.map((e, i) => (i > 10 ? { ...e, wish1: "舉球" } : e)).slice(1), "fun");
    expect([one.lineup.mode, at(one, "舉球").sort(), two.lineup.mode]).toEqual(["砲背(雙)", ["p11", "p12"], "輪舉"]);
  });
  it("打開心：上次在場下等的人，這次先上", () => {
    const all = Array.from({ length: 13 }, (_, i) => mk(`p${i}`, "大砲"));
    const p = practiceOf({});
    const before = arrange(p, all, "2027-01-04", base, "fun", () => 0);
    const off = all.find((e) => !before.some((t) => t.ids.includes(e.id))).id;
    const next = go(all, "fun", () => 0, base, { ...p, days: { "2027-01-04": { teams: before, record: {}, goal: "fun" } } });
    expect(next.some((t) => t.ids.includes(off))).toBe(true);
  });
  it("人不夠或沒有資料都不重複排人", () => {
    for (let n = 0; n <= team.length; n += 1) ["game", "fun"].forEach((g) => {
      const ids = go(team.slice(0, n), g).flatMap((t) => t.ids);
      expect(new Set(ids).size).toBe(ids.length);
    });
  });
});

describe("會打只有管理層看得到", () => {
  it("不放進本人看得到的資料，同步以後還在", () => {
    const t = { id: "t", name: "隊", roster: [mk("s1", "舉球", { 舉球: 2 })], court: [] };
    const all = toItems({ teams: [t], sets: [], games: [], match: null }, "t", { id: "c", role: "captain" });
    expect(all["body:s1"].able).toBe(undefined);
    expect(all["able:s1"]).toEqual({ 舉球: 2 });
    const items = Object.entries(all).map(([key, body]) => ({ key, body }));
    expect(putTeams([], items, { teamId: "t", teamName: "隊" })[0].roster[0].able).toEqual({ 舉球: 2 });
    const again = putTeams([t], items.filter((x) => x.key === "body:s1"), { teamId: "t", teamName: "隊" });
    expect(again[0].roster[0].able).toEqual({ 舉球: 2 });
    const item = { kind: "able", id: "s1", body: { 舉球: 2 } };
    const own = { role: "member", playerId: "s1" };
    expect([canSee(own, item), canWrite(own, item), canSee({ role: "captain" }, item), canWrite({ role: "captain" }, item), canWrite({ role: "coach" }, item)]).toEqual([false, false, true, true, false]);
    expect(cleanBody("able", { 舉球: 2, 大砲: 9 })).toEqual({ 舉球: 2 });
  });
});
