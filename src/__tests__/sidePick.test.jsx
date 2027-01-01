// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useEffect, useState } from "react";
import { PracticePage } from "../ui/pages/PracticePage.jsx";
import { dateOf } from "../domain/match/game.js";
import { addDays, practiceOf } from "../domain/practice/practice.js";
import { picksOn } from "../domain/practice/picks.js";
import { putTeams, toItems } from "../data/shareItems.js";
import { canSee, canWrite, cleanBody, isChange } from "../../server/src/shareRules.js";

const D = addDays(dateOf(), 2);
const ids = (p) => [1, 2, 3, 4, 5, 6].map((n) => `${p}${n}`);
const roles = ["舉球", "大砲", "攔中", "舉球", "大砲", "攔中"];
const squad = (p) => ({ ids: ids(p), lineup: { court: ids(p), liberoId: null, mode: "砲中(雙)", who: Object.fromEntries(ids(p).map((id, i) => [id, { role: roles[i] }])) }, note: "" });
const roster = [...["a", "b", "c"].flatMap((p) => ids(p).map((id) => ({ id, name: `甲${id}` }))), { id: "x", name: "小荷", wish1: "大砲" }, { id: "y", name: "小夏" }, { id: "z", name: "小寧" }];
const base = (...names) => ({ ...practiceOf({}), plan: { week: [], extra: [D], off: [] }, pubs: { [D]: { teams: names.map(squad), record: ["x", "y", "z"].map((id) => ({ id, note: "" })), first: 1, at: 1 } } });
const seen = vi.fn();
const Box = ({ start, me, helpers, onRecord }) => {
  const [practice, set] = useState(start);
  useEffect(() => { seen(practice); }, [practice]);
  return <PracticePage team={{ id: "t", roster, practice }} games={[]} me={me} lineup={{ court: [] }} helpers={helpers} onRecord={onRecord} onPractice={(fn) => set(fn)} />;
};
const now = () => seen.mock.lastCall[0];
const press = (name, where = screen) => fireEvent.click(where.getByRole("button", { name }));
const member = (playerId) => ({ id: `m${playerId}`, name: "她", role: "member", playerId });
const helper = { id: "mb1", name: "小青", role: "helper", playerId: null };
beforeEach(() => { window.scrollTo = () => {}; });
afterEach(cleanup);

