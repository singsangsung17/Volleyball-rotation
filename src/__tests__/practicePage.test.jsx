// @vitest-environment happy-dom
import { useState } from "react";
import { describe, it, expect, afterEach, vi, beforeEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { PracticePage } from "../ui/pages/PracticePage.jsx";
import { practiceOf } from "../domain/practice/practice.js";
import { newTeam, newPlayer } from "../domain/team/team.js";

const seen = vi.fn();
const last = () => seen.mock.lastCall[0];
const Host = ({ me, start }) => {
  const [team, setTeam] = useState(start);
  return <PracticePage team={team} lineup={{ court: [] }} me={me} games={[{ id: "g", teamId: "t", name: "系際盃", date: "2027-01-09", kind: "正式比賽" }]} onGames={() => {}} onPractice={(fn) => { const practice = fn(practiceOf(team)); seen(practice); setTeam({ ...team, practice }); }} />;
};
const press = (name) => fireEvent.click(screen.getByRole("button", { name }));
const base = { ...newTeam("隊"), id: "t", roster: [newPlayer({ id: "p1", name: "甲" }), newPlayer({ id: "p2", name: "乙" })] };
const planned = { ...base, practice: { plan: { week: [2, 6], extra: [], off: [] } } };
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date(2027, 0, 1, 12)); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("練習頁", () => {
  it("第一次先選固定練習日，改練習日和請假都看得到還有幾次", () => {
    render(<Host start={base} me={null} />);
    expect(screen.getByText("每週哪幾天練習？")).toBeTruthy();
    press("星期二");
    press("星期六");
    press("好了");
    expect(document.body.textContent).toContain("還有 2 次練習");
    press("改練習日");
    press("取消 1/5（二）");
    press("回到上一頁");
    expect(document.body.textContent).toContain("還有 1 次練習");
    press("改練習日");
    press("恢復 1/5（二）");
    press("回到上一頁");
    press(/^誰會來/);
    expect(screen.getByText("2 人會來")).toBeTruthy();
    press("甲會來");
    expect(screen.getByText("1 人會來")).toBeTruthy();
    press("甲請假");
    expect(screen.getByText("2 人會來")).toBeTruthy();
  });
  it("寫練什麼再發布，學妹看得到，發布後又改會提醒", () => {
    render(<Host start={planned} me={null} />);
    press(/^練什麼/);
    press("加接發");
    fireEvent.change(screen.getByLabelText("接發怎麼練"), { target: { value: "3 組" } });
    press("回到上一頁");
    press("先給管理層看");
    expect(last().pubs).toEqual({});
    expect(document.body.textContent).toContain("排好了，學妹還看不到");
    press("發給大家");
    expect(last().pubs["2027-01-02"].drills).toEqual([{ name: "接發", note: "3 組" }]);
    press("看大家看到的樣子");
    expect(screen.getByRole("group", { name: "這次練什麼" }).textContent).toContain("接發 3 組");
    press("回到上一頁");
    press(/^練什麼/);
    press("加發球");
    press("回到上一頁");
    expect(screen.getByRole("button", { name: "再發一次給大家" })).toBeTruthy();
  });
  it("學妹只有自己的請假，也能先填未來的", () => {
    render(<Host start={planned} me={{ id: "m", name: "甲", role: "member", playerId: "p1" }} />);
    expect(screen.queryByText("乙")).toBe(null);
    press("1/5（二）");
    press("請假");
    expect(last().leaves).toEqual({ p1: { dates: { "2027-01-05": { id: "m", name: "甲", own: true, at: expect.any(Number) } } } });
    press("會來");
    expect(last().leaves.p1.dates).toEqual({});
  });
  it("管理層打開先看到還有幾件沒弄，按鈕帶去做第一件", () => {
    render(<Host start={planned} me={{ id: "c", name: "隊長", role: "captain", playerId: null }} />);
    const text = () => document.body.textContent;
    expect(text()).toContain("還有 3 件沒弄登記請假、寫練什麼、分隊和站位");
    expect(text()).toContain("還沒有人登記請假");
    press("登記請假");
    press("甲會來");
    press("回到上一頁");
    expect(text()).toContain("還有 2 件沒弄寫練什麼、分隊和站位");
    press("寫練什麼");
    press("加接發");
    press("回到上一頁");
    expect(text()).toContain("還有 1 件沒弄分隊和站位");
    expect(screen.getByRole("button", { name: "發給大家" })).toBeTruthy();
  });
  it("學妹自己請假不算登記過；沒有人請假時，寫了練什麼就不再提醒", () => {
    const own = { ...planned, practice: { ...planned.practice, leaves: { p1: { dates: { "2027-01-02": { id: "m", name: "甲", own: true, at: 1 } } } } } };
    render(<Host start={own} me={null} />);
    expect(document.body.textContent).toContain("還有 3 件沒弄");
    expect(document.body.textContent).toContain("甲請假");
    cleanup();
    render(<Host start={{ ...planned, practice: { ...planned.practice, days: { "2027-01-02": { teams: [], record: {}, drills: [{ name: "接發", note: "" }] } } } }} me={null} />);
    expect(document.body.textContent).toContain("還有 1 件沒弄分隊和站位");
    expect(document.body.textContent).toContain("沒有人請假");
  });
  it("教練的練習頁沒有提醒還有幾件沒弄", () => {
    render(<Host start={planned} me={{ id: "k", name: "教練", role: "coach", playerId: null }} />);
    expect(document.body.textContent).not.toContain("件沒弄");
    expect(document.body.textContent).toContain("沒有人請假");
  });
  it("發給大家以後有人請假，管理層不用點進去就知道少誰，請假的人看到的是請假", () => {
    const day = "2027-01-02";
    const far = "2027-01-05";
    const lineup = { mode: "砲中(雙)", slotRot: 0, court: ["p1", "p2", null, null, null, null], liberoId: null, who: { p1: { role: "舉球" }, p2: { role: "大砲" } } };
    const teams = [{ ids: ["p1", "p2"], lineup, note: "" }];
    const pub = { teams, record: [], first: 1, at: 1 };
    const practice = { ...planned.practice, days: { [day]: { teams }, [far]: { teams } }, pubs: { [day]: pub, [far]: pub }, leaves: { p2: { dates: { [far]: { id: "u", name: "乙", at: 2 } } } } };
    render(<Host start={{ ...planned, practice }} me={null} />);
    expect(screen.queryByRole("alert")).toBe(null);
    expect(screen.getByRole("button", { name: "1/5（二）" }).textContent).toContain("缺人");
    press("1/5（二）");
    expect(screen.getByRole("alert").textContent).toBe("乙請假了，第 1 隊少 1 個大砲");
    expect(screen.queryByRole("button", { name: "再發一次給大家" })).toBe(null);
    press("去補人");
    expect(screen.getByRole("group", { name: "第 1 隊" })).toBeTruthy();
    cleanup();
    render(<Host start={{ ...planned, practice }} me={{ id: "u", name: "乙", role: "member", playerId: "p2" }} />);
    expect(document.body.textContent).toContain("你在第 1 隊");
    press("1/5（二）");
    expect(document.body.textContent).toContain("你這次請假");
    expect(document.body.textContent).not.toContain("你在第 1 隊");
    press("會來");
    expect(document.body.textContent).toContain("你在第 1 隊");
  });
});
