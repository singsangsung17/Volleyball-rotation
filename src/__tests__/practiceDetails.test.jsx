// @vitest-environment happy-dom
import { useState } from "react";
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { PracticePage } from "../ui/pages/PracticePage.jsx";
import { TallyForm } from "../ui/pages/PracticeParts.jsx";
import { comingSpots, tagOf } from "../domain/practice/positions.js";
import { teamOn } from "../domain/practice/rank.js";
import { putTally } from "../domain/practice/tally.js";
import { dateOf } from "../domain/match/game.js";
import { addDays, practiceOf, setLeave } from "../domain/practice/practice.js";

const D = addDays(dateOf(), 2);
const SIDES = "砲背(雙)";
const spots = { 小安: "舉球", 小晴: "舉球", 小琪: "大砲", 小葵: "大砲", 小雨: "副攻", 小恩: "副攻", 小柔: "自由", 小沐: "舉球", 小荷: "大砲", 小芸: "副攻" };
const roster = Object.entries(spots).map(([name, pos]) => ({ id: name, name, able: { [pos]: 2 } }));
const base = { ...practiceOf({}), plan: { week: [], extra: [D], off: [] } };
const press = (name, where = screen) => fireEvent.click(where.getByRole("button", { name }));
const Box = () => {
  const [practice, set] = useState(base);
  return <PracticePage team={{ id: "t", roster, practice }} games={[]} me={null} lineup={{ court: [], mode: SIDES }} levelOf={() => 0} onPractice={(fn) => set(fn)} />;
};
const bench = () => within(screen.getByRole("group", { name: "還沒上場" })).getAllByRole("button").map((b) => b.getAttribute("aria-label")).filter((x) => x && spots[x.split(" ")[0]]);
window.scrollTo = () => {};
afterEach(cleanup);

describe("誰會來：缺什麼位置", () => {
  it("算各位置幾個人，請假的不算，少的會寫", () => {
    const at = (p) => comingSpots(p, roster, D, { mode: SIDES });
    expect(at(base)).toMatchObject({ lacks: [], mode: "4-2 兩邊" });
    expect(at(base).counts).toEqual([["舉球", 3], ["大砲", 3], ["攔中", 0], ["副攻", 3], ["自由", 1]]);
    const p = ["小雨", "小恩"].reduce((q, id) => setLeave(q, id, D, { id: "m" }), base);
    expect(at(p).lacks).toEqual([["副攻", 1]]);
  });
  it("還在學的寫學什麼；沒勾的看主要位置", () => {
    expect(tagOf({ able: { 大砲: 1 } })).toBe("學大砲");
    expect(tagOf({ able: { 大砲: 1, 副攻: 2 } })).toBe("副攻");
    expect(tagOf({ able: { 大砲: 1, 副攻: 2 } }, "大砲")).toBe("學大砲");
    expect(tagOf({ role: "攔中" })).toBe("攔中");
    expect(tagOf({})).toBe("");
  });
});

describe("分隊：換人和一次安排好幾個", () => {
  it("點場上的大砲，會打大砲的人排前面", () => {
    render(<Box />);
    press(/^分隊和站位/);
    press("都讓系統排");
    const on = ["小琪", "小葵", "小荷"].filter((n) => !bench().includes(n));
    expect(bench()[0]).not.toBe("小荷");
    press(on[0]);
    expect(spots[bench()[0]]).toBe("大砲");
    expect(document.body.textContent).toContain("會打大砲的在前面");
  });
  it("一次選三個人幫忙練陣型；學習先列同位置的人", () => {
    render(<Box />);
    press(/^分隊和站位/);
    press("都讓系統排");
    const all = bench();
    expect(all).toHaveLength(3);
    all.forEach((n) => press(n));
    expect(document.body.textContent).toContain("選了 3 個人");
    press(all[2]);
    press("幫忙練陣型");
    expect([...bench()].sort()).toEqual([all[2], ...all.slice(0, 2).map((n) => `${n} 幫忙練陣型`)].sort());
    press(all[2]);
    press("學習");
    press(/學觀念跑位/);
    const see = () => within(screen.getByRole("group", { name: "看誰學" })).getAllByRole("button").map((b) => b.textContent);
    expect(see().every((x) => x.startsWith(spots[all[2]]))).toBe(true);
    press("看別的位置");
    expect(see().length).toBe(7);
  });
});

describe("記顆數：自動跳下一格、全隊幾成", () => {
  const Tally = () => {
    const [people, set] = useState(roster.slice(0, 3));
    return <TallyForm people={people} date={D} manage onTally={(id, d, k, v) => set((r) => putTally(r, id, d, k, v))} onBalls={() => {}} onSee={() => {}} />;
  };
  it("不會再有下一位數才跳；可能是十幾顆就等", () => {
    render(<Tally />);
    press("每人 20 顆");
    const box = (n) => screen.getByLabelText(`${n}發進幾顆`);
    box("小安").focus();
    fireEvent.change(box("小安"), { target: { value: "1" } });
    expect(document.activeElement).toBe(box("小安"));
    fireEvent.change(box("小安"), { target: { value: "15" } });
    expect(document.activeElement).toBe(box("小晴"));
    fireEvent.change(box("小晴"), { target: { value: "7" } });
    expect(document.activeElement).toBe(box("小琪"));
    expect(box("小安").value).toBe("15");
  });
  it("只拿兩次都有測的人比", () => {
    const t = (id, a, b) => ({ id, name: id, tally: { ...(a === null ? {} : { "2026-12-01": { serve: { n: 10, ok: a } } }), "2026-12-03": { serve: { n: 10, ok: b } } } });
    expect(teamOn([t("a", 5, 7), t("b", null, 1)], "2026-12-03", "serve")).toEqual({ pct: 40, than: "比上次進步" });
    expect(teamOn([t("b", null, 1)], "2026-12-03", "serve")).toEqual({ pct: 10, than: "" });
    expect(teamOn([], "2026-12-03", "serve")).toBe(null);
  });
});
