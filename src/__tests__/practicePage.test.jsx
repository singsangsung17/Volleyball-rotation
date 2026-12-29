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
beforeEach(() => { vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date(2027, 0, 1, 12)); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("練習頁", () => {
  it("管理員排練習日、登記請假，看得到還有幾次", () => {
    render(<Host start={base} me={null} />);
    press("排練習日");
    press("星期二");
    press("星期六");
    expect(document.body.textContent).toContain("還有 2 次練習");
    press("取消 1/5（二）");
    expect(document.body.textContent).toContain("還有 1 次練習");
    press("恢復 1/5（二）");
    press("好了");
    expect(screen.getByText("2 人會來")).toBeTruthy();
    press("甲會來");
    expect(screen.getByText("1 人會來")).toBeTruthy();
    press("甲請假");
    expect(screen.getByText("2 人會來")).toBeTruthy();
  });
  it("學妹只有自己的請假，也能先填未來的", () => {
    render(<Host start={{ ...base, practice: { plan: { week: [2, 6], extra: [], off: [] } } }} me={{ id: "m", name: "甲", role: "member", playerId: "p1" }} />);
    expect(screen.queryByText("乙")).toBe(null);
    press("1/5（二）會來");
    expect(last().leaves).toEqual({ p1: { dates: { "2027-01-05": { id: "m", name: "甲", own: true } } } });
    press("1/5（二）請假");
    expect(last().leaves.p1.dates).toEqual({});
  });
});
