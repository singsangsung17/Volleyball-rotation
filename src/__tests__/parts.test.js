import { describe, it, expect } from "vitest";
import { noteBall, endBall, savePart, openPart, joinParts, matchedBalls, repairsOf, tallyOf, stepBackPart, choicesOf, patchBalls } from "../domain/match/parts.js";
import { recordQuick, nameLast } from "../domain/match/quick.js";
import { serverOn } from "../domain/match/court.js";
import { countedSets, gameScore } from "../domain/match/game.js";
import { serveOf, receiveOf, spikeOf, spikeRateOf } from "../domain/match/skill.js";

const court = ["a", "b", "c", "d", "e", "f"];
const base = (more) => ({
  teamId: "t", gameId: "g", setNo: 1, court, setters: null, target: 25, us: 0, them: 0, rot: 0, serving: false, serveCount: 0, serverId: null,
  marks: [], rallies: [], winner: null, startedAt: 1, ...more,
});
const server = (m) => (m.serving ? serverOn(m.rot, m.rallies.length, m) : null);
const play = (m, steps) => steps.reduce((x, f) => f(x), m);
const note = (who, kind, serve) => (m) => noteBall(m, { who, kind, ...(serve ? { serve: true } : {}) }, server(m));
const end = (won) => (m) => endBall(m, won, server(m));
const tap = (kind, who) => (m) => { const n = recordQuick(m, kind, server(m)); return who === undefined ? n : nameLast(n, who); };
const main = play(base({ input: "quick", split: true }), [tap("usKill"), tap("usUnsure"), tap("usGift"), tap("themKill", "c"), tap("usKill", "d"), tap("oppMiss")]);
const mainSet = { ...main, at: 9 };
const part = (kind, steps, more) => ({ ...base({ startedAt: 2, ...more }), ...savePart(play(base({ input: "part", part: kind, notes: [], ...more }), steps)) });
const recv = part("recv", [(m) => end(true)(note("e", "good")(m)), note("b", "ace", true), note("b", "miss", true), note("f", "miss"), (m) => end(true)(note("e", "plain")(m)), end(true)]);
const atk = part("atk", [note("c", "v"), end(true), note("d", "x"), (m) => end(false)(note("c", "o")(m)), note("a", "v"), end(true)], { startedAt: 3 });
const won = [true, true, false, false, true, true];

describe("分項目記錄", () => {
  it("三份各記各的，照第幾球合起來", () => {
    expect(recv.balls.map((b) => b.won)).toEqual(won);
    expect(atk.balls.map((b) => b.won)).toEqual(won);
    const [x, ...rest] = joinParts([mainSet, recv, atk]);
    expect(rest.every((p) => p.teamId === null && p.gameId === null)).toBe(true);
    expect(x.rallies[0]).toMatchObject({ end: "usKill", who: "c", first: "good", firstBy: "e" });
    expect(x.rallies[1]).toMatchObject({ end: "usKill", who: "b", first: "ace" });
    expect(x.rallies[2].who).toBe("d");
    expect(x.rallies[3]).toMatchObject({ end: "themKill", who: "c", first: "miss", firstBy: "f" });
    expect(x.rallies[4].who).toBe("d");
    expect(x.rallies[5].end).toBe("oppMiss");
    expect(receiveOf("e", [x]).good).toMatchObject({ part: 1, total: 2 });
    expect(serveOf("b", [x]).point).toMatchObject({ part: 1, total: 1 });
    expect(spikeOf("c", [x]).point).toMatchObject({ part: 1, total: 2 });
    expect(spikeRateOf("c", [x]).part).toBe(1);
  });
  it("原本的紀錄不動，比分和場數也不會變多", () => {
    const before = JSON.stringify(mainSet);
    const joined = joinParts([mainSet, recv, atk]);
    expect(JSON.stringify(mainSet)).toBe(before);
    const mine = joined.filter((x) => x.teamId === "t");
    expect(countedSets(mine)).toHaveLength(1);
    expect(gameScore(joined, "g")).toEqual(gameScore([mainSet], "g"));
    expect(joinParts([mainSet])[0]).toBe(mainSet);
  });
  it("攔網得分不算打下", () => {
    const blk = part("blk", [note("c", "v")]);
    const [x] = joinParts([mainSet, blk]);
    expect(x.rallies[0]).toMatchObject({ end: "blockPoint", who: "c" });
    expect(spikeRateOf("c", [x]).part).toBe(0);
  });
  it("漏一球，只算到對得上的地方；補上以後全部對上", () => {
    const short = part("atk", [end(true), end(true), end(false), note("a", "v"), end(true)]);
    expect(matchedBalls(mainSet, short)).toBe(3);
    expect(joinParts([mainSet, short])[0].rallies[4].who).toBe("d");
    const [best] = repairsOf(mainSet, short);
    expect(best).toMatchObject({ key: "add", upTo: 6 });
    expect(patchBalls(short, best.balls)).toMatchObject({ us: 4, them: 2 });
  });
  it("先發球的不一樣，接發那一份不算", () => {
    expect(matchedBalls(mainSet, { ...recv, serving: true })).toBe(0);
  });
  it("存好以後打開來改，內容一樣；上一步一次退一個", () => {
    const back = openPart(atk, serverOn);
    expect(savePart(back)).toEqual(savePart({ ...back }));
    expect(savePart(back).balls.map((b) => b.list)).toEqual(atk.balls.map((b) => b.list));
    const three = stepBackPart(openPart({ ...atk, balls: atk.balls.slice(0, 4) }, serverOn), serverOn).run();
    expect(three.rallies).toHaveLength(3);
    expect(three.notes).toEqual([{ who: "c", kind: "o" }]);
    expect(stepBackPart(three, serverOn).run().notes).toEqual([]);
  });
  it("比分已經存好再補，得分的人照那一份，不會對不上", () => {
    const m = base({ input: "part", part: "atk", notes: [], follow: won });
    expect(choicesOf(m).map(([k]) => k)).toEqual(["v", "o"]);
    expect(choicesOf(end(false)(play(m, [end(true), end(true)]))).map(([k]) => k)).toEqual(["o", "x"]);
  });
  it("每個人的次數", () => {
    expect(tallyOf(atk).find((r) => r.id === "c")).toMatchObject({ n: 2, kinds: { v: 1, o: 1 } });
    expect(tallyOf(recv).find((r) => r.serve)).toMatchObject({ id: "b", kinds: { ace: 1, miss: 1 } });
  });
});
