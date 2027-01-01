import { describe, it, expect } from "vitest";
import { countLeft, datesBetween, dayText, flipDate, isPractice, nextGameOf, setLeave, leaveOf, practiceOf, toggleWeek } from "../domain/practice/practice.js";
import { putTeams, toItems, keyOf, lineupOf } from "../data/shareItems.js";
import { newTeam, newPlayer } from "../domain/team/team.js";
import { canSee, canWrite } from "../../server/src/shareRules.js";

const plan = { week: [2, 6], extra: [], off: [] };
describe("練習日", () => {
  it("星期幾由日期算；跨月、跨年都對", () => {
    expect(dayText("2027-01-02")).toBe("1/2（六）");
    expect(datesBetween(plan, "2026-12-29", "2027-01-05")).toEqual(["2026-12-29", "2027-01-02", "2027-01-05"]);
  });
  it("還有幾次：今天有練習算進去，比賽當天不算，取消不算，加練算", () => {
    expect(countLeft(plan, "2027-01-02", "2027-01-09")).toBe(2);
    expect(countLeft(flipDate(plan, "2027-01-05"), "2027-01-02", "2027-01-09")).toBe(1);
    expect(countLeft(flipDate(plan, "2027-01-08"), "2027-01-02", "2027-01-09")).toBe(3);
    expect(countLeft(plan, "2027-01-09", "2027-01-09")).toBe(0);
  });
  it("取消和加練都能改回來", () => {
    ["2027-01-05", "2027-01-08"].forEach((d) => expect(flipDate(flipDate(plan, d), d)).toEqual(plan));
    expect(isPractice(toggleWeek(plan, 2), "2027-01-05")).toBe(false);
  });
  it("只數最近的一場正式比賽", () => {
    const g = (id, date, kind, teamId = "t") => ({ id, date, kind, teamId });
    expect(nextGameOf([g("a", "2027-01-20", "正式比賽"), g("b", "2027-01-10", "正式比賽"), g("c", "2027-01-05", "練習賽"), g("d", "2027-01-03", "正式比賽", "x"), g("e", "2026-12-01", "正式比賽")], "t", "2027-01-02").id).toBe("b");
  });
});

describe("練習的共用", () => {
  const team = { ...newTeam("隊"), id: "t", roster: [newPlayer({ id: "p1", name: "甲" }), newPlayer({ id: "p2", name: "乙" })] };
  let p = practiceOf(team);
  p = setLeave({ ...p, plan, days: { "2027-01-02": { teams: [] } }, pubs: { "2027-01-05": { teams: [] } } }, "p1", "2027-01-02", { id: "a" });
  p = setLeave(p, "p2", "2027-01-02", { id: "b" });
  const state = { teams: [{ ...team, practice: p }], sets: [], games: [], match: null };
  it("隊員只送得出自己的請假；陣容不夾帶練習；收回來一樣", () => {
    const keys = Object.keys(toItems(state, "t", { id: "m", role: "member", playerId: "p1" }));
    expect(keys).toContain(keyOf("leave", "p1"));
    expect(keys).not.toContain(keyOf("leave", "p2"));
    expect(keys).not.toContain(keyOf("day", "2027-01-02"));
    expect(lineupOf(state.teams[0]).practice).toBe(undefined);
    const all = toItems(state, "t", { id: "c", role: "captain" });
    const [back] = putTeams([], Object.entries(all).map(([key, body]) => ({ key, body })), { teamId: "t", teamName: "隊" });
    expect(back.practice).toEqual(p);
    expect(leaveOf(setLeave(p, "p1", "2027-01-02", null), "p1", "2027-01-02")).toBe(null);
  });
  it("練什麼和每一隊分開送；別人改另一隊，自己的不會動", () => {
    const D = "2027-01-02";
    const sq = (...ids) => ({ ids, lineup: { court: ids }, note: "" });
    const day = { teams: [sq("p1"), sq("p2")], record: { p1: "記分" }, drills: [{ name: "接發", note: "" }], ready: { id: "a", name: "甲", at: 5 } };
    const has = { teams: [{ ...team, practice: { ...p, days: { [D]: day } } }], sets: [], games: [], match: null };
    const all = toItems(has, "t", { id: "c", role: "captain" });
    expect(Object.keys(all).filter((k) => k.startsWith("day")).sort()).toEqual([`day:${D}`, `day:drills@${D}`, `day:ready@${D}`, `day:squad1@${D}`, `day:squad2@${D}`, `day:squad3@${D}`]);
    const put = (teams, items) => putTeams(teams, Object.entries(items).map(([key, body]) => ({ key, body })), { teamId: "t", teamName: "隊" });
    expect(put([], all)[0].practice.days[D]).toEqual(day);
    const next = put(has.teams, { [`day:squad2@${D}`]: sq("p1", "p2") })[0].practice.days[D];
    expect(next).toEqual({ ...day, teams: [day.teams[0], sq("p1", "p2")] });
    expect(put(has.teams, { [`day:squad2@${D}`]: { off: true } })[0].practice.days[D].teams).toEqual([day.teams[0]]);
  });
  it("伺服器：別人的請假和草稿看不到也改不了，不能整筆刪掉", () => {
    const me = { id: "m", role: "member", playerId: "p1" };
    const at = (kind, id, body = {}) => ({ kind, id, body });
    expect([at("leave", "p1"), at("leave", "p2"), at("day", "d"), at("pub", "d"), at("plan", "main")].map((x) => canSee(me, x))).toEqual([true, false, false, true, true]);
    expect([at("leave", "p1"), at("leave", "p2"), at("day", "d"), at("pub", "d"), at("plan", "main"), at("leave", "p1", null)].map((x) => canWrite(me, x))).toEqual([true, false, false, false, false, false]);
    expect(canSee({ role: "coach" }, at("day", "d"))).toBe(true);
    expect(canWrite({ role: "coach" }, at("day", "d"), "someone")).toBe(false);
    expect(canWrite({ role: "captain" }, at("plan", "main", null))).toBe(false);
  });
});
