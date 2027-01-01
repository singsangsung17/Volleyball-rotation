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
  return <PracticePage team={team} me={me} games={[{ id: "g", teamId: "t", name: "系際盃", date: "2027-01-09", kind: "正式比賽" }]} onGames={() => {}} onPractice={(fn) => { const practice = fn(practiceOf(team)); seen(practice); setTeam({ ...team, practice }); }} />;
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
    press("發布");
    press("先給管理層看");
    expect(last().pubs).toEqual({});
    expect(document.body.textContent).toContain("排好了，學妹還看不到");
    press("發布給大家看");
    expect(last().pubs["2027-01-02"].drills).toEqual([{ name: "接發", note: "3 組" }]);
    press("看大家看到的樣子");
    expect(screen.getByRole("group", { name: "這次練什麼" }).textContent).toContain("接發 3 組");
    press("回到上一頁");
    press(/^練什麼/);
    press("加發球");
    press("回到上一頁");
    expect(screen.getByRole("button", { name: "再發布一次" })).toBeTruthy();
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
});
