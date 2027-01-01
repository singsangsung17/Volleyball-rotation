// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { SquadPanel } from "../ui/pages/SquadPanel.jsx";
import { practiceOf } from "../domain/practice/practice.js";

const roster = ["小安", "小琪", "小雨", "小晴", "小葵", "小恩"].map((name, i) => ({ id: `p${i}`, name, role: i < 2 ? "舉球" : "" }));
function Box() {
  const [practice, set] = useState(() => practiceOf({}));
  return <SquadPanel practice={practice} roster={roster} date="2027-01-05" lineup={{ court: [] }} manage onPractice={(fn) => set(fn)} onLineup={() => {}} />;
}
const press = (name, where = screen) => fireEvent.click(where.getByRole("button", { name }));
const team = (n) => screen.getByRole("group", { name: `第 ${n} 隊` });
const count = (n) => within(team(n)).queryAllByRole("button").length;
afterEach(cleanup);

describe("分隊畫面", () => {
  it("按一下就平均分好，再把兩個人一起換隊，可以復原", () => {
    render(<Box />);
    press("2 隊");
    press("幫我把 6 人平均分成 2 隊");
    expect([count(1), count(2)]).toEqual([3, 3]);
    const two = within(team(1)).getAllByRole("button").slice(0, 2);
    two.forEach((b) => fireEvent.click(b));
    const bar = within(screen.getByRole("group", { name: "要去哪一隊" }));
    expect(bar.queryByRole("button", { name: "第 1 隊" })).toBeNull();
    press("第 2 隊", bar);
    expect([count(1), count(2)]).toEqual([1, 5]);
    press("復原剛剛的分隊");
    expect([count(1), count(2)]).toEqual([3, 3]);
  });
  it("改成三隊以後可以重新分", () => {
    render(<Box />);
    press("2 隊");
    press("幫我把 6 人平均分成 2 隊");
    press("3 隊");
    press("把大家重新分成 3 隊");
    expect([count(1), count(2), count(3)]).toEqual([2, 2, 2]);
  });
});
