// @vitest-environment happy-dom
import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor, within } from "@testing-library/react";
import App from "../App.jsx";
import { onlyStars } from "../../server/src/shareRules.js";
import { PersonSkills } from "../ui/pages/PersonSkills.jsx";
import { EMPTY_PRACTICE } from "../domain/practice/practice.js";
import { setCount, dayOf, patchSquad, publish } from "../domain/practice/squads.js";
import { patchReview, publishReview } from "../domain/practice/review.js";

const KEY = "volley-squad-v1";
const D = "2027-01-05";
const N = ["甲", "乙", "丙", "丁", "戊", "己", "庚"];
const ids = N.map((_, i) => `p${i}`);
const court = ids.slice(0, 6);
const other = ["p6", ...court.slice(1)];
const who = Object.fromEntries(ids.map((id, i) => [id, { role: ["舉球", "攔中", "大砲"][i % 3] }]));
const lineup = (c) => ({ court: c, mode: "中砲(雙)", slotRot: 0, pri: {}, backMode: "def", tweaks: {}, liberoId: null, recvMode: "R5", who });
const squad = { ids, lineup: lineup(other), note: "" };
const rally = (won, i) => ({ rot: 0, serving: true, serverId: "p0", serveCount: 1, marks: [], won, end: won ? "usKill" : "usGift", who: "p1", first: "none", at: 1000 + i });
const set = (gameId, more = {}) => ({
  teamId: "t", gameId, setNo: 1, name: gameId, input: "quick", target: 25, court, names: {}, setters: null, startedAt: 1000, at: 2000, us: 25, them: 3,
  rallies: Array.from({ length: 28 }, (_, i) => rally(i >= 3, i)), ...more,
});
const save = (leaves = {}) => ({
  v: 19, activeId: "t", match: null,
  teams: [{ id: "t", name: "隊", roster: N.map((name, i) => ({ id: `p${i}`, name, role: who[`p${i}`].role })), ...lineup(court), who: undefined, anchors: null,
    practice: { plan: { week: [], extra: [D], off: [] }, leaves, days: { [D]: { teams: [squad] } }, pubs: { [D]: { teams: [squad], record: [], first: 1, at: 1 } } } }],
  games: [{ id: "g1", teamId: "t", name: "系際盃", date: D, kind: "正式比賽", opponent: "", bestOf: 3 }, { id: "gp", teamId: "t", name: "兩隊", date: D, kind: "練習賽", opponent: "", bestOf: 5 }],
  sets: [set("g1"), set("gp", { squad: 1, startedAt: 11, worn: lineup(court) }), set("gp", { squad: 2, startedAt: 12, worn: lineup(court) })],
});
const press = (name) => fireEvent.click(screen.getAllByRole("button", { name })[0]);
const stored = () => JSON.parse(window.localStorage.getItem(KEY));
const open = async (data) => {
  window.localStorage.setItem(KEY, JSON.stringify(data || save()));
  render(<App />);
  await screen.findByRole("navigation");
};
beforeEach(() => { window.localStorage.clear(); vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date(2027, 0, 1, 12)); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("9 個 bug", () => {
  it("1. 打開舊的一局又不改了，原本的紀錄還在；改完存檔只有一份", async () => {
    await open();
    press("比賽");
    press(/系際盃/);
    press("打開第 1 局來改");
    press("不改了");
    expect(screen.getByText("確定，留原本的紀錄")).toBeTruthy();
    press("確定，留原本的紀錄");
    await waitFor(() => expect(stored().sets.filter((x) => x.gameId === "g1")).toHaveLength(1), { timeout: 3000 });
    press("打開第 1 局來改");
    press("一樣，存起來");
    await waitFor(() => expect(stored().sets.filter((x) => x.gameId === "g1")[0].endedAt).toBeTruthy(), { timeout: 3000 });
    expect(stored().sets).toHaveLength(3);
  });
  it("2. 看發布的隊伍怎麼站，再切換隊伍，畫面還在", async () => {
    await open();
    press("練習");
    press("看大家看到的樣子");
    press("看第 1 隊怎麼站");
    press(/切換隊伍$/);
    expect(screen.getByText("選擇隊伍")).toBeTruthy();
  });
  it("3. 排過練習的陣容再建新隊，新隊的陣容存得進去", async () => {
    await open();
    press("練習");
    press(/^分隊和站位/);
    press("看第 1 隊的站位和提醒");
    press(/切換隊伍$/);
    press("＋ 新增一隊");
    fireEvent.change(screen.getByLabelText("隊名"), { target: { value: "新隊" } });
    press("下一步");
    fireEvent.change(screen.getByLabelText("全隊的名字"), { target: { value: "甲 乙" } });
    press("下一步");
    press("沒有固定，一天一天加");
    press("比賽"); press(/^正式陣容/);
    press(/^4-2 舉中砲$/);
    await waitFor(() => expect(stored().teams[1].mode).toBe("中砲(雙)"), { timeout: 3000 });
  });
  it("4. 排過練習的陣容再記正式比賽，用的是正式陣容", async () => {
    await open();
    press("練習");
    press(/^分隊和站位/);
    press("看第 1 隊的站位和提醒");
    press("比賽");
    press(/系際盃/);
    expect(screen.getByText("記第 2 局")).toBeTruthy();
    expect(within(screen.getByLabelText("場上六個人")).queryByText("庚")).toBe(null);
  });
  it("5. 兩隊各記一份，寫得出是哪一隊，不說是重複", async () => {
    await open();
    press("比賽");
    press(/兩隊/);
    expect(screen.getByText("第 1 隊・第 1 局")).toBeTruthy();
    expect(screen.getByText("第 2 隊・第 1 局")).toBeTruthy();
    expect(document.body.textContent).not.toContain("有兩份以上");
  });
  it("6. 有人請假時改那一隊的陣容，他的位置還留著", async () => {
    await open(save({ p1: { dates: { [D]: { name: "乙" } } } }));
    press("練習");
    press(/^分隊和站位/);
    press("排第 1 隊的站位，還空 1 格");
    press("後排防守、輪轉和清除");
    press("照輪轉");
    await waitFor(() => expect(stored().teams[0].practice.days[D].teams[0].lineup.backMode).not.toBe("def"), { timeout: 3000 });
    expect(stored().teams[0].practice.days[D].teams[0].lineup.court).toEqual(other);
  });
  it("7. 後來才發布的「下次練什麼」，帶進之後已經分好的隊，自己寫的提醒不動", () => {
    let p = setCount(setCount(EMPTY_PRACTICE, "2027-01-08", 2, {}), "2027-01-02", 1, {});
    p = patchSquad(p, "2027-01-08", 1, { note: "自己寫的" });
    p = publishReview(patchReview(p, "g", (r) => ({ ...r, next: "先喊" })), "g", 1, "2027-01-05");
    expect(dayOf(p, "2027-01-08").teams.map((t) => t.note)).toEqual(["先喊", "自己寫的"]);
    expect(dayOf(p, "2027-01-02").teams[0].note).toBe("");
    p = publishReview(patchReview(p, "g", (r) => ({ ...r, next: "再低一點" })), "g", 2, "2027-01-05");
    expect(dayOf(p, "2027-01-08").teams[0].note).toBe("再低一點");
    expect(publish(p, [], "2027-01-08", 3).pubs["2027-01-08"].teams[0].note).toBe("再低一點");
  });
  it("8. 學妹看自己的頁面沒有強弱和第幾名", () => {
    const roster = save().teams[0].roster;
    const show = (alone) => { render(<PersonSkills e={roster[1]} roster={roster} sets={[set("g1")]} levelOf={() => 3} alone={alone} />); const t = document.body.textContent; cleanup(); return t; };
    expect(show(false)).toContain("強");
    expect(show(true)).not.toContain("強");
    expect(show(true)).toContain("能改 3 顆");
  });
  it("9. 別人記的局只准改星星", () => {
    const old = set("g1");
    const starred = { ...old, rallies: old.rallies.map((ra, i) => (i ? ra : { ...ra, star: true })) };
    expect(onlyStars("set", old, starred)).toBe(true);
    expect(onlyStars("set", starred, old)).toBe(true);
    expect(onlyStars("set", old, { ...starred, us: 26 })).toBe(false);
    expect(onlyStars("set", old, { ...starred, rallies: starred.rallies.map((ra) => ({ ...ra, who: "p2" })) })).toBe(false);
    expect(onlyStars("set", old, null)).toBe(false);
    expect(onlyStars("game", old, starred)).toBe(false);
  });
});
