// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { AnalysisPage } from "../ui/pages/AnalysisPage.jsx";
import { drillFirst, giftsOf, lostOf, recentOf, worthOf } from "../domain/match/worth.js";
import { firstUp } from "../domain/practice/first.js";
import { adviceOf } from "../domain/practice/rank.js";
import { valuesOf } from "../domain/match/value.js";

const court = ["s1", "x1", "m1", "s2", "x2", "m2"];
const times = (n, x) => Array.from({ length: n }, () => x);
const ra = (serving, won, end, first, more = {}) => ({ rot: 0, serving, won, end, first, serverId: serving ? "s1" : null, ...more });
const balls = [...times(8, ra(true, false, "usGift", "miss", { who: "s1" })), ...times(20, ra(false, false, "themKill", "miss", { firstBy: "x1" })), ...times(12, ra(true, false, "usGift", "plain", { who: "x2" })), ...times(20, ra(false, false, "themKill", "plain")), ...times(4, ra(false, false, "themUnsure", "good")), ...times(30, ra(true, true, "usKill", "plain", { who: "x1" })), ...times(20, ra(false, true, "oppMiss", "good"))];
const set = (gameId, rallies, more = {}) => ({ teamId: "t", gameId, setNo: 1, input: "quick", court, setters: court, mode: "砲中(雙)", startedAt: 1, rallies, ...more });
const games = [1, 2, 3, 4].map((n) => ({ id: `g${n}`, name: `第${n}場`, date: `2027-01-0${n}`, kind: "友誼賽" }));
const sets = [set("g1", times(50, ra(true, false, "usGift", "miss"))), set("g2", balls), set("g3", balls), set("g4", [])];
const roster = [["s1", "舉球"], ["s2", "舉球"], ["x1", "大砲"], ["x2", "大砲"], ["x3", "大砲"], ["m1", "攔中"], ["m2", "攔中"]].map(([id, wish1]) => ({ id, name: id, wish1 }));
const odds = { broke: 0.6, plain: 0.5, neat: 0.65, rough: 0.6 };
const press = (name) => fireEvent.click(screen.getByRole("button", { name }));
afterEach(cleanup);

describe("從比賽看", () => {
  it("丟的分照記分時按的分「我們能改」和「難球」，加起來等於全部；沒記球的局不算", () => {
    const recent = recentOf(sets.slice(1), games);
    expect([recent.times, recent.sets.length, recent.balls]).toEqual([2, 2, 228]);
    const { all, ours, rows } = lostOf(recent.sets);
    expect(Object.fromEntries(rows.map((r) => [r.key, r.per]))).toEqual({ usGift: 20, themKill: 40, themUnsure: 4 });
    expect([all, ours]).toEqual([64, 20]);
    expect(rows.reduce((n, r) => n + r.per, 0)).toBe(all);
    expect(lostOf([])).toMatchObject({ all: 0, ours: 0 });
    expect(lostOf([set("g1", [ra(true, false, "serveMiss"), ra(false, false, "recvMiss")], { input: "draw" })]).rows.map((r) => [r.key, r.per])).toEqual([["usGift", 1], ["themKill", 1]]);
  });
  it("我們能改的細項：舊紀錄分得出發球失誤，記了原因就分得更細，人只列前三個", () => {
    expect(giftsOf([set("g2", balls)])).toEqual({ rows: [{ label: "發球失誤", per: 8 }, { label: "其他", per: 12 }], people: ["x2", "s1"] });
    const how = (n, k, who) => times(n, ra(false, false, "usGift", "good", { how: k, who }));
    const more = giftsOf([set("g2", [...how(4, "atk", "x1"), ...how(3, "set", "s1"), ...how(2, "call", "__team"), ...how(1, "blk", "m1"), ...how(1, "none", "x2"), ...how(1, "atk", "gone")])], (id) => id !== "gone");
    expect(more.rows).toEqual([{ label: "攻擊失誤", per: 5 }, { label: "舉球失誤", per: 3 }, { label: "沒喊到", per: 2 }, { label: "其他", per: 2 }]);
    expect(more.people).toEqual(["x1", "s1", "m1"]);
  });
  it("先練少四分之一失誤以後，每局多最多分的那一項", () => {
    const worth = worthOf(recentOf(sets.slice(1), games).sets, odds);
    const gain = Object.fromEntries(worth.rows.map((r) => [r.key, r.gain]));
    expect(gain.receive).toBeCloseTo(0.25 * (20 * 0.6 + 20 * 0.05));
    expect(gain.gift).toBeCloseTo(0.25 * 12 * 0.5);
    expect(gain.serve).toBeCloseTo(0.25 * 8 * 0.5);
    expect(drillFirst(worth)).toBe("receive");
    expect(worthOf([set("g1", balls.slice(0, 20))], odds)).toMatchObject({ enough: false, rows: [] });
    expect(drillFirst(worthOf([], odds))).toBe(null);
  });
  it("「練什麼」的建議跟分析頁同一個答案；沒有比賽就照練習的進步", () => {
    expect(adviceOf([], undefined, "receive")).toEqual({ text: "", first: { key: "receive", label: "接發" } });
    expect(adviceOf([], undefined, null).first).toBe(null);
  });
  it("誰先上：照分數排，差不到 0.3 寫差不多，沒打過的另外列", () => {
    const score = { x1: 1, x2: 0.4, x3: 0.2, s1: 1, s2: 0, m1: 0 };
    const values = { valueOf: (id) => score[id], seen: (id) => id !== "m2", ballsOf: () => 50 };
    const by = Object.fromEntries(firstUp(roster, "砲中(雙)", values).map((r) => [r.pos, r]));
    expect([by.大砲.first.map((x) => x.id), by.大砲.near.map((x) => x.id)]).toEqual([["x1", "x2"], ["x3"]]);
    expect([by.攔中.first.map((x) => x.id), by.攔中.fresh]).toEqual([["m1"], ["m2"]]);
    expect(by.自由).toBe(undefined);
  });
  it("一次看一個問題，點一下放進下次練習，趨勢收在下面", () => {
    const onDrill = vi.fn();
    const all = sets.slice(1);
    const page = (drills) => <AnalysisPage roster={roster} sets={all} all={all} games={games} mode="砲中(雙)" values={valuesOf(roster, all)} next={{ date: "2027-01-05", drills }} onDrill={onDrill} onSee={() => {}} />;
    const { rerender } = render(page([]));
    expect(screen.getByText("每局丟 64 分，20 分是我們能改的")).toBeTruthy();
    expect(screen.queryByText("最多的是")).toBe(null);
    press("我們能改的細項");
    expect(screen.getByRole("group", { name: "我們能改的細項" }).textContent).toBe("發球失誤8.0 分其他12.0 分最多的是x2、s1");
    press("我們能改的細項");
    expect(screen.queryByText("最多的是")).toBe(null);
    expect(screen.queryByRole("group", { name: "全隊比賽趨勢" })).toBe(null);
    press("看最近的變化和每一輪");
    expect(screen.getByRole("group", { name: "全隊比賽趨勢" })).toBeTruthy();
    press("先練什麼");
    expect(screen.getByText("先練接發")).toBeTruthy();
    press("把接發放進 1/5（二）的練習");
    expect(onDrill).toHaveBeenCalledWith("2027-01-05", "接發");
    rerender(page(["接發"]));
    expect(screen.getByText("1/5（二）的練習有接發了")).toBeTruthy();
    press("誰先上");
    press("大砲的排序");
    expect(screen.getByText(/還沒有比賽資料：x3/)).toBeTruthy();
  });
});
