import { describe, it, expect } from "vitest";
import { dateOf, gameProblem, setProblem, nextSetNo, targetOf, gameScore, setsOf, gamesFromSets } from "../domain/match/game.js";
import { QUICK, groupOf, whoOf, recordQuick, nameLast, rankPlayers, summaryOf, conclusionOf } from "../domain/match/quick.js";
import { upgradeSave, STORAGE_V } from "../data/storage.js";
import { onCourt, formation, checkLegal, SCENES } from "../domain/rotation/rotation.js";
import { DEFAULT_ANCHORS } from "../domain/team/anchors.js";
import { newTeam, switchMode } from "../domain/team/team.js";

const live = (over = {}) => ({
  us: 0, them: 0, rot: 0, serving: true, serveCount: 0, serverId: null, page: "quick", input: "quick",
  target: 25, marks: [], rallies: [], winner: null, ...over,
});
const play = (m, ends) => ends.reduce((x, [end, who]) => {
  const next = recordQuick(x, end, "s1", 0);
  return who === undefined ? next : nameLast(next, who);
}, m);

describe("開比賽的必填和局數", () => {
  it("沒填名稱或日期不能建立", () => {
    expect(gameProblem({ name: " ", date: "2026-12-29" })).toBe("請填比賽名稱");
    expect(gameProblem({ name: "系際盃", date: "" })).toBe("請選比賽日期");
    expect(gameProblem({ name: "系際盃", date: "2026-12-29" })).toBe(null);
  });

  it("第幾局不能空白、重複，也不能超過賽制", () => {
    const game = { id: "g", bestOf: 3 };
    const sets = [{ gameId: "g", setNo: 1 }];
    expect(setProblem(game, sets, 0)).toBe("請填第幾局");
    expect(setProblem(game, sets, 1)).toBe("第 1 局已經記過了");
    expect(setProblem(game, sets, 4)).toBe("這場是三局兩勝，沒有第 4 局");
    expect(setProblem(game, sets, 2)).toBe(null);
    expect(nextSetNo(sets, "g")).toBe(2);
  });

  it("決勝局打 15 分，其他局和只打一局打 25 分", () => {
    expect([targetOf(3, 2), targetOf(3, 3), targetOf(5, 5), targetOf(1, 1)]).toEqual([25, 15, 15, 25]);
  });

  it("局數只算這場的，平手的局不算", () => {
    const sets = [
      { gameId: "g", setNo: 2, us: 20, them: 25 }, { gameId: "g", setNo: 1, us: 25, them: 20 },
      { gameId: "g", setNo: 3, us: 3, them: 3 }, { gameId: "x", setNo: 1, us: 25, them: 0 },
    ];
    expect(gameScore(sets, "g")).toEqual({ us: 1, them: 1 });
    expect(setsOf(sets, "g").map((x) => [x.setNo, x._i])).toEqual([[1, 1], [2, 0], [3, 2]]);
  });
});

describe("按兩下記一球", () => {
  it("得分、換發和輪轉跟規則一樣", () => {
    const m = play(live(), [["usGift", "a"], ["oppMiss"], ["usKill", "b"]]);
    expect([m.us, m.them, m.rot, m.serving, m.page]).toEqual([2, 1, 1, true, "quick"]);
    expect(m.rallies.map((x) => [x.rot, x.serving, x.won, x.who])).toEqual([
      [0, true, false, "a"], [0, false, true, undefined], [1, true, true, "b"],
    ]);
  });

  it("接發方得分才輪轉，第 6 輪之後回到第 1 輪", () => {
    const m = play(live({ rot: 5, serving: false }), [["usKill", "a"]]);
    expect([m.rot, m.serving]).toEqual([0, true]);
  });

  it("打到目標分而且贏 2 分才結束", () => {
    expect(play(live({ us: 14, them: 14, target: 15 }), [["usKill"]]).winner).toBe(null);
    const done = play(live({ us: 14, them: 13, target: 15 }), [["usKill"]]);
    expect([done.winner, done.page]).toEqual(["us", "done"]);
    expect(play(live({ us: 14, them: 13 }), [["usKill"]]).winner).toBe(null);
  });

  it("統計把每一球都算進去，沒點名字算不確定", () => {
    const m = play(live(), [["usKill", "a"], ["usKill", null], ["usGift", "a"], ["themKill", "b"], ["themUnsure"], ["usGift", "b"]]);
    const s = summaryOf(m.rallies);
    expect([s.total, s.us, s.them]).toEqual([6, 2, 4]);
    expect(Object.values(s.groups).flat().sort()).toEqual([0, 1, 2, 3, 4, 5]);
    expect(s.players.a).toEqual({ usKill: [0], usGift: [2], themKill: [] });
    expect(s.players.__none.usKill).toEqual([1]);
    expect(s.rots.reduce((n, r) => n + r.won + r.lost, 0)).toBe(6);
    expect(conclusionOf(s)).toContain("失 4 分，其中 2 分是我們能改的");
  });

  it("超過一半不知道怎麼丟的，就不下結論", () => {
    const m = play(live(), [["themUnsure"], ["themUnsure"], ["usGift", "a"]]);
    expect(conclusionOf(summaryOf(m.rallies))).toContain("看不出原因");
  });

  it("用畫的記的球也分得進四種", () => {
    expect(groupOf({ end: "ace", won: true })).toBe("usKill");
    expect(groupOf({ end: "serveMiss", won: false })).toBe("usGift");
    expect(whoOf({ end: "ace", serverId: "z" })).toBe("z");
    expect(whoOf({ end: "defMiss", marks: [{ playerId: "q" }] })).toBe("q");
    expect(Object.keys(QUICK)).toHaveLength(6);
  });
});

