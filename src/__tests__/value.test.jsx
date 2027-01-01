// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { SquadPanel } from "../ui/pages/SquadPanel.jsx";
import { arrange, changeMode, firstLineup } from "../domain/practice/arrange.js";
import { practiceOf } from "../domain/practice/practice.js";
import { publish } from "../domain/practice/squads.js";
import { reasonOf } from "../domain/practice/reason.js";
import { chanceOf, winSet } from "../domain/match/chance.js";
import { valuesOf } from "../domain/match/value.js";
import { tallyTrend } from "../domain/practice/tally.js";

const D = "2027-01-05";
const LEFT = "砲中(雙)";
const mk = (id, wish1, more = {}) => ({ id, name: id, wish1, ...more });
const court = ["s1", "x1", "m1", "s2", "x2", "m2"];
const setters = ["s1", "s1", "s1", "s2", "s2", "s2"];
const ra = (rot, serving, end, who, first = "plain", firstBy = null) => ({ rot, serving, end, who, won: ["usKill", "oppMiss"].includes(end), first, serverId: serving ? court[rot] : null, ...(firstBy ? { firstBy } : {}) });
const set = (rallies, more = {}) => ({ input: "quick", court, setters, rallies, ...more });
const times = (n, x) => Array.from({ length: n }, () => x);
const roster = [mk("s1", "舉球"), mk("s2", "舉球"), mk("x1", "大砲"), mk("x2", "大砲"), mk("x3", "大砲"), mk("m1", "攔中"), mk("m2", "攔中"), mk("l", "自由")];
const fixed = (table, unseen = []) => {
  const partsOf = (id) => ({ serve: 0, receive: 0, attack: table[id] || 0, gift: 0, setting: 0, unseen: 0 });
  return { partsOf, valueOf: (id) => table[id] || 0, seen: (id) => !unseen.includes(id) };
};
const go = (people, values, lineup = { court: [], mode: LEFT }, goal = "game") => arrange(practiceOf({}), people, D, lineup, goal, () => 0, () => 0, values);
const hitters = (t) => t.lineup.court.filter((id) => t.lineup.who[id].role === "大砲").sort();
afterEach(cleanup);

