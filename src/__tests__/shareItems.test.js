import { describe, it, expect } from "vitest";
import { toItems, putTeams, putSets, putGames, hashOf, splitKey, LINEUP, setId } from "../data/shareItems.js";
import { canSee, canWrite, cleanBody, isChange } from "../../server/src/shareRules.js";
import { countedSets, gameScore } from "../domain/match/game.js";
import { settingsFrom, setupProblem, dbProblem } from "../../server/src/shareDb.js";
import { newTeam, newPlayer } from "../domain/team/team.js";

const team = () => ({
  ...newTeam("測試隊"), id: "t1", court: ["p1", "p2", null, null, null, null], liberoId: "p2",
  roster: [newPlayer({ id: "p1", name: "甲", role: "舉球", number: 7, height: 170, note: "加油", steps: 2, fastSteps: 0 }), newPlayer({ id: "p2", name: "乙", libero: true, back: "L" })],
});
const set = (at, by = "g1") => ({ gameId: by, setNo: 1, startedAt: at, teamId: "t1", us: 25, them: 20, rallies: [{ won: true }], names: { p1: "甲" } });
const state = () => ({ teams: [team()], activeId: "t1", match: null, sets: [set(1)], games: [{ id: "g1", teamId: "t1", name: "系際盃", date: "2026-12-29" }] });
const captain = { id: "m1", role: "captain" };
const listOf = (items) => Object.entries(items).map(([key, body]) => ({ key, body: JSON.parse(JSON.stringify(body)) }));
const where = { teamId: "t1", teamName: "測試隊" };

describe("分享的資料：拆開和合回去", () => {
  it("管理員傳出去再收回來，內容一樣", () => {
    const items = toItems(state(), "t1", captain);
    const list = listOf(items);
    const next = { match: null, teams: putTeams([], list, where), sets: putSets([], list, where), games: putGames([], list, where) };
    const again = toItems(next, "t1", captain);
    expect(Object.keys(again).sort()).toEqual(Object.keys(items).sort());
    Object.keys(items).forEach((k) => expect(hashOf(again[k])).toBe(hashOf(items[k])));
  });

  it("身體數值、志願、一句話只放在個人那一份", () => {
    const items = toItems(state(), "t1", captain);
    const open = JSON.stringify(Object.entries(items).filter(([k]) => splitKey(k).kind !== "body"));
    ["height", "note", "加油", "steps", "fastSteps", "wish1", "reach"].forEach((w) => expect(open).not.toContain(w));
    expect(items["body:p1"]).toMatchObject({ height: 170, note: "加油", steps: 2, fastSteps: 0 });
  });

  it("隊員不會送出名單和身體數值", () => {
    const kinds = Object.keys(toItems(state(), "t1", { id: "m2", role: "member" })).map((k) => splitKey(k).kind);
    expect(kinds).not.toContain("roster");
    expect(kinds).not.toContain("body");
  });

  it("別隊的資料不動；自己排的陣容，在名單更新後位置還在", () => {
    const other = { ...newTeam("別隊"), id: "t2" };
    const list = [{ key: "roster:main", body: { list: [{ id: "p1", name: "新名字", number: 9 }, { id: "p3", name: "丙", number: null }] } }];
    const [a, b] = putTeams([other, team()], list, where);
    expect(a).toBe(other);
    expect(b.roster.map((e) => e.name)).toEqual(["新名字", "丙"]);
    expect(b.roster[0]).toMatchObject({ role: "舉球", number: 9 });
    expect(b.court).toEqual(["p1", null, null, null, null, null]);
    expect(b.liberoId).toBe(null);
  });

  it("打開來改的那一局，不會被當成刪除，也不會重複", () => {
    const s = state();
    const items = toItems({ ...s, sets: [], match: { ...set(1), name: "系際盃" } }, "t1", captain);
    expect(items[`set:${setId(set(1))}`]).toBe(undefined);
    expect(items["live:m1"]).toMatchObject({ us: 25, them: 20, setNo: 1 });
  });

  it("換陣容才會改到陣容那一份", () => {
    const s = state();
    const before = hashOf(toItems(s, "t1", captain)[LINEUP]);
    s.teams[0].roster.push(newPlayer({ id: "p9", name: "新人" }));
    expect(hashOf(toItems(s, "t1", captain)[LINEUP])).toBe(before);
  });
});