describe("場邊的人：畫面", () => {
  it("學妹自己選，選記錄就知道記哪一隊，可以改選", () => {
    const onRecord = vi.fn();
    render(<Box start={base("a", "b")} me={member("x")} onRecord={onRecord} />);
    expect(screen.getByText("不知道練什麼，可以來問管理者")).toBeTruthy();
    press(/幫忙記錄\s*還缺 2 個人/);
    expect(screen.getByText("你記第 1 隊，每一球都記")).toBeTruthy();
    press("開始記");
    expect(onRecord.mock.calls[0].slice(0, 3)).toEqual([D, 0, "all"]);
    press(/跟著甲a2學大砲/);
    expect(picksOn(now(), D).x).toMatchObject({ do: "learn", team: 0, who: "a2" });
    expect(screen.queryByText(/^你記/)).toBe(null);
    press("換別人看");
    press("甲b5");
    expect(picksOn(now(), D).x).toMatchObject({ team: 1, who: "b5" });
    press(/在旁邊練球/);
    expect(picksOn(now(), D).x.do).toBe("ball");
    press(/幫忙記錄/);
    press("請假");
    expect(picksOn(now(), D).x.do).toBe("");
  });
  it("沒填位置的人，先選要看誰", () => {
    render(<Box start={base("a")} me={member("y")} />);
    press(/看場上的人學站位/);
    press("甲a1");
    expect(picksOn(now(), D).y).toMatchObject({ do: "learn", who: "a1" });
  });
  it("三隊時，在隊上的人也能選記錄；兩隊時沒有", () => {
    render(<Box start={base("a", "b", "c")} me={member("c1")} />);
    press(/幫忙記錄/);
    expect(screen.getByText("你記先選的那一隊，每一球都記")).toBeTruthy();
    cleanup();
    render(<Box start={base("a", "b")} me={member("b1")} />);
    expect(screen.queryByRole("button", { name: /幫忙記錄/ })).toBe(null);
  });
  it("管理層看得到缺幾個人，點名字就補上，也能拿掉", () => {
    render(<Box start={base("a", "b")} me={null} helpers={[helper]} />);
    press(/^場邊的人.*還缺 2 個人記錄/);
    press("小夏");
    expect(screen.getByText("第 2 隊缺 1 人")).toBeTruthy();
    expect(screen.getByText("還沒回")).toBeTruthy();
    press("小寧");
    expect(screen.getByText("記錄 2／2")).toBeTruthy();
    press("小夏不記了");
    expect(screen.getByText("第 1 隊缺 1 人")).toBeTruthy();
  });
  it("球經只問會不會來、想休息或記錄，也能分配記錄", () => {
    render(<Box start={base("a", "b")} me={helper} helpers={[helper]} />);
    expect(screen.queryByText("這天想幫忙記錄嗎？")).toBe(null);
    press("會來");
    expect(screen.getByText("記錄還缺 2 個人")).toBeTruthy();
    press("想休息");
    expect(picksOn(now(), D).mb1).toMatchObject({ do: "rest", name: "小青" });
    press("分配記錄");
    press("小夏", within(screen.getByRole("group", { name: "誰來記錄" })));
    press("小夏記第 1 隊");
    press("我自己");
    press("我自己記第 2 隊");
    expect(screen.getByText("記錄的人夠了")).toBeTruthy();
    press(/^第 1 隊\s*小夏/);
    press("小夏不記了，換別人");
    expect(screen.getByText("記錄還缺 1 個人")).toBeTruthy();
    press("回到上一頁");
    expect(screen.getByText("你記第 2 隊，每一球都記")).toBeTruthy();
    press("不會來");
    expect(picksOn(now(), D).mb1).toMatchObject({ do: "", name: "小青" });
    expect(now().leaves.mb1.dates[D]).toBeTruthy();
  });
});

describe("場邊的人：大家一起更新", () => {
  const item = (id) => ({ kind: "pick", id: `${id}@${D}`, body: { do: "record", slot: 0, at: 1 } });
  it("隊員只能改自己的，球經和管理員可以分配；大家都看得到", () => {
    expect(canWrite(member("x"), item("x"))).toBe(true);
    expect(canWrite(member("x"), item("y"))).toBe(false);
    expect(canWrite(helper, item("y"))).toBe(true);
    expect(canWrite({ id: "c", role: "captain" }, item("y"))).toBe(true);
    expect(canWrite({ id: "k", role: "coach" }, item("y"))).toBe(false);
    expect(canSee(member("x"), item("y"))).toBe(true);
    expect(isChange(item("x"))).toBe(true);
    expect(cleanBody("pick", { do: "壞的", at: 3, extra: 1 })).toEqual({ do: "", at: 3 });
  });
  it("球經看不到別人的請假、身體數值、志願和草稿，改不了名單", () => {
    ["body", "leave", "wish", "able", "day"].forEach((kind) => expect(canSee(helper, { kind, id: "x" })).toBe(false));
    expect(canSee(helper, { kind: "leave", id: "mb1" })).toBe(true);
    expect(canWrite(helper, { kind: "leave", id: "mb1", body: {} })).toBe(true);
    expect(canWrite(helper, { kind: "leave", id: "x", body: {} })).toBe(false);
    expect(canWrite(helper, { kind: "roster", id: "main", body: {} })).toBe(false);
  });
  it("送出去再收回來一樣", () => {
    const practice = { ...base("a"), picks: { [`x@${D}`]: { do: "ball", at: 1 } } };
    const all = toItems({ teams: [{ id: "t", name: "隊", roster, court: [], practice }], sets: [], games: [], match: null }, "t", { id: "c", role: "captain" });
    expect(putTeams([], Object.entries(all).map(([key, body]) => ({ key, body })), { teamId: "t", teamName: "隊" })[0].practice.picks).toEqual(practice.picks);
  });
});