describe("每局幾分", () => {
  it("攻擊只算前排的球，只跟同位置比，算一半，再往平均拉", () => {
    const v = valuesOf(roster, [set([...times(30, ra(0, false, "usKill", "x1")), ...times(30, ra(3, false, "oppMiss")), ...times(10, ra(0, true, "usKill", "x1", "ace"))])]);
    const peer = 30 / 60;
    expect(v.partsOf("x1", "大砲").attack).toBeCloseTo(0.5 * 16 * ((30 + 70 * peer) / 100 - peer));
    expect(v.partsOf("x2", "大砲").attack).toBeCloseTo(-v.partsOf("x1", "大砲").attack);
    expect(v.partsOf("m1", "攔中").attack).toBeCloseTo(0);
  });
  it("發球失誤多、接發沒接起來、送分多都會扣分", () => {
    const v = valuesOf(roster, [set([
      ...times(20, ra(1, true, "usKill", "x1", "ace")), ...times(20, ra(4, true, "usGift", "x2", "miss")),
      ...times(20, ra(0, false, "oppMiss", undefined, "good", "x1")), ...times(20, ra(0, false, "themKill", "x2", "miss", "x2")),
      ...times(10, ra(0, false, "usGift", "x2")),
    ])]);
    ["serve", "receive", "gift"].forEach((k) => expect(v.partsOf("x1", "大砲")[k]).toBeGreaterThan(v.partsOf("x2", "大砲")[k]));
    expect(v.valueOf("x1", "大砲")).toBeGreaterThan(v.valueOf("x2", "大砲"));
  });
  it("發 1 球得 1 分不會贏過發很多球又穩的人", () => {
    const v = valuesOf(roster, [set([ra(0, true, "usKill", "s1", "ace"), ...times(20, ra(1, true, "usKill", "x1", "ace")), ...times(20, ra(1, true, "oppMiss")), ...times(20, ra(4, true, "usGift", "x2", "miss"))])]);
    expect(v.partsOf("x1", "大砲").serve).toBeGreaterThan(v.partsOf("s1", "舉球").serve);
  });
  it("沒有比賽紀錄先當成少 0.3 分；有練習的紀錄會再分出高低", () => {
    const none = valuesOf(roster, []);
    roster.forEach((e) => expect([none.valueOf(e.id, e.wish1), none.seen(e.id)]).toEqual([-0.3, false]));
    const work = (ok) => ({ tally: { "2027-01-01": { receive: { n: 20, ok } } } });
    const v = valuesOf([...roster, mk("a", "大砲", work(18)), mk("b", "大砲", work(4))], [set([...times(20, ra(0, false, "oppMiss", undefined, "good", "x1")), ...times(20, ra(0, false, "themKill", null, "plain", "x2"))])], (e, key) => tallyTrend(e, key).now);
    expect(v.valueOf("a", "大砲")).toBeGreaterThan(-0.3);
    expect(v.valueOf("b", "大砲")).toBeLessThan(-0.3);
  });
  it("自由球員上場的球算她的，被換下的攔中不算", () => {
    const v = valuesOf(roster, [set(times(5, ra(0, false, "usGift", "l")), { libs: [2, 5], liberoId: "l" })]);
    expect([v.seen("l"), v.seen("m2"), v.seen("m1")]).toEqual([true, false, true]);
  });
  it("用畫的紀錄、沒有任何一球、不認識的人都算得出數字", () => {
    const drawn = { court, setters, rallies: [{ rot: 0, serving: true, serverId: "s1", won: false, end: "serveMiss" }, { rot: 0, serving: false, won: true, end: "atkPoint", marks: [{ src: "atk", kind: "v", playerId: "x1" }] }] };
    const v = valuesOf(roster, [drawn, { court, rallies: [] }]);
    [...roster, { id: "？", wish1: "大砲" }].forEach((e) => expect(Number.isFinite(v.valueOf(e.id, e.wish1))).toBe(true));
  });
});

describe("站位全部算一次", () => {
  const blank = { ace: 0.1, err: 0.1, brk: 0.3, good: 0.5, miss: 0.1, attack: 0, gift: 0, setting: 0 };
  const odds = { broke: 0.55, plain: 0.4, neat: 0.6, rough: 0.5 };
  const rates = { x1: { attack: 0.2 }, m1: { attack: 0.15 }, s1: { setting: 0.1 }, x2: { ace: 0.3 } };
  const scored = (who, seen = []) => ({ ...fixed({}), chanceOf: (t) => { const won = chanceOf(t, (id) => ({ ...blank, ...who[id] }), odds); seen.push([t.court.join(), won]); return won; } });
  const score = (id) => (id === "x2" ? 1 : 0);
  const plan = (mode, people, values) => arrange(practiceOf({}), people, D, { court: [], mode }, "game", () => 0, score, values)[0].lineup;
  it("選勝率最高的站法，同位置還是對角，最會發球的先發", () => {
    [LEFT, "單舉"].forEach((mode) => {
      const people = mode === "單舉" ? [...roster, mk("o1", "副攻")] : roster;
      const seen = [];
      const t = plan(mode, people, scored(rates, seen));
      const chances = new Map(seen);
      expect(chances.size).toBe(4);
      expect(new Set(seen.map(([, won]) => won.toFixed(6))).size).toBeGreaterThan(1);
      expect(chances.get(t.court.join())).toBeCloseTo(Math.max(...chances.values()));
      expect(t.court[0]).toBe("x2");
      expect(t.who[t.court[3]].role).toBe("大砲");
    });
  });
  it("大家都一樣強就兩邊一樣，發球和接發都比較強就會贏比較多", () => {
    const even = winSet(Array.from({ length: 6 }, () => ({ serve: 0.5, receive: 0.5 })));
    expect(even.serveFirst).toBeCloseTo(0.5);
    expect(even.receiveFirst).toBeCloseTo(0.5);
    expect(winSet(Array.from({ length: 6 }, () => ({ serve: 0.45, receive: 0.65 }))).serveFirst).toBeGreaterThan(0.6);
  });
});

