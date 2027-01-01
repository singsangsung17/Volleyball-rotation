import { describe, expect, it } from "vitest";
import { clashFixes, clashesOf, lendPairs, rivalOf, splitAt } from "../domain/match/pairs.js";
import { serverOn } from "../domain/match/court.js";
import { recordQuick, reopenSet } from "../domain/match/quick.js";

const court = (p) => [1, 2, 3, 4, 5, 6].map((n) => `${p}${n}`);
const make = (squad, vs, wins, serving, more = {}) => {
  let m = { ...reopenSet({ name: "練習", gameId: "g", setNo: 1, input: "quick", target: 25, teamId: "t", startedAt: squad, court: court(squad), setters: [], rallies: [] }, serverOn), serving, page: "quick" };
  wins.forEach((won, i) => { m = recordQuick(m, won ? "usUnsure" : "themUnsure", null, i + 1); });
  return { ...m, squad, vs, round: "r1", ...more };
};
const W = [true, true, false, true, false, false];
const flip = (w) => w.map((x) => !x);
const mark = (x, i, f) => ({ ...x, rallies: x.rallies.map((ra, j) => (j === i ? { ...ra, ...f } : ra)) });

describe("兩隊各記各的", () => {
  it("同一局配成一對；隔很久的、別隊的不算", () => {
    const a = make(1, 3, W, true);
    const b = make(3, 1, flip(W), false);
    const later = { ...make(3, 1, flip(W), false), round: "r2", startedAt: 9e6 };
    expect(rivalOf([a, later, b], a)).toBe(b);
    expect(rivalOf([a, later], a)).toBe(null);
    expect(rivalOf([a, { ...b, round: "r9" }], a)).toMatchObject({ round: "r9" });
    expect(rivalOf([a, make(2, 1, W, false)], a)).toBe(null);
  });
  it("比分左右相反就是對的；不一樣時說得出從第幾球", () => {
    const a = make(1, 2, W, true);
    expect(splitAt(a, make(2, 1, flip(W), false))).toBe(null);
    expect(clashesOf([a, make(2, 1, flip(W).map((x, i) => (i === 3 ? !x : x)), false)])).toMatchObject([{ at: 3, serve: false }]);
    expect(splitAt(a, make(2, 1, flip(W), true))).toEqual({ at: 0, serve: true });
  });
  it("漏記、按反、多記、先發球反了，改完就對得上", () => {
    const b = make(2, 1, flip(W), false);
    const fix = (wins, serving, key) => {
      const a = make(1, 2, wins, serving);
      return splitAt(clashFixes(a, b, splitAt(a, b)).find((x) => x.key === key).run(), b);
    };
    expect(fix(W.filter((_, i) => i !== 2), true, "add")).toBe(null);
    expect(fix(W.map((x, i) => (i === 2 ? !x : x)), true, "flip")).toBe(null);
    expect(fix([true, true, true, ...W.slice(2)], true, "drop")).toBe(null);
    expect(fix(W, false, "serve")).toBe(null);
  });
  it("細項互相補，只補空白，對不上以後的球不補，原本存的不動", () => {
    const a = mark(make(1, 2, [true, true, false, true], true), 1, { first: "good" });
    let b = make(2, 1, [false, false, true, false], false);
    b = mark(mark(mark(b, 0, { first: "miss" }), 1, { first: "good" }), 3, { first: "miss" });
    const [x, y] = lendPairs([a, b]);
    expect(x.rallies.map((ra) => ra.first)).toEqual(["ace", "good", undefined, undefined]);
    expect(x.rallies[0].lent).toBe(true);
    expect(x.rallies[3].end).toBe("oppMiss");
    expect(y.rallies[1].first).toBe("good");
    expect(a.rallies[0].first).toBe(undefined);
    const [z] = lendPairs([a, make(2, 1, [true, false, true, false], false)]);
    expect(z.rallies.some((ra) => ra.lent)).toBe(false);
  });
});
