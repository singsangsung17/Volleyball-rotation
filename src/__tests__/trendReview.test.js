import { describe, it, expect } from "vitest";
import { eventsOf, personTrend, teamTrend, rotationTrend } from "../domain/match/trend.js";
import { sameRounds } from "../domain/match/court.js";
import { EMPTY_PRACTICE } from "../domain/practice/practice.js";
import { addBall, lastNext, patchBall, patchReview, pubReview, publishReview, reviewState } from "../domain/practice/review.js";
import { setCount, dayOf } from "../domain/practice/squads.js";

const serves = (ok, miss) => [
  ...Array.from({ length: ok }, () => ({ rot: 0, serving: true, serverId: "p1", won: true, end: "ourKill", by: "p2", first: "good" })),
  ...Array.from({ length: miss }, () => ({ rot: 0, serving: true, serverId: "p1", won: false, end: "ourServe", by: "p1", first: "miss" })),
];
const day = (n, ok, miss, more = {}) => ({ teamId: "t", gameId: `g${n}`, setNo: 1, input: "quick", court: ["p1", "p2", "p3", "p4", "p5", "p6"], startedAt: n, rallies: serves(ok, miss), ...more });
const games = [1, 2, 3, 4, 5].map((n) => ({ id: `g${n}`, name: `第${n}次`, date: `2027-01-0${n}`, kind: n === 5 ? "練習賽" : "友誼賽" }));

describe("趨勢", () => {
  const sets = [day(4, 9, 1), day(1, 3, 3), day(2, 2, 2), day(3, 4, 1), day(5, 5, 0)];
  it("最近 3 次跟之前比，照日期排，不是照存的順序", () => {
    const serve = personTrend("p1", eventsOf(sets, games))[0];
    expect(serve.now).toEqual({ part: 18, total: 20, pct: 90 });
    expect(serve.before).toEqual({ part: 5, total: 10, pct: 50 });
    expect(serve.enough).toBe(true);
    expect(serve.dots.map((d) => d.pct)).toEqual([50, 50, 80, 90, 100]);
    expect(teamTrend(eventsOf(sets, games))[0].now).toEqual(serve.now);
  });
  it("任一邊不到 10 球就不比", () => {
    expect(personTrend("p1", eventsOf(sets.slice(0, 4), games))[0].enough).toBe(false);
  });
  it("練習和比賽可以分開看，不認得的比賽不算", () => {
    expect(eventsOf(sets, games, "practice").map((e) => e.id)).toEqual(["g5"]);
    expect(eventsOf(sets, games, "game")).toHaveLength(4);
    expect(eventsOf([day(9, 1, 1)], games)).toEqual([]);
  });
  it("先接發退一格開始的局，每一輪跟先發球的局對齊；不同人的局不動", () => {
    const ids = ["p1", "p2", "p3", "p4", "p5", "p6"];
    const one = (court, rot, serving) => ({ court, rallies: [{ rot, serving, won: true }] });
    const sets = [one(["p6", ...ids.slice(0, 5)], 1, false), one(ids, 0, true), one(["z", ...ids.slice(1)], 2, true), one(ids, 3, true)];
    expect(sameRounds(sets).map(([ra]) => ra.rot)).toEqual([0, 0, 2, 3]);
    expect(sameRounds(sets.slice(0, 1))[0][0].rot).toBe(1);
  });
  it("每一輪只加跟最後一局同一組先發、同一種陣形的局", () => {
    const six = ["p1", "p2", "p3", "p4", "p5", "p6"];
    const list = [day(3, 4, 1, { mode: "輪舉" }), day(4, 9, 1, { mode: "單舉", court: [...six.slice(0, 5), "z"] }), day(4, 2, 0, { mode: "砲中(雙)", setNo: 2 }), day(5, 5, 0, { mode: "輪舉", court: [...six.slice(1), "p1"] })];
    const { rots, sets: n, balls } = rotationTrend(eventsOf(list, games));
    expect([n, balls, rots.reduce((a, r) => a + r.net, 0)]).toEqual([2, 10, 8]);
    expect(rotationTrend([])).toMatchObject({ sets: 0, balls: 0 });
  });
  it("練習分兩隊算同一次，每一輪只加最近 3 次", () => {
    const two = [day(5, 5, 0, { squad: 1 }), day(5, 3, 2, { squad: 2 })];
    expect(eventsOf(two, games)[0].sets).toHaveLength(2);
    expect(rotationTrend(eventsOf(sets, games)).rots[0].net).toBe(16);
  });
});

describe("檢討", () => {
  const ball = { set: "s1", ri: 3, at: 99 };
  it("只發布選了學妹看得到的球，之後改草稿不會動到發布的", () => {
    let p = patchReview(EMPTY_PRACTICE, "g1", (r) => addBall(addBall(r, ball), { set: "s1", ri: 4 }));
    p = patchReview(p, "g1", (r) => ({ ...patchBall(r, 0, { note: "沒人喊", show: true }), next: "先喊" }));
    expect(pubReview(p, "g1")).toBe(null);
    p = publishReview(p, "g1", 7);
    expect(pubReview(p, "g1")).toEqual({ balls: [{ ...ball, note: "沒人喊" }], next: "先喊", at: 7 });
    expect(reviewState(p, "g1")).toBe("same");
    const q = patchReview(p, "g1", (r) => patchBall(r, 0, { note: "改過" }));
    expect(reviewState(q, "g1")).toBe("changed");
    expect(pubReview(q, "g1").balls[0].note).toBe("沒人喊");
  });
  it("下次練什麼會帶進下次分隊的提醒", () => {
    const p = publishReview(patchReview(EMPTY_PRACTICE, "g1", (r) => ({ ...r, next: "先喊" })), "g1", 7);
    expect(lastNext(p)).toBe("先喊");
    expect(dayOf(setCount(p, "2027-01-08", 1), "2027-01-08").teams[0].note).toBe("先喊");
  });
});