describe("練比賽照每局幾分選人", () => {
  it("差 0.3 分以上選分數高的；差不到就照志願", () => {
    const people = roster.map((e) => (e.id === "x3" ? { ...e, wish1: "攔中", wish2: "大砲", able: { 大砲: 2 } } : { ...e, able: { [e.wish1]: 2 } }));
    expect(hitters(go(people, fixed({ x1: 1, x3: 0.5, x2: 0.1 }))[0])).toEqual(["x1", "x3"]);
    expect(hitters(go(people, fixed({ x1: 1, x3: 0.5, x2: 0.3 }))[0])).toEqual(["x1", "x2"]);
  });
  it("分數再高，還在練的人也不會排到會打的人前面", () => {
    const people = [...roster.filter((e) => e.id !== "x3"), mk("new", "大砲", { able: { 大砲: 1 } })];
    expect(hitters(go(people, fixed({ new: 3 }))[0])).toEqual(["x1", "x2"]);
  });
  it("打開心不看分數；輪舉練比賽先上分數高的人；選陣形排第一版也用分數", () => {
    expect(go(roster, fixed({ x3: 3 }), undefined, "fun")).toEqual(go(roster, fixed({}), undefined, "fun"));
    const all = Array.from({ length: 8 }, (_, i) => mk(`p${i}`, "大砲"));
    const [t] = go(all, fixed({ p6: 1, p7: 1 }), { court: [] });
    expect([t.lineup.mode, t.ids.length, t.ids.includes("p6"), t.ids.includes("p7")]).toEqual(["輪舉", 6, true, true]);
    const first = firstLineup({ roster, court: [], tweaks: {} }, LEFT, () => 0, () => 0, fixed({ x3: 1, x2: 0.5 }));
    expect([first.court.includes("x3"), first.court.includes("x1")]).toEqual([true, false]);
  });
  it("換陣形再換回來，人和位置都一樣", () => {
    const v = fixed({ x3: 1, x2: 0.5 });
    const start = go(roster, v);
    const back = ["輪舉", LEFT].reduce((ts, m) => changeMode(ts, 0, m, roster, () => 0, () => 0, v), start);
    expect(back[0]).toEqual(start[0]);
  });
});

describe("排人的原因", () => {
  const values = fixed({ x3: 1, x2: 0.5 }, ["new"]);
  const people = [...roster, mk("new", "大砲")];
  it("寫差最多的那個人和原因；差不多就不寫", () => {
    const [t] = go(people, values);
    const rest = people.filter((e) => !t.ids.includes(e.id));
    expect(reasonOf(t, rest, people, values)).toBe("大砲先上x3，攻擊比較好。new還沒有比賽資料。");
    expect(reasonOf(t, rest.filter((e) => e.id !== "new"), people, fixed({ x3: 0.2 }))).toBe(null);
    expect(reasonOf(t, rest, people, valuesOf(people, []))).toBe(null);
  });
  it("只有管理層看得到，也不會發給大家", () => {
    const practice = { ...practiceOf({}), days: { [D]: { teams: go(people, values), record: {}, goal: "game" } } };
    const show = (manage) => render(<SquadPanel practice={practice} roster={people} date={D} lineup={{ court: [] }} manage={manage} values={values} onPractice={() => {}} onLineup={() => {}} />);
    show(true);
    expect(screen.queryByText(/大砲先上x3/)).toBe(null);
    fireEvent.click(screen.getByRole("button", { name: "為什麼這樣排" }));
    expect(screen.getByText(/大砲先上x3/)).toBeTruthy();
    cleanup();
    show(false);
    expect(screen.queryByText(/先上|為什麼這樣排/)).toBe(null);
    expect(JSON.stringify(publish(practice, people, D).pubs)).not.toMatch(/先上|比賽資料/);
  });
});
