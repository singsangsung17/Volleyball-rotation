import { describe, expect, it } from "vitest";
import { adviceOf, arrange, changeMode, fitOf, planFor, planOn, secondTeam, swapPeople, turnSquad } from "../domain/practice/arrange.js";
import { practiceOf, setLeave } from "../domain/practice/practice.js";
import { servingOf } from "../domain/practice/serving.js";
import { slotRoleAt, PRESETS } from "../domain/team/team.js";
import { putTeams, toItems } from "../data/shareItems.js";
import { canSee, canWrite, cleanBody } from "../../server/src/shareRules.js";

const D = "2027-01-05";
const mk = (id, wish1, able, more = {}) => ({ id, name: id, wish1, ...(able ? { able } : {}), ...more });
const base = { court: [] };
const go = (roster, goal = "game", levelOf = () => 0, lineup = base, p = practiceOf({})) => arrange(p, roster, D, lineup, goal, levelOf);
const team = [mk("s1", "舉球"), mk("s2", "舉球"), mk("x1", "大砲"), mk("x2", "大砲"), mk("x3", "大砲"), mk("b1", "副攻"), mk("b2", "副攻"), mk("l", "自由")];
const LEFT = "砲中(雙)";
const quick = team.map((e) => (e.wish1 === "副攻" ? { ...e, id: e.id.replace("b", "m"), name: e.id.replace("b", "m"), wish1: "攔中" } : e));
const none = () => ({ part: 0, total: 0 });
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
    expect(planFor(team.slice(2), null).mode).toBe("輪舉");
    expect(planFor(quick, LEFT).mode).toBe(LEFT);
    expect(planFor(quick.slice(2), LEFT).mode).toBe("輪舉");
    expect(go(quick, "game", () => 0, { court: [], mode: LEFT, recvMode: "R5" })[0].lineup.recvMode).toBe("R3");
  });
  it("少攔中：副攻不能當攔中，改排 4-2 兩邊並寫原因；攔中可以來打副攻", () => {
    const p = planFor(team, LEFT);
    expect([p.mode, p.lack]).toEqual(["砲背(雙)", ["攔中", "攔中"]]);
    const plan = planOn(practiceOf({}), team, D, { court: [], mode: LEFT });
    const [t] = go(team, "game", () => 0, { court: [], mode: LEFT });
    expect(adviceOf(plan, t.lineup, none)).toBe("平常打 4-2 砲中（舉砲中），這次少 2 個攔中，先排 4-2 兩邊。");
    expect(planFor(quick, "砲背(雙)").mode).toBe("砲背(雙)");
    expect(adviceOf(planOn(practiceOf({}), quick, D, { mode: LEFT }), go(quick, "game", () => 0, { court: [], mode: LEFT })[0].lineup, none)).toBe(null);
  });
  it("第二個舉球可以是還在練的人；只有一個會舉就看能不能打單舉", () => {
    const rest = [mk("x1", "大砲"), mk("x2", "大砲"), mk("m1", "攔中"), mk("m2", "攔中"), mk("b1", "副攻")];
    const s1 = mk("s1", "舉球", { 舉球: 2 });
    expect(planFor([s1, mk("new", "大砲", { 舉球: 1 }), ...rest], null).mode).toBe("砲背(雙)");
    expect(planFor([s1, mk("new", "大砲", { 舉球: 1 }), ...rest], LEFT).mode).toBe("砲背(雙)");
    expect(planFor([s1, ...rest], null).mode).toBe("單舉");
    const [t] = go([s1, ...rest]);
    expect([t.lineup.mode, t.lineup.court.every(Boolean)]).toEqual(["單舉", true]);
  });
  it("有攔中可以上，就不會因為副攻比較強而讓副攻去打攔中", () => {
    const people = [...quick, mk("b9", "副攻", { 副攻: 2 }), mk("b8", "副攻")];
    const level = (id) => (["b9", "b8"].includes(id) ? 3 : 1);
    const [t] = go(people, "game", level, { court: [], mode: LEFT });
    expect([t.lineup.mode, at(t, "攔中").sort()]).toEqual([LEFT, ["m1", "m2"]]);
    const [one] = go([...people.filter((e) => e.id !== "s2")], "game", level, { court: [], mode: "單舉" });
    expect([one.lineup.mode, at(one, "攔中").sort(), at(one, "副攻")[0][0]]).toEqual(["單舉", ["m1", "m2"], "b"]);
  });
  it("缺一個舉球時，還在練舉球的人比沒勾舉球的人先上", () => {
    const people = [...quick.filter((e) => e.id !== "s2"), mk("learn", "大砲", { 舉球: 1 }), mk("other", "自由", { 自由: 2 }, { wish2: "舉球" })];
    const [t] = go(people, "game", (id) => (id === "other" ? 3 : 1), { court: [], mode: LEFT });
    expect([t.lineup.mode, at(t, "舉球").sort()]).toEqual(["砲背(雙)", ["learn", "s1"]]);
  });
  it("最強的人是唯一能補缺的人時，先讓每個位置都有人", () => {
    const six = [mk("a", "舉球", { 舉球: 2, 攔中: 2 }), mk("b", "舉球"), mk("c", "舉球"), mk("x1", "大砲"), mk("x2", "大砲"), mk("m1", "攔中")];
    const [t] = go(six, "game", (id) => (id === "a" ? 3 : 1), { court: [], mode: LEFT });
    expect([t.lineup.mode, at(t, "攔中").sort(), t.lineup.court.filter(Boolean).length]).toEqual([LEFT, ["a", "m1"], 6]);
  });
  it("上次是因為缺人才換陣形，這次人夠就回到平常的", () => {
    let p = setLeave(practiceOf({}), "m1", "2027-01-04", { id: "c", at: 1 }, { id: "c", at: 1 });
    const formal = { court: [], mode: LEFT };
    p = { ...p, days: { "2027-01-04": { teams: arrange(p, quick, "2027-01-04", formal, "game", () => 0), record: {}, goal: "game" } } };
    expect(p.days["2027-01-04"].teams[0].lineup.mode).not.toBe(LEFT);
    expect(go(quick, "game", () => 0, formal, p)[0].lineup.mode).toBe(LEFT);
  });
  it("發球會得分又少失誤的先發球，每個人的位置還是對的", () => {
    const serve = { x2: 0.3, s2: 0.2, b1: -0.2 };
    const score = (id) => serve[id] || 0;
    [["砲背(雙)", team], [LEFT, quick], ["輪舉", team.slice(2).concat(mk("z", "大砲"))]].forEach(([mode, people]) => {
      const [{ lineup }] = arrange(practiceOf({}), people, D, { court: [], mode, tweaks: { "0:recv:5": [0.1, 0.2] } }, "game", () => 0, score);
      expect([lineup.mode, lineup.court[0]]).toEqual([mode, "x2"]);
      lineup.court.forEach((id, z) => expect(lineup.who[id].role).toBe(slotRoleAt(PRESETS[mode], z, lineup.slotRot)));
      expect(Object.keys(lineup.tweaks)).toEqual([`${(6 - lineup.slotRot) % 6}:recv:5`]);
      expect(new Set(lineup.court).size).toBe(6);
    });
    const two = secondTeam(team, go(team), team.map((e) => e.id), () => 0, score);
    expect(two.lineup.court[0]).toBe("x2");
  });
  it("發球分數：得分減失誤；球少的靠近全隊平均；沒比賽紀錄就看練習", () => {
    const game = { a: { total: 40, point: 10, miss: 4 }, b: { total: 40, point: 12, miss: 16 }, c: { total: 1, point: 1, miss: 0 } };
    const people = ["a", "b", "c"].map((id) => mk(id, "大砲"));
    const s = servingOf(people, (id) => game[id]);
    expect(s.scoreOf("a")).toBeGreaterThan(s.scoreOf("c"));
    expect(s.scoreOf("c")).toBeGreaterThan(s.scoreOf("b"));
    expect(s.sayOf("a")).toBe("比賽發 40 球，得 10 分、失誤 4 球");
    const t = servingOf([mk("d", "大砲", null, { tally: { "2027-01-01": { serve: { n: 20, ok: 18 } } } }), mk("e", "大砲", null, { tally: { "2027-01-01": { serve: { n: 20, ok: 9 } } } }), mk("f", "大砲")], () => ({ total: 0, point: 0, miss: 0 }));
    expect(t.scoreOf("d")).toBeGreaterThan(t.scoreOf("f"));
    expect(t.scoreOf("f")).toBeGreaterThan(t.scoreOf("e"));
    expect([t.sayOf("d"), t.sayOf("f")]).toEqual(["最近 3 次練習發 20 球，進 18 球", null]);
  });
  it("發球分數加上破壞一傳，得分和失誤還是比較重", () => {
    const game = { a: { total: 40, point: 8, miss: 4, broke: 20, landed: 28 }, b: { total: 40, point: 8, miss: 4, broke: 2, landed: 28 }, c: { total: 40, point: 16, miss: 4, broke: 2, landed: 20 } };
    const s = servingOf(["a", "b", "c"].map((id) => mk(id, "大砲")), (id) => game[id]);
    expect(s.scoreOf("a")).toBeGreaterThan(s.scoreOf("b"));
    expect(s.scoreOf("c")).toBeGreaterThan(s.scoreOf("a"));
    expect(s.sayOf("a")).toBe("比賽發 40 球，得 8 分、破壞一傳 20 球、失誤 4 球");
  });
  it("一傳只提醒不換陣形；不到 30 球不說話", () => {
    const plan = planOn(practiceOf({}), quick, D, { mode: LEFT });
    const [t] = go(quick, "game", () => 0, { court: [], mode: LEFT });
    const say = (part, total, lineup = t.lineup, x = plan) => adviceOf(x, lineup, (id) => (id === "x1" ? { part, total } : { part: 0, total: 0 }));
    expect(say(12, 40)).toBe("接發球每 10 球失誤 3 球，偏多，可以先打 4-2 兩邊。");
    expect([say(8, 40), say(20, 29)]).toEqual([null, null]);
    const sides = { court: [], mode: "砲背(雙)" };
    expect(say(4, 40, go(quick, "game", () => 0, sides)[0].lineup, planOn(practiceOf({}), quick, D, sides))).toBe("接發球每 10 球失誤 1 球，很穩，可以試 4-2 砲中（舉砲中）。");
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

describe("換陣形再換回來", () => {
  const start = () => go(quick, "game", () => 0, { court: [], mode: LEFT });
  const to = (teams, ...modes) => modes.reduce((ts, m) => changeMode(ts, 0, m, quick, () => 0, () => 0), teams);
  it("中間經過輪舉也一樣，換回來就是原本的樣子", () => {
    const first = start();
    const [direct] = to(first, "單舉");
    const [around] = to(first, "輪舉", "單舉");
    expect(around.lineup).toEqual(direct.lineup);
    expect(around.lineup.court.every(Boolean)).toBe(true);
    expect(at(around, "大砲").sort()).toEqual(at(first[0], "大砲").sort());
    expect(to(first, "輪舉", "單舉", LEFT)[0]).toEqual(first[0]);
    expect(to(first, "砲背(雙)", "輪舉", "單舉", LEFT)[0]).toEqual(first[0]);
  });
  it("在輪舉換了人或輪轉，換回來時新的人站被換的人的位置", () => {
    const first = start();
    const out = at(first[0], "大砲")[0];
    const turned = turnSquad(to(first, "輪舉"), 0);
    const on = turned[0].lineup.court.includes(out);
    const gone = on ? out : turned[0].lineup.court[0];
    const [back] = to(swapPeople(turned, gone, "x3"), LEFT);
    expect(back.ids.sort()).toEqual(first[0].ids.map((id) => (id === gone ? "x3" : id)).sort());
    expect((back.lineup.who.x3 || {}).role).toBe((first[0].lineup.who[gone] || {}).role);
  });
  it("在單舉對調過，就從改過的開始換", () => {
    const one = to(start(), "單舉");
    const [a, b] = [at(one[0], "大砲")[0], at(one[0], "攔中")[0]];
    const [back] = to(swapPeople(one, a, b), LEFT);
    expect([back.lineup.who[a].role, back.lineup.who[b].role]).toEqual(["攔中", "大砲"]);
  });
  it("單舉的自由球員只替攔中；兩邊替副攻", () => {
    const guards = (t) => t.lineup.court.filter((id) => t.lineup.who[id].libero).sort();
    const [one] = to(start(), "單舉");
    expect(guards(one)).toEqual(at(one, "攔中").sort());
    const [sides] = to(start(), "砲背(雙)");
    expect(guards(sides)).toEqual(at(sides, "副攻").sort());
  });
});
