import { describe, it, expect } from "vitest";
import { teamToRows, teamFromRows, setToRows, setFromRows, gameToRow, gameFromRow, isSave } from "../../server/src/mapping.js";
import { DEFAULT_TEAMS, newTeam, switchMode } from "../domain/team/team.js";
import { MODE_KEYS } from "../foundation/constants.js";
import { applyAction } from "../domain/match/match.js";
import { newGame } from "../domain/match/game.js";
import { recordQuick, nameLast } from "../domain/match/quick.js";
import { STORAGE_V } from "../data/storage.js";

const wire = (v) => JSON.parse(JSON.stringify(v));
const teamTrip = (t) => {
  const r = wire(teamToRows(t, 0));
  return teamFromRows(r);
};
const setTrip = (s, live) => {
  const r = wire(setToRows(s, 0, live));
  return setFromRows(r);
};

const playMatch = () => {
  let m = {
    name: "友誼賽", startedAt: 1000, court: ["a", "b", "c", "d", "e", "f"], us: 0, them: 0, rot: 0, serving: true,
    serveCount: 0, serverId: null, page: "serve", marks: [], rallies: [], winner: null,
  };
  const mark = (kind, src) => ({ kind, x: 0.123, y: 0.456, dir: "L", src, playerId: "a", dist: 0.05 });
  [
    { page: "serve", kind: "ok", serverId: "a", at: 1100 },
    { page: "def", kind: "touch", by: null, at: 1200 },
    { page: "def", mark: mark("o", "def"), at: 1300 },
    { page: "atk", mark: mark("v", "atk"), at: 1400 },
    { page: "serve", kind: "miss", serverId: "b", at: 1500 },
    { page: "recv", mark: mark("o", "recv"), at: 1600 },
  ].forEach((a) => { m = applyAction(m, a); });
  return m;
};

describe("後端：存檔與資料表互轉", () => {
  it("預設隊伍存進資料表再讀回來，內容一樣", () => {
    expect(teamTrip(DEFAULT_TEAMS[0])).toEqual(DEFAULT_TEAMS[0]);
  });

  it("每一種模式的隊伍都能原樣讀回來", () => {
    MODE_KEYS.forEach((mode) => {
      const base = { ...newTeam("測試隊"), pri: { "0:L": "p1" }, tweaks: { "0:recv:1": [0.1, 0.2] }, liberoId: "p7" };
      base.roster = Array.from({ length: 7 }, (_, i) => ({ id: `p${i + 1}`, name: `球員${i + 1}`, role: "", libero: i === 6 }));
      base.court = ["p1", "p2", null, "p4", "p5", "p6"];
      const t = switchMode(base, mode);
      expect(teamTrip(t)).toEqual(t);
    });
  });

  it("場上有名單裡沒有的球員時，當成空位", () => {
    const t = { ...newTeam("測試隊"), court: ["gone", null, null, null, null, null] };
    expect(teamTrip(t).court).toEqual([null, null, null, null, null, null]);
  });

  it("記錄中的比賽讀回來，內容一樣", () => {
    const m = playMatch();
    expect(m.rallies).toHaveLength(2);
    expect(m.marks).toHaveLength(1);
    expect(setTrip(m, true)).toEqual(m);
  });

  it("打完的一局讀回來，內容一樣", () => {
    const m = playMatch();
    const s = {
      at: 2000, teamId: "t1", teamName: "測試隊", name: m.name, us: m.us, them: m.them, rallies: m.rallies,
      startedAt: 1000, endedAt: 2000, names: { a: "甲", b: "乙" },
    };
    expect(setTrip(s, false)).toEqual(s);
  });

  it("球員資料、比賽和按兩下記的局讀回來，內容一樣", () => {
    const t = { ...newTeam("測試隊"), liberoId: "p1", roster: [{ id: "p1", name: "甲", role: "", wish1: "大砲", wish2: "自由", number: 7, height: 170.5, reach: 265, jump: 190, flex: -3.5, sprint: 15.2, can: ["攔中"], ability: { rcv: 3, iq: 1 }, hand: "左手" }] };
    expect(teamTrip(t)).toEqual(t);
    const g = newGame("t1", { name: "系際盃", date: "2026-12-29", opponent: "資管系", kind: "正式比賽", bestOf: 5 });
    expect(gameFromRow(wire(gameToRow(g, 0)))).toEqual(g);
    let m = { ...playMatch(), rallies: [], marks: [], page: "quick", input: "quick", gameId: g.id, setNo: 2, target: 25, teamId: "t1", winner: null };
    m = nameLast(recordQuick(m, "usKill", "a", 1), "a");
    m = nameLast(recordQuick(m, "usGift", "a", 2), null);
    m = recordQuick(m, "oppMiss", null, 3);
    expect(setTrip(m, true)).toEqual(m);
  });

  it("看得出不是存檔的內容", () => {
    expect(isSave({ v: STORAGE_V, teams: DEFAULT_TEAMS, sets: [] })).toBe(true);
    [null, [], {}, { v: STORAGE_V }, { v: "18", teams: [] }, { v: STORAGE_V, teams: [{}] }, { v: STORAGE_V, teams: [], sets: {} }]
      .forEach((d) => expect(isSave(d)).toBe(false));
  });
});
