// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { openRound, startOf } from "../domain/match/rounds.js";
import { PairPick } from "../ui/pages/PairPick.jsx";
import { ClashCard } from "../ui/pages/ClashCard.jsx";

const now = 5e6;
const live = (squad, vs, first, more = {}) => ({ gameId: "g", squad, vs, round: "r1", first, who: "小荷", ...more });
const find = (lives, sets = [], pair = null) => openRound({ gameId: "g", lives, sets, pair, now });
const teams = [1, 2, 3].map(() => ({ lineup: { court: ["a", "b", "c", "d", "e", "f"] } }));
const press = (name) => fireEvent.click(screen.getByRole("button", { name }));
afterEach(cleanup);

describe("現在哪兩隊在打", () => {
  it("有人開始記，就知道另一隊還缺人", () => {
    expect(find([live(1, 3, true)])).toEqual({ id: "r1", a: 0, b: 2, aServes: true, who: "小荷", open: [2] });
    expect(find([live(1, 3, true), live(3, 1, false)]).open).toEqual([]);
  });
  it("別場的、只記單項的、不是這兩隊的都不算", () => {
    expect(find([live(1, 3, true, { gameId: "h" }), live(1, 3, true, { part: "recv" })])).toBe(null);
    expect(find([live(1, 3, true)], [], [1, 2])).toBe(null);
  });
  it("一邊已經存好，不會再叫人去記那一邊", () => {
    const done = { gameId: "g", squad: 3, vs: 1, round: "r1", endedAt: now - 1000, rallies: [{ serving: false, won: true }] };
    expect(find([live(1, 3, true)], [done]).open).toEqual([]);
  });
  it("第二個人接上同一局，先發球的隊剛好相反", () => {
    expect(startOf({ i: 1 }, 2, () => find([live(1, 2, true)]))).toMatchObject({ vs: 1, round: "r1", serve: false });
    expect(startOf({ i: 1 }, 2, () => null)).toMatchObject({ vs: 1, round: null, serve: null });
    expect(startOf({ i: 1 }, 3, () => null)).toEqual({ again: false });
  });
});

describe("選哪兩隊打", () => {
  it("第一個人選兩隊和先發球", () => {
    const onGo = vi.fn();
    render(<PairPick teams={teams} r={{ side: 0, what: "all" }} round={null} onGo={onGo} />);
    expect(screen.getByRole("button", { name: "先選兩隊" }).disabled).toBe(true);
    press("第 1 隊");
    press("第 3 隊");
    fireEvent.click(screen.getAllByRole("button", { name: "第 3 隊" })[1]);
    press("開始記第 1 隊");
    expect(onGo).toHaveBeenCalledWith(0, { vs: 2, serve: false, round: undefined });
  });
  it("第二個人直接跟上", () => {
    const onGo = vi.fn();
    render(<PairPick teams={teams} r={{ side: 1, what: "all" }} round={find([live(1, 3, true)])} onGo={onGo} />);
    press("開始記第 3 隊");
    expect(onGo).toHaveBeenCalledWith(2, { vs: 0, serve: false, round: "r1" });
  });
});

describe("兩邊的比分不一樣", () => {
  const set = (squad, vs, won) => ({ squad, vs, input: "quick", setNo: 1, target: 25, court: ["a", "b", "c", "d", "e", "f"], setters: [], subs: [], us: +won, them: +!won, startedAt: 1, rallies: [{ serving: squad === 1, won, us: +won, them: +!won, end: won ? "usUnsure" : "themUnsure" }] });
  const sets = [set(1, 2, true), set(2, 1, true)];
  const show = (may, onFix = vi.fn()) => { render(<ClashCard clash={{ sets, at: 0, serve: false }} byOf={() => "小荷"} may={may} mine={(x) => x.squad === 2} onFix={onFix} />); return onFix; };
  it("記的人可以自己改", () => {
    const onFix = show((x) => x.squad === 2);
    press("我按反了");
    expect(onFix).toHaveBeenCalledWith(sets[1], sets[0], "flip");
  });
  it("不能改的人只看得到提醒", () => {
    show(() => false);
    expect(screen.queryAllByRole("button")).toHaveLength(0);
    expect(screen.getByText("請記的人或管理員打開這裡改。")).toBeTruthy();
  });
});
