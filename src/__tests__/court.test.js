import { describe, it, expect } from "vitest";
import { addSub, courtAt, dropSub, entriesAt, idsOf, playingAt, serveRun, serverOn, settersAt, subRows, subWarning } from "../domain/match/court.js";
import { recordQuick, nameLast, dropRally, addRally, stepBack, reopenSet, turnText, playerRecord, QUICK } from "../domain/match/quick.js";
import { spikeRateOf, settingOf, steadyRank } from "../domain/match/skill.js";
import { onCourt } from "../domain/rotation/rotation.js";
import { setToRows, setFromRows } from "../../server/src/mapping.js";

const COURT = ["a", "b", "c", "d", "e", "f"];
const begin = (serving, more = {}) => ({
  input: "quick", target: 99, us: 0, them: 0, rot: 0, serving, serveCount: 0, serverId: null, page: "quick",
  marks: [], rallies: [], winner: null, court: COURT, libs: [], liberoId: null, setters: ["a", "a", "a", "d", "d", "d"], ...more,
});
const rec = (m, kinds) => kinds.reduce((x, k) => recordQuick(x, k, x.serving ? serverOn(x.rot, x.rallies.length, x) : null, x.rallies.length + 1), m);
const servers = (m) => m.rallies.map((r) => r.serverId);

describe("換人", () => {
  it("換上來的人接同一個位置的發球順序，前面的球不變", () => {
    let m = rec(begin(true), ["usKill", "themKill", "usKill"]);
    m = rec(addSub(m, 1, "x"), ["usKill", "themKill"]);
    expect(servers(m)).toEqual(["a", "a", null, "x", "x"]);
    expect(courtAt(m, 2)).toEqual(COURT);
    expect(courtAt(m, 3)).toEqual(["a", "x", "c", "d", "e", "f"]);
    m = rec(addSub(m, 1, "b"), ["usKill"]);
    expect(subRows(m).map((s) => [s.out, s.in])).toEqual([["b", "x"], ["x", "b"]]);
  });

  it("刪掉或補上前面的球，換人的時間點跟著移", () => {
    const m = rec(addSub(rec(begin(true), ["usKill", "usKill", "usKill"]), 0, "x"), ["usKill"]);
    expect(servers(m)).toEqual(["a", "a", "a", "x"]);
    expect(servers(dropRally(m, 1, serverOn))).toEqual(["a", "a", "x"]);
    expect(servers(addRally(m, 1, "usKill", serverOn))).toEqual(["a", "a", "a", "a", "x"]);
  });

  it("拿掉按錯的換人，發球的人改回來；會變成同一個人站兩格的不能拿", () => {
    const m = rec(addSub(rec(begin(true), ["usKill"]), 0, "x"), ["usKill"]);
    expect(servers(dropSub(m, 0))).toEqual(["a", "a"]);
    const two = addSub(addSub(begin(true), 0, "x"), 1, "a");
    expect(dropSub(two, 0)).toBe(null);
    expect(dropSub(two, 1).subs).toHaveLength(1);
  });

  it("上一步會先退掉換人；存好再打開，換人還在", () => {
    const m = addSub(rec(begin(true), ["usKill"]), 0, "x");
    const s = stepBack(m, serverOn);
    expect(s.label).toBe("換人");
    expect(s.run().subs).toEqual([]);
    expect(stepBack(addSub(begin(true), 0, "x"), serverOn).label).toBe("換人");
    const again = reopenSet(rec(m, ["usKill"]), serverOn);
    expect(servers(again)).toEqual(["a", "x"]);
    expect(again.libs).toEqual([]);
  });

  it("國際規則不允許的換人會提醒：超過 6 次、換上來的只能換回原本的人、先發只能回來一次", () => {
    const m = begin(true);
    expect(subWarning(m, 0, "x")).toBe("");
    const one = addSub(m, 0, "x");
    expect(subWarning(one, 0, "a")).toBe("");
    expect(subWarning(one, 0, "y")).toContain("只能跟原本先發的那一位換回來");
    expect(subWarning(addSub(one, 0, "a"), 0, "x")).toContain("不能再換下去");
    expect(subWarning(addSub(one, 0, "a"), 1, "x")).toContain("不能再換到別的位置");
    const six = [0, 1, 2, 3, 4, 5].reduce((x, s) => addSub(x, s, `n${s}`), m);
    expect(subWarning(six, 0, "a")).toContain("最多 6 次");
  });

  it("換下舉球，之後那幾輪的舉球算換上來的人", () => {
    const m = rec(addSub(rec(begin(true), ["usKill"]), 0, "x"), ["usKill"]);
    expect(settersAt(m, 0)[0]).toBe("a");
    expect(settersAt(m, 1)).toEqual(["x", "x", "x", "d", "d", "d"]);
  });

  it("連續第幾球只算同一個人", () => {
    let m = rec(begin(true), ["usKill", "usKill"]);
    expect(serveRun(m, "a")).toBe(3);
    m = addSub(m, 0, "x");
    expect(serveRun(m, "x")).toBe(1);
  });

  it("換人和替誰存進資料庫再讀出來一樣", () => {
    const x = { ...rec(addSub(begin(true), 0, "x"), ["usKill"]), libs: [2, 5], liberoId: "L", teamId: "t", teamName: "隊", startedAt: 1, endedAt: 2, name: "", names: { a: "甲" } };
    const back = setFromRows(JSON.parse(JSON.stringify(setToRows(x, 0))));
    expect([back.subs, back.libs, back.liberoId, back.court]).toEqual([x.subs, x.libs, x.liberoId, x.court]);
  });
});