describe("點名字時場上是誰", () => {
  const lineup = ["a", "b", "c", "d", "e", "f"].map((id) => ({ id, role: "大砲" }));
  it("前排在上、後排在下，照輪轉換位置", () => {
    expect(onCourt(lineup, 0, true).map((x) => [x.pos, x.e.id])).toEqual([[4, "d"], [3, "c"], [2, "b"], [5, "e"], [6, "f"], [1, "a"]]);
    expect(onCourt(lineup, 1, true).find((x) => x.pos === 1).e.id).toBe("b");
  });
});

describe("舊存檔搬到新格式", () => {
  const at = new Date(2026, 9, 1, 10).getTime();
  const old = {
    v: 18, activeId: "t1", teams: [{ id: "t1", name: "隊", roster: [], court: [], anchors: {} }],
    sets: [
      { name: "友誼賽", teamId: "t1", startedAt: at, us: 25, them: 20, rallies: [{ end: "ace", won: true, rot: 0 }] },
      { name: "友誼賽", teamId: "t1", startedAt: at + 3600000, us: 20, them: 25, rallies: [] },
      { name: "友誼賽", teamId: "t2", startedAt: at, us: 1, them: 0, rallies: [] },
    ],
    match: { name: "友誼賽", startedAt: at + 7200000, us: 3, them: 2, rallies: [] },
  };

  it("同一隊、同一天、同一個名稱的局併成一場，內容不變", () => {
    const d = upgradeSave(JSON.stringify(old));
    expect(d.v).toBe(STORAGE_V);
    expect(d.games.map((g) => [g.teamId, g.name, g.date])).toEqual([["t1", "友誼賽", "2026-10-01"], ["t2", "友誼賽", "2026-10-01"]]);
    expect(d.sets.map((x) => x.setNo)).toEqual([1, 2, 1]);
    expect(d.sets.map(({ us, them, rallies }) => ({ us, them, rallies }))).toEqual(old.sets.map(({ us, them, rallies }) => ({ us, them, rallies })));
    expect(d.match).toMatchObject({ gameId: d.sets[0].gameId, setNo: 3, teamId: "t1", target: 25, us: 3 });
  });

  it("沒有比賽名稱就用日期當名稱", () => {
    const { games } = gamesFromSets([{ name: "", teamId: "t1", startedAt: at }], null, "t1");
    expect(games[0].name).toBe(dateOf(at));
  });
});

describe("陣容的球員排序", () => {
  it("照打下減能改排，沒有比賽數據的排最後", () => {
    const m = play(live(), [["usKill", "b"], ["usKill", "b"], ["usGift", "a"], ["usKill", "c"]]);
    expect(rankPlayers(["z", "a", "b", "c"].map((id) => ({ id })), [{ rallies: m.rallies }]).map((e) => e.id)).toEqual(["b", "c", "a", "z"]);
  });
});

describe("輪舉", () => {
  const team = switchMode({
    ...newTeam("隊"), roster: ["a", "b", "c", "d", "e", "f"].map((id) => ({ id, name: id, role: "" })), court: ["a", "b", "c", "d", "e", "f"],
  }, "輪舉");
  const at = (r, scene) => formation(team.court.map((id) => team.roster.find((e) => e.id === id)), r, scene, DEFAULT_ANCHORS, "R5", {}, "def", undefined, null, "輪舉");

  it("六輪的每一張圖都排得出來，3 號位的人站舉球的位置", () => {
    for (let r = 0; r < 6; r++) {
      SCENES.forEach((s) => {
        const f = at(r, s.id);
        expect(f.ok).toBe(true);
        expect(f.spots).toHaveLength(6);
      });
      expect(at(r, "d2").spots.find((s) => s.pos === 3).xy).toEqual(DEFAULT_ANCHORS.def["砲背(雙)"].A.C.FC);
      expect(checkLegal(at(r, "recv").spots)).toEqual([]);
    }
    expect([0, 1, 2, 3, 4, 5].map((r) => at(r, "d2").spots.find((s) => s.pos === 3).e.id)).toEqual(["c", "d", "e", "f", "a", "b"]);
  });

  it("換成別的陣形再換回來，位置會跟著改", () => {
    const four = switchMode(team, "砲背(雙)");
    expect(four.roster.map((e) => e.role)).toEqual(["舉球", "副攻", "大砲", "舉球", "副攻", "大砲"]);
    expect(switchMode(four, "輪舉").roster.every((e) => e.role === "輪舉")).toBe(true);
  });
});
