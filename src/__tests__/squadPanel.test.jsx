// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { SquadPanel } from "../ui/pages/SquadPanel.jsx";
import { practiceOf } from "../domain/practice/practice.js";

const names = ["小安", "小琪", "小雨", "小晴", "小葵", "小恩", "小柔", "小荷", "小寧", "小嵐", "小沐", "小芸", "小夏", "小栗"];
const make = (n) => names.slice(0, n).map((name, i) => ({ id: `p${i}`, name, role: i < 2 ? "舉球" : "" }));
function Box({ n }) {
  const roster = make(n);
  const [practice, set] = useState(() => practiceOf({}));
  return <SquadPanel practice={practice} roster={roster} date="2027-01-05" lineup={{ court: [] }} manage onPractice={(fn) => set(fn)} onLineup={() => {}} />;
}
const press = (name, where = screen) => fireEvent.click(where.getByRole("button", { name }));
const team = (n) => screen.getByRole("group", { name: `第 ${n} 隊` });
const count = (n) => within(team(n)).queryAllByRole("button", { pressed: false }).length;
const tap = (list) => list.forEach((x) => press(new RegExp(`^${x}`)));
afterEach(cleanup);

describe("分隊畫面", () => {
  it("一開始只有名字；點完一次放進第 1 隊；剩下不到 6 個不問第 2 隊", () => {
    render(<Box n={9} />);
    expect(screen.queryByRole("button", { name: "學習" })).toBeNull();
    expect(screen.queryByRole("button", { name: /平均分/ })).toBeNull();
    tap(names.slice(0, 6));
    press("放進第 1 隊（6 人）");
    expect(count(1)).toBe(6);
    tap(["小柔"]);
    const bar = within(screen.getByRole("group", { name: "要去哪裡" }));
    expect(["學習", "記錄", "幫忙練陣型", "第 1 隊", "第 2 隊"].map((x) => !!bar.queryByRole("button", { name: x }))).toEqual([true, true, true, true, false]);
    press("幫忙練陣型");
    expect(screen.getByText("幫第 1 隊練陣型")).toBeTruthy();
    press("其他做法");
    press("人不夠，也要分第 2 隊");
    tap(["小荷"]);
    press("第 2 隊");
    expect([count(1), count(2)]).toEqual([6, 1]);
  });
  it("剩下夠 6 個就能放第 2 隊；點隊裡的人可以換隊或拿出來", () => {
    render(<Box n={12} />);
    tap(names.slice(0, 6));
    press("放進第 1 隊（6 人）");
    tap(names.slice(6, 12));
    press("第 2 隊");
    expect([count(1), count(2)]).toEqual([6, 6]);
    tap(["小安", "小琪"]);
    press("第 2 隊");
    expect([count(1), count(2)]).toEqual([4, 8]);
    tap(["小安"]);
    press("拿出來");
    expect(screen.getByText("剩下 1 人")).toBeTruthy();
  });
  it("平均分放在其他做法；全部重新分要按兩次", () => {
    render(<Box n={12} />);
    press("其他做法");
    press("幫我平均分成 2 隊");
    expect([count(1), count(2)]).toEqual([6, 6]);
    press("其他做法");
    press("全部重新分");
    expect(count(1)).toBe(6);
    press("確定，大家都拿出來");
    expect(screen.getByText("第 1 隊有誰？")).toBeTruthy();
  });
});
