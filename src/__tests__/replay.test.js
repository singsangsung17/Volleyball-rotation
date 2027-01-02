import { describe, it, expect } from "vitest";
import { applyAction, replay } from "../domain/match/match.js";
import { recordQuick, nameLast, howLast, markFirst, waitingFor, firstChoices, changeRally, dropRally, addRally, flipServe, stepBack, summaryOf, reopenSet, QUICK, TEAM } from "../domain/match/quick.js";

const COURT = ["a", "b", "c", "d", "e", "f"];
const serverAt = (rot) => COURT[rot % 6];
const begin = (input, serving) => ({
  input, target: 25, us: 0, them: 0, rot: 0, serving, serveCount: 0, serverId: null,
  page: input === "quick" ? "quick" : serving ? "serve" : "recv", marks: [], rallies: [], winner: null, court: COURT,
});
const quick = (serving, kinds) => kinds.reduce((m, k, i) => recordQuick(m, k, m.serving ? serverAt(m.rot) : null, i + 1), begin("quick", serving));
const mix = Array.from({ length: 30 }, (_, i) => Object.keys(QUICK)[(i * 7 + (i >> 2)) % 6]);
const facts = (m) => ({
  score: [m.us, m.them], rot: m.rot, serving: m.serving, count: m.serveCount, page: m.page, winner: m.winner,
  rallies: m.rallies.map((r) => [r.rot, r.serving, r.serverId, r.serveCount, r.won, r.end]),
});

describe("改記錯的球", () => {
  it.each([true, false])("重算的結果，跟一球一球記的完全一樣（先發球：%s）", (serving) => {
    const m = quick(serving, mix);
    expect(facts(replay(m, m.rallies, serverAt))).toEqual(facts(m));
    let d = begin("draw", serving);
    mix.forEach((_, i) => {
      if (d.page === "serve") d = applyAction(d, { page: "serve", kind: i % 3 ? "in" : "miss", serverId: serverAt(d.rot) });
      if (d.page === "recv") d = applyAction(d, { page: "recv", mark: { kind: i % 4 ? "o" : "x" } });
      if (d.page === "def") d = applyAction(d, { page: "def", mark: { kind: i % 5 ? "o" : "x" } });
      if (d.page === "atk") d = applyAction(d, { page: "atk", mark: { kind: i % 2 ? "v" : "x" } });
    });
    expect(d.rallies.length).toBeGreaterThan(15);
    expect(facts(replay(d, d.rallies, serverAt))).toEqual(facts(d));
  });

  it("改、刪、補任何一球，都等於一開始就記對", () => {
    const m = quick(false, mix);
    mix.forEach((_, i) => {
      const fixed = mix.map((k, j) => (j === i ? "usGift" : k));
      expect(facts(changeRally(m, i, { end: "usGift" }, serverAt))).toEqual(facts(quick(false, fixed)));
      expect(facts(dropRally(m, i, serverAt))).toEqual(facts(quick(false, mix.filter((__, j) => j !== i))));
      expect(facts(addRally(m, i, "oppMiss", serverAt))).toEqual(facts(quick(false, [...mix.slice(0, i), "oppMiss", ...mix.slice(i)])));
    });
    expect(facts(flipServe(m, serverAt))).toEqual(facts(quick(true, mix)));
  });

  it("發球權變了，原本記的一傳不再算；沒變的留著", () => {
    let m = begin("quick", true);
    m = markFirst(nameLast(recordQuick(m, "usKill", "a", 1), "b"), "good");
    m = markFirst(nameLast(recordQuick(m, "usKill", "a", 2), "c"), "good");
    const out = changeRally(m, 0, { end: "themKill" }, serverAt);
    expect(out.rallies.map((r) => [r.who, r.first])).toEqual([["b", "good"], ["c", "none"]]);
    expect(changeRally(m, 0, { who: "d" }, serverAt).rallies.map((r) => [r.who, r.first])).toEqual([["d", "good"], ["c", "good"]]);
  });

  it("上一步可以一路退到零", () => {
    let m = markFirst(nameLast(quick(false, ["oppMiss", "usGift"]), TEAM), "plain");
    const labels = [];
    for (let s = stepBack(m, serverAt); s; s = stepBack(m, serverAt)) { labels.push(s.label); m = s.run(); }
    expect(labels).toEqual(["第一球", "點名字", "我們能改", "撿到"]);
    expect(facts(m)).toEqual(facts(begin("quick", false)));
  });

  const last = (m) => m.rallies[m.rallies.length - 1];
  it("我們能改先問原因：發球點一下就記完，接發點完人就記完，其他照舊問第一球", () => {
    const miss = quick(true, ["usGift"]);
    expect(waitingFor(last(miss))).toBe("how");
    const served = howLast(miss, "serve");
    expect([waitingFor(last(served)), last(served).who, last(served).first]).toEqual([null, "a", "miss"]);
    expect(stepBack(served, serverAt).label).toBe("發球失誤");
    expect(waitingFor(last(stepBack(served, serverAt).run()))).toBe("how");

    const got = howLast(quick(false, ["usGift"]), "recv");
    expect(waitingFor(last(got))).toBe("who");
    const named = nameLast(got, "c");
    expect([waitingFor(last(named)), last(named).first, last(named).firstBy]).toEqual([null, "miss", "c"]);
    expect("firstBy" in last(nameLast(got, TEAM))).toBe(false);
    expect(waitingFor(last(stepBack(named, serverAt).run()))).toBe("who");

    const hit = nameLast(howLast(quick(false, ["usGift"]), "atk"), "b");
    expect([waitingFor(last(hit)), firstChoices(last(hit)).map(([k]) => k)]).toEqual(["first", ["good", "plain"]]);
    const labels = [];
    for (let m = hit, s = stepBack(m, serverAt); s; s = stepBack(m, serverAt)) { labels.push(s.label); m = s.run(); }
    expect(labels).toEqual(["點名字", "怎麼失誤的", "我們能改"]);
  });

  it("事後改原因，是誰和第一球跟著對；改成別的結果或換人發球，不會留下不合的原因", () => {
    const m = howLast(quick(true, ["usGift"]), "serve");
    const hit = last(changeRally(m, 0, { how: "atk" }, serverAt));
    expect([hit.how, hit.who, hit.first]).toEqual(["atk", "a", "none"]);
    expect(last(changeRally(changeRally(m, 0, { how: "atk" }, serverAt), 0, { how: "serve" }, serverAt))).toMatchObject({ how: "serve", who: "a", first: "miss" });
    expect("how" in last(changeRally(m, 0, { end: "themKill" }, serverAt))).toBe(false);
    expect(last(flipServe(m, serverAt))).toMatchObject({ how: "none", first: "none" });
    const got = nameLast(howLast(quick(false, ["usGift"]), "recv"), "c");
    expect(last(changeRally(got, 0, { who: "d" }, serverAt))).toMatchObject({ who: "d", first: "miss", firstBy: "d" });
  });

  it("全隊的失誤算進我們能改，不算在任何人身上", () => {
    const s = summaryOf(nameLast(quick(true, ["usGift"]), TEAM).rallies);
    expect(s.groups.usGift).toEqual([0]);
    expect(Object.keys(s.players)).toEqual([TEAM]);
  });

  it("存好的局打開後，跟結束前一樣", () => {
    const m = quick(false, mix);
    expect(facts(reopenSet({ ...m, input: "quick" }, serverAt))).toEqual(facts(m));
  });
});
