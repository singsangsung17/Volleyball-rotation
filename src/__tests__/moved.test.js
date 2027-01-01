import { describe, expect, it } from "vitest";
import { anchorNews, clearMoves, lastMover, logAnchors, moveSpot, newsLine, newsOf, outwardMoves, resetSpots, seenId, setWhy, shotsOf, startSpots } from "../domain/team/moved.js";
import { DEFAULT_ANCHORS } from "../domain/team/anchors.js";
import { rotateTeam } from "../domain/team/team.js";
import { lineupFor } from "../domain/practice/arrange.js";

const T = 1_800_000_000_000;
const MIN = 60_000;
const team = { court: ["a", "b", "c", "d", "e", "f"], tweaks: {}, slotRot: 0 };
const move = (t, xy, by, at, pos = 3, base = [0.2, 0.6]) => moveSpot(t, { r: 1, scene: "recv", pos, xy, base, by, at });
const reset = (t, by, at) => resetSpots(t, { r: 1, scene: "recv", base: { 3: [0.2, 0.6] }, by, at });

describe("誰移動了誰", () => {
  it("別人移的才算，看過就不再出現，再移又會出現", () => {
    let t = move(move(team, [0.3, 0.6], "小荷", T), [0.4, 0.5], "小荷", T + 1000);
    const [x, ...rest] = newsOf(t, "我", []);
    expect(rest).toEqual([]);
    expect(x).toMatchObject({ r: 1, scene: "recv", pos: 3, prev: [0.2, 0.6], to: [0.4, 0.5], who: "d", by: "小荷" });
    expect(newsOf(t, "小荷", [])).toEqual([]);
    expect(newsOf(t, null, [])).toEqual([]);
    const seen = [seenId(x)];
    expect(newsOf(t, "我", seen)).toEqual([]);
    t = move(t, [0.6, 0.5], "小荷", T + 20 * MIN);
    expect(newsOf(t, "我", seen)[0]).toMatchObject({ prev: [0.4, 0.5], to: [0.6, 0.5], from: [0.2, 0.6] });
  });

  it("我移過、別人再移，只寫別人那一段；預設改了也記得原本在哪", () => {
    const t = move(move(team, [0.4, 0.5], "我", T), [0.7, 0.5], "小荷", T + 1000, 3, [0.9, 0.9]);
    expect(newsOf(t, "我", [])[0].prev).toEqual([0.4, 0.5]);
    expect(startSpots(t)).toEqual({ "1:recv:3": [0.2, 0.6] });
    expect(lastMover(t, 1, "recv").by).toBe("小荷");
  });

  it("別人還原我移過的，也會告訴我；自己移完馬上還原就當沒發生", () => {
    const mine = setWhy(move(team, [0.4, 0.5], "我", T), 1, "recv", "補中間");
    const t = reset(mine, "小荷", T + 1000);
    expect([t.tweaks, t.why, startSpots(t)]).toEqual([{}, {}, {}]);
    expect(newsOf(t, "我", [])[0]).toMatchObject({ prev: [0.4, 0.5], to: [0.2, 0.6], gone: true });
    expect(reset(mine, "我", T + 1000).moved).toEqual({});
  });

  it("以前存的移動沒有記是誰，不會算成別人移的", () => {
    const old = { ...team, tweaks: { "1:recv:3": [0.4, 0.5] } };
    expect([newsOf(old, "我", []), startSpots(old), lastMover(old, 1, "recv")]).toEqual([[], {}, null]);
    expect(move(old, [0.5, 0.5], "小荷", T).moved["1:recv:3"]).toMatchObject({ from: [0.2, 0.6], prev: [0.4, 0.5] });
  });

  it("輪轉一格，紀錄和原因跟著走；換陣形或只清接發，就一起清掉", () => {
    const t = setWhy(move(team, [0.4, 0.5], "小荷", T), 1, "recv", "補中間");
    const turned = rotateTeam(t, 1);
    expect([Object.keys(turned.moved), turned.why, newsOf(turned, "我", [])[0].who]).toEqual([["0:recv:3"], { "0:recv": "補中間" }, "d"]);
    expect(clearMoves(t, "recv")).toMatchObject({ tweaks: {}, moved: {}, why: {} });
    expect(clearMoves(t, "d3")).toEqual(t);
    const base = { ...t, mode: "砲中(雙)", recvMode: "R3" };
    expect(lineupFor(base, "砲中(雙)", team.court).moved).toEqual(t.moved);
    expect(lineupFor(base, "單舉", team.court)).toMatchObject({ tweaks: {}, moved: {}, why: {} });
  });

  it("發給大家的只留原本的位置，不帶名字和原因", () => {
    const t = setWhy(move(team, [0.4, 0.5], "小荷", T), 1, "recv", "補中間");
    expect(outwardMoves(t)).toEqual({ ...team, tweaks: t.tweaks, moved: { "1:recv:3": { from: [0.2, 0.6] } } });
    expect(outwardMoves(outwardMoves(t))).toEqual(outwardMoves(t));
    expect(outwardMoves(team)).toEqual(team);
  });

  it("改預設站位會記下改了哪一張、原本在哪；那一行字寫得出是誰", () => {
    const next = JSON.parse(JSON.stringify(DEFAULT_ANCHORS));
    next.recv.R3.P4[3] = [0.5, 0.5];
    const log = logAnchors(undefined, DEFAULT_ANCHORS, next, "小荷", T);
    expect(Object.keys(log)).toEqual(["recv.R3.P4"]);
    const sets = anchorNews(log, next, "我", []);
    expect(sets[0]).toMatchObject({ key: "recv.R3.P4", by: "小荷" });
    expect([anchorNews(log, next, "小荷", []), anchorNews(log, next, "我", [seenId(sets[0])]), anchorNews(log, DEFAULT_ANCHORS, "我", [])]).toEqual([[], [], []]);
    const news = newsOf(move(move(team, [0.4, 0.5], "小荷", T), [0.6, 0.9], "小荷", T, 6, [0.5, 0.6]), "我", []);
    expect(newsLine(news, sets, (x) => x)).toBe("小荷移動了 2 個人，小荷改了預設站位");
    expect(newsLine([], [], (x) => x)).toBe("");
    expect(shotsOf(news)).toHaveLength(1);
  });
});
