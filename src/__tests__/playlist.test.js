import { describe, it, expect } from "vitest";
import { listIdOf, readList, listProblems, addList } from "../domain/match/playlist.js";
import { videoFor } from "../domain/match/game.js";

const today = "2026-12-29";
const clip = (i) => `clip${String(i).padStart(7, "0")}`;
const read = (titles, o = {}) => readList(titles.map((title, i) => ({ clip: clip(i), title })), { today, ...o });
const one = (title, o) => { const r = read([title], o)[0]; return [r.date, r.opponent, r.setNo]; };

describe("匯入播放清單", () => {
  it("看得懂播放清單的連結", () => {
    const id = "PLabcdefghijkl_-12";
    expect(listIdOf(`https://www.youtube.com/playlist?list=${id}`)).toBe(id);
    expect(listIdOf(`youtu.be/abcdefghijk?list=${id}&si=x`)).toBe(id);
    expect(listIdOf(`https://www.youtube.com/watch?v=abcdefghijk&list=${id}`)).toBe(id);
    expect(listIdOf("https://youtu.be/abcdefghijk")).toBe(null);
    expect(listIdOf(`https://example.com/?list=${id}`)).toBe(null);
  });

  it.each([
    ["2026/12/05 系際盃 資管 vs 資工 第一局", ["2026-12-05", "資工", 1]],
    ["2026-12-05 資工 VS 資管 第2局", ["2026-12-05", "資工", 2]],
    ["20261205 資管對電機 set3", ["2026-12-05", "電機", 3]],
    ["1205 vs電機 G1", ["2026-12-05", "電機", 1]],
    ["12/5 vs. 國企 1局", ["2026-12-05", "國企", 1]],
    ["12月5日【系際盃】資管 v.s. 法律（第三局）", ["2026-12-05", "法律", 3]],
    ["115.12.05 系際盃vs資工 第１局", ["2026-12-05", "資工", 1]],
    ["2026系際盃 1/3 對戰 外文 男排 第2局 25:20", ["2026-01-03", "外文", 2]],
    ["12/30 vs 會計 三局兩勝 全場", ["2025-12-30", "會計", null]],
    ["12/5 會計 第1局", ["2026-12-05", "會計", 1]],
    ["系際盃資管vs會計 12/5 第1局", ["2026-12-05", "會計", 1]],
    ["12.5 vs 資工 1.3", ["2026-12-05", "資工", 3]],
    ["12/5 Game1 Set2 vs 資工", ["2026-12-05", "資工", 2]],
    ["練球花絮", ["", "", null]],
  ])("%s", (title, want) => {
    const got = one(title, { team: "資管男排", cup: "2026 系際盃" });
    if (title === "練球花絮") expect([got[0], got[2]]).toEqual(["", null]);
    else expect(got).toEqual(want);
  });

  it("不知道自己是哪一隊時，每支都出現的那一隊就是我們", () => {
    expect(read(["12/5 資工 vs 資管 第1局", "12/6 電機 vs 資管 第1局"], { team: "新隊" }).map((r) => r.opponent)).toEqual(["資工", "電機"]);
  });

  it("同一天同一個對手併成一場，每一局有自己的影片，再匯入一次不會重複", () => {
    const titles = ["12/5 vs 資工 第1局", "12/5 vs 資工 第2局", "12/6 vs 電機"];
    const rows = read(titles);
    expect(listProblems(rows)).toEqual([null, null, null]);
    const { games, made } = addList([], "t1", "系際盃", rows);
    expect(made).toBe(2);
    expect(games.map((g) => [g.name, g.date, g.opponent, g.bestOf])).toEqual([["系際盃", "2026-12-05", "資工", 3], ["系際盃", "2026-12-06", "電機", 3]]);
    expect([1, 2, 3].map((n) => videoFor(games[0], n))).toEqual([`https://youtu.be/${clip(0)}`, `https://youtu.be/${clip(1)}`, ""]);
    expect(videoFor(games[1], 2)).toBe(`https://youtu.be/${clip(2)}`);
    const again = read([...titles, "12/5 vs 資工 第3局"], { games });
    expect(again.map((r) => r.on)).toEqual([false, false, false, true]);
    const more = addList(games, "t1", "系際盃", again);
    expect([more.made, more.filled, more.games.length]).toEqual([0, 1, 2]);
    expect(videoFor(more.games[0], 3)).toBe(`https://youtu.be/${clip(3)}`);
  });

  it("沒有日期、同一場有兩支同一局，會說出來", () => {
    const rows = read(["vs 資工 第1局", "12/5 vs 資工 第1局", "12/5 vs 資工 第1局"]);
    expect(listProblems(rows)).toEqual(["認不出日期，請填日期", "同一場有兩支第 1 局", "同一場有兩支第 1 局"]);
  });

  it.each([
    "1-2", "1－2", "1–2", "1—2", "1 - 2", "1.2", "1．2", "1、2", "1之2", "1 之 2", "一之二", "一-二", "一、二", "一點二", "1點2", "ㄧ之二",
    "1_2", "1~2", "1:2", "1：2", "(1-2)", "【1-2】", "第1-2局", "第一場第二局", "第1場-2", "G1-2", "1一2", "1 2", "1x2".replace("x", "・"), "1·2",
  ])("「%s」認得出是第 2 局", (mark) => {
    [`12/5 vs 資工 ${mark}`, `${mark} 12/5 資管 vs 資工`, `20261205 系際盃 資管vs資工${/^[\dG]/.test(mark) ? " " : ""}${mark}`, `12/05 資工 ${mark}`].forEach((title) => {
      expect([title, ...one(title, { team: "資管男排", cup: "2026 系際盃" })]).toEqual([title, "2026-12-05", "資工", 2]);
    });
  });

  it("第一個數字不一樣，就是不同場；同一天打同一隊兩場也分得開", () => {
    const rows = read(["12/5 vs 資工 1-1", "12/5 vs 資工 1-2", "12/5 vs 資工 2-1", "12/5 vs 電機 3-1"]);
    expect(listProblems(rows)).toEqual([null, null, null, null]);
    const { games } = addList([], "t1", "系際盃", rows);
    expect(games.map((g) => [g.name, g.opponent, Object.keys(g.videos)])).toEqual([
      ["系際盃 第 1 場", "資工", ["1", "2"]], ["系際盃 第 2 場", "資工", ["1"]], ["系際盃", "電機", ["1"]]]);
    const more = addList(games, "t1", "系際盃", read(["12/5 vs 資工 2-2"]));
    expect([more.made, more.filled, Object.keys(more.games[1].videos)]).toEqual([0, 1, ["1", "2"]]);
  });

  it("比分、三局兩勝、日期不會被當成第幾局", () => {
    expect(one("12/5 vs 資工 25-20")[2]).toBe(null);
    expect(one("12/5 vs 資工 2:1勝")[2]).toBe(null);
    expect(one("12/5 vs 資工 三局兩勝")[2]).toBe(null);
    expect(one("2026-12-05 vs 資工")).toEqual(["2026-12-05", "資工", null]);
    expect(one("2026系際盃 1205 vs 資工 1-3")).toEqual(["2026-12-05", "資工", 3]);
  });
});
