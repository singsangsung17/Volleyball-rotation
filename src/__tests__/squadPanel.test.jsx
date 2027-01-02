// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useEffect, useState } from "react";
import { SquadPanel } from "../ui/pages/SquadPanel.jsx";
import { PubPanel } from "../ui/pages/PubPanel.jsx";
import { focusOf, pubText, setFocus } from "../domain/practice/squads.js";
import { practiceOf, setLeave } from "../domain/practice/practice.js";

const D = "2027-01-05";
const spots = { 小安: "舉球", 小晴: "舉球", 小琪: "大砲", 小葵: "大砲", 小雨: "副攻", 小恩: "副攻", 小柔: "自由", 小沐: "舉球", 小荷: "大砲", 小栗: "大砲", 小芸: "副攻", 小寧: "自由", 小夏: "大砲" };
const roster = Object.entries(spots).map(([name, wish1]) => ({ id: name, name, wish1 }));
let now;
const see = (p) => { now = p; };
function Box({ start, people = roster }) {
  const [practice, set] = useState(start || practiceOf({}));
  useEffect(() => see(practice), [practice]);
  return <SquadPanel practice={practice} roster={people} date={D} lineup={{ court: [] }} manage onPractice={(fn) => set(fn)} onLineup={() => {}} />;
}
const auto = () => fireEvent.click(screen.getByRole("button", { name: "都讓系統排" }));
const press = (name) => fireEvent.click(screen.getByRole("button", { name }));
const seats = (name) => within(screen.getByRole("group", { name })).getAllByRole("button").map((b) => b.getAttribute("aria-label") || b.textContent).filter((x) => spots[x]);
afterEach(cleanup);

describe("分隊只有一個畫面", () => {
  it("先問誰一定要上；都不點就由系統排；按發給大家才發布", () => {
    render(<Box />);
    expect(screen.getByText("誰一定要上？")).toBeTruthy();
    expect(now.days[D]).toBe(undefined);
    auto();
    expect(seats("第 1 隊").sort()).toEqual(["小安", "小晴", "小琪", "小葵", "小雨", "小恩", "小柔"].sort());
    expect(seats("還沒上場")).toEqual(["小沐", "小荷", "小栗", "小芸", "小寧", "小夏"]);
    expect(now.pubs[D]).toBe(undefined);
    press("發給大家"); press("不寫，直接發給大家");
    expect(now.pubs[D].teams[0].ids).toHaveLength(7);
    expect(screen.getByRole("button", { name: "發給大家了" }).disabled).toBe(true);
  });
  it("點兩個名字就對調，發過的要再發一次", () => {
    render(<Box />);
    auto();
    press("發給大家"); press("不寫，直接發給大家");
    press("小荷");
    press("小葵");
    expect(seats("第 1 隊")).toContain("小荷");
    expect(seats("還沒上場")).toContain("小葵");
    expect(now.days[D].teams[0].lineup.who["小荷"].role).toBe("大砲");
    expect(screen.getByRole("button", { name: "再發一次給大家" })).toBeTruthy();
    press("小寧");
    press("小柔");
    expect(now.days[D].teams[0].lineup.liberoId).toBe("小寧");
  });
  it("打開心分兩隊；切回練比賽，改過的還在", () => {
    render(<Box />);
    auto();
    press("小荷");
    press("小葵");
    press("打開心");
    expect(seats("還沒上場")).toHaveLength(1);
    expect(now.days[D].teams.map((t) => t.ids.length)).toEqual([6, 6]);
    press("練比賽");
    expect(seats("第 1 隊")).toContain("小荷");
  });
  it("剩 6 個人可以湊第 2 隊，也可以不要", () => {
    render(<Box />);
    auto();
    press("湊第 2 隊");
    expect(now.days[D].teams).toHaveLength(2);
    expect(now.days[D].teams[1].lineup.court.filter(Boolean).length).toBeGreaterThan(3);
    press("不要第 2 隊了");
    expect(seats("還沒上場")).toHaveLength(6);
  });
  it("排好才請假：空出來，點一個人補上去", () => {
    render(<Box />);
    auto();
    press("發給大家"); press("不寫，直接發給大家");
    const p = setLeave(now, "小琪", D, { id: "m" });
    cleanup();
    render(<Box start={p} />);
    expect(screen.getByRole("alert").textContent).toContain("小琪請假了");
    press("小夏");
    press("大砲空位");
    expect(seats("第 1 隊")).toContain("小夏");
    expect(screen.queryByRole("alert")).toBeNull();
  });
  it("陣形、輪轉、同位置互換都在名字下面，按了就存", () => {
    render(<Box />);
    auto();
    const mode = () => now.days[D].teams[0].lineup;
    press("輪轉一格");
    const once = mode();
    press("逆轉一格");
    expect(mode().court).toEqual([once.court[5], ...once.court.slice(0, 5)]);
    press("輪轉一格");
    expect(mode()).toEqual(once);
    const turned = mode().court;
    press("大砲互換");
    const spotOf = (id) => turned.indexOf(id);
    expect(mode().court[spotOf("小琪")]).toBe("小葵");
    expect(mode().court[spotOf("小葵")]).toBe("小琪");
    expect(mode().court.filter((x, z) => x !== turned[z])).toHaveLength(2);
    const mine = mode();
    fireEvent.change(screen.getByLabelText("陣形"), { target: { value: "砲中(雙)" } });
    expect(mode().mode).toBe("砲中(雙)");
    expect(mode().recvMode).toBe("R3");
    expect([...mode().court].sort()).toEqual([...turned].sort());
    fireEvent.change(screen.getByLabelText("陣形"), { target: { value: "輪舉" } });
    expect(mode().court.filter(Boolean)).toHaveLength(6);
    expect(screen.queryByRole("button", { name: "大砲互換" })).toBe(null);
    fireEvent.change(screen.getByLabelText("陣形"), { target: { value: "砲背(雙)" } });
    expect(mode()).toEqual(mine);
  });
  it("只有名字、沒有人來，都不會壞", () => {
    render(<Box people={roster.map(({ id, name }) => ({ id, name }))} />);
    auto();
    expect(screen.getByText(/還不知道誰會舉球/)).toBeTruthy();
    cleanup();
    render(<Box people={[]} />);
    expect(screen.getByText("先到「球員」加名字。")).toBeTruthy();
  });
  it("發給大家以後，學妹看得到陣形和自己站哪裡；沒上場的人看得到每一隊", () => {
    render(<Box start={setFocus(practiceOf({}), D, "先喊再動")} />);
    auto();
    press("發給大家");
    const pub = now.pubs[D];
    const text = pubText(pub, D, roster);
    expect(focusOf(now, D)).toBe("先喊再動");
    ["4-2 兩邊", "發球順序：", "先接發：開局先退一格", "要注意：先喊再動"].forEach((x) => expect(text).toContain(x));
    cleanup();
    const { rerender } = render(<PubPanel pub={pub} roster={roster} playerId="小琪" onOpen={() => {}} />);
    expect(screen.getAllByText("4-2 兩邊").length).toBeGreaterThan(0);
    expect(within(screen.getByRole("group", { name: "場上的位置" })).getByText("小琪").style.fontWeight).toBe("700");
    rerender(<PubPanel pub={pub} roster={roster} playerId="小夏" onOpen={() => {}} />);
    expect(within(screen.getByRole("group", { name: "場上的位置" })).getByText("小琪").style.fontWeight).toBe("400");
  });
});