describe("自由球員替誰", () => {
  it("六輪、先發和先接，誰真的在場上都跟畫面一樣", () => {
    const ids = (libs, rot, serving) => {
      const m = begin(serving, { libs, liberoId: "L" });
      const lineup = entriesAt(m, 0, Object.fromEntries(COURT.map((id) => [id, { id, role: "" }])));
      return {
        screen: onCourt(lineup, rot, serving).filter((s) => !s.lib).map((s) => s.e.id).sort(),
        stats: playingAt({ ...m, rallies: [{ rot, serving }] }, 0).sort(),
      };
    };
    [[], [2], [2, 5], [0, 3], [1, 2]].forEach((libs) => [0, 1, 2, 3, 4, 5].forEach((rot) => [true, false].forEach((serving) => {
      const r = ids(libs, rot, serving);
      expect(r.stats).toEqual(r.screen);
    })));
  });

  it("打下率只算本人在場的球；沒有記替誰的舊資料照舊", () => {
    const m = nameLast(rec(begin(false, { libs: [2, 5], liberoId: "L" }), ["themKill", "usKill"]), "c");
    const old = { ...m, libs: undefined };
    expect(m.rallies.map((r) => r.rot)).toEqual([0, 0]);
    expect(spikeRateOf("f", [m])).toMatchObject({ part: 0, total: 0 + m.rallies.filter((_, i) => playingAt(m, i).includes("f")).length });
    expect(spikeRateOf("c", [m]).total).toBe(2);
    expect(spikeRateOf("f", [old]).total).toBe(2);
  });

  it("手算一局：攔中、換人、舉球的數字都對", () => {
    let m = begin(false, { libs: [2, 5], liberoId: "L", court: COURT });
    m = nameLast(rec(m, ["themKill"]), "L");
    m = nameLast(rec(m, ["usKill"]), "b");
    m = nameLast(rec(m, ["usKill"]), "c");
    m = addSub(m, 1, "x");
    m = nameLast(rec(m, ["usKill"]), "x");
    m = nameLast(rec(m, ["usGift"]), "x");
    expect(m.rallies.map((r) => [r.rot, r.serving])).toEqual([[0, false], [0, false], [1, true], [1, true], [1, true]]);
    expect(m.rallies.map((_, i) => playingAt(m, i).join(""))).toEqual(["abcde", "abcde", "abcde", "axcde", "axcde"]);
    expect(spikeRateOf("b", [m])).toEqual({ part: 1, total: 3, pct: 33 });
    expect(spikeRateOf("x", [m])).toEqual({ part: 1, total: 2, pct: 50 });
    expect(spikeRateOf("c", [m])).toEqual({ part: 1, total: 5, pct: 20 });
    expect(spikeRateOf("f", [m]).total).toBe(0);
    expect(settingOf("a", [m]).hitters.map((h) => [h.id, h.part, h.total])).toEqual([["x", 1, 2], ["b", 1, 3], ["c", 1, 5]]);
    expect(playerRecord("x", [m]).total).toMatchObject({ sets: 1, kill: 1, gift: 1 });
    expect(steadyRank([{ id: "x" }], [m])).toMatchObject([{ gift: 1, sets: 1 }]);
    expect(idsOf(m)).toEqual([...COURT, "x"]);
  });

  it("點名說是被替下去的人打下的，那一球就算本人在場", () => {
    const m = nameLast(rec(begin(false, { libs: [5], liberoId: "L" }), ["usKill"]), "f");
    expect(spikeRateOf("f", [m])).toEqual({ part: 1, total: 1, pct: 100 });
  });
});

describe("按完那一句話", () => {
  it.each([
    [true, "usKill", "我們得分，a繼續發球"], [true, "themKill", "對方得分，換對方發球"],
    [false, "usKill", "我們得分，轉一格，換b發球"], [false, "themKill", "對方得分，對方繼續發球"],
  ])("我們發球 %s，%s", (serving, kind, want) => {
    const m = rec(begin(serving), [kind]);
    expect(turnText(m, serverOn(m.rot, 1, m))).toBe(want);
    expect(QUICK[kind].won).toBe(m.us === 1);
  });
});