describe("學妹自己改志願", () => {
  const me = { id: "m2", role: "member", playerId: "p1" };
  const wished = (w, at) => { const t = team(); t.roster[0] = { ...t.roster[0], ...w, wishAt: at }; return t; };
  it("只送得出自己的；伺服器只收自己的，別的隊員看不到", () => {
    const t = wished({ wish1: "大砲", wish2: "攔中" }, 5);
    t.roster[1] = { ...t.roster[1], wish1: "自由", wishAt: 5 };
    const items = toItems({ ...state(), teams: [t] }, "t1", me);
    expect(Object.keys(items).filter((k) => splitKey(k).kind === "wish")).toEqual(["wish:p1"]);
    const it1 = { kind: "wish", id: "p1", body: items["wish:p1"] };
    const two = { ...it1, id: "p2" };
    expect([isChange(it1), canWrite(me, it1), canWrite(me, two), canWrite(me, { ...it1, body: null }), canSee(me, it1), canSee(me, two)]).toEqual([true, true, false, false, true, false]);
    expect(canWrite({ ...me, role: "coach", playerId: null }, it1)).toBe(false);
  });
  it("管理員收到新志願；舊的個人資料晚到也不會蓋掉", () => {
    const got = putTeams([team()], [{ key: "wish:p1", body: { wish1: "攔中", wish2: "", at: 9 } }], where);
    expect(got[0].roster[0]).toMatchObject({ wish1: "攔中", wishAt: 9, height: 170 });
    const late = putTeams(got, [{ key: "body:p1", body: { wish1: "舉球", wish2: "大砲", height: 171 } }], where);
    expect(late[0].roster[0]).toMatchObject({ wish1: "攔中", wish2: "", height: 171, wishAt: 9 });
    const fresh = putTeams([], listOf(toItems({ ...state(), teams: late }, "t1", captain)), where);
    expect(fresh[0].roster[0]).toMatchObject({ wish1: "攔中", wishAt: 9, height: 171 });
  });
});

describe("同一局有兩份", () => {
  const rec = (startedAt, setNo, n, us) => ({ teamId: "t1", gameId: "g1", setNo, startedAt, us, them: 20, rallies: Array(n).fill({}) });
  it("比分和數據只算球數多的那一份，一樣多就算先記的", () => {
    const [a, b, c, d] = [rec(1, 1, 30, 25), rec(2, 1, 45, 25), rec(4, 2, 40, 10), rec(3, 2, 40, 25)];
    expect(countedSets([a, b, c, d])).toEqual([b, d]);
    expect(gameScore([a, b, c, d], "g1")).toEqual({ us: 2, them: 0 });
  });
  it("沒有第幾局的舊資料照樣都算", () => {
    const old = [{ teamId: "t1", rallies: [] }, { teamId: "t1", rallies: [] }];
    expect(countedSets(old)).toEqual(old);
  });
});

describe("分享的權限（伺服器）", () => {
  const member = { id: "m2", role: "member", playerId: "p2" };
  const coach = { id: "m3", role: "coach", playerId: null };
  it("身體數值只有本人、管理員、教練看得到", () => {
    const it1 = { kind: "body", id: "p1" };
    expect([captain, coach, member].map((m) => canSee(m, it1))).toEqual([true, true, false]);
    expect(canSee(member, { kind: "body", id: "p2" })).toBe(true);
    expect(canSee({ ...member, playerId: null }, it1)).toBe(false);
  });
  it("名單、陣容只有管理員能改；比賽只有記的人和管理員能改", () => {
    ["roster", "body", "lineup"].forEach((kind) => {
      expect([captain, coach, member].map((m) => canWrite(m, { kind, id: "x" }))).toEqual([true, false, false]);
    });
    expect(canWrite(member, { kind: "set", id: "x" })).toBe(true);
    expect(canWrite(member, { kind: "set", id: "x" }, "m2")).toBe(true);
    expect(canWrite(member, { kind: "set", id: "x" }, "m3")).toBe(false);
    expect(canWrite(captain, { kind: "set", id: "x" }, "m3")).toBe(true);
    expect(canWrite(captain, { kind: "live", id: "m2" })).toBe(false);
  });
  it("名單就算夾帶身體數值，也會先拿掉", () => {
    expect(cleanBody("roster", { list: [{ id: "p1", name: "甲", number: 1, height: 170 }] })).toEqual({ list: [{ id: "p1", name: "甲", number: 1 }] });
  });
  it("格式不對的資料不收", () => {
    expect(isChange({ kind: "set", id: "a", body: {} })).toBe(true);
    [{ kind: "secret", id: "a", body: {} }, { kind: "set", id: "", body: {} }, { kind: "set", id: "a", body: [] }, { kind: "set", id: "a" }, null].forEach((c) => expect(isChange(c)).toBe(false));
  });
});

describe("線上資料庫的設定", () => {
  const env = { TIDB_HOST: " 'db.example.com' ", TIDB_USER: "abc.root", TIDB_PASSWORD: "pw", SHARE_CODE: "0123456789abcdef" };
  it("多貼了空白或引號也能用，資料庫名稱有預設", () => {
    expect(settingsFrom(env)).toMatchObject({ host: "db.example.com", port: 4000, user: "abc.root", database: "volleyball" });
    expect(settingsFrom({})).toBe(null);
  });
  it("少填或開通碼太短，會說是哪一個；完全沒設就不說", () => {
    expect(setupProblem({}, 16)).toBe(null);
    expect(setupProblem(env, 16)).toBe(null);
    expect(setupProblem({ ...env, TIDB_USER: "" }, 16)).toContain("TIDB_USER");
    expect(setupProblem({ ...env, SHARE_CODE: "short" }, 16)).toContain("太短");
  });
  it("連線失敗時說得出要檢查什麼，不會露出帳密", () => {
    expect(dbProblem({ code: "ENOTFOUND" })).toContain("TIDB_HOST");
    expect(dbProblem({ code: "ER_ACCESS_DENIED_ERROR", message: "abc.root" })).not.toContain("abc");
    expect(dbProblem({ code: "X" })).toBe(null);
  });
});
