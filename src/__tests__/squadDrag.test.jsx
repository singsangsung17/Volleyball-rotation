// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { SquadPanel } from "../ui/pages/SquadPanel.jsx";
import { practiceOf, setLeave } from "../domain/practice/practice.js";

const D = "2027-01-05";
const spots = { 小安: "舉球", 小晴: "舉球", 小琪: "大砲", 小葵: "大砲", 小雨: "副攻", 小恩: "副攻", 小柔: "自由", 小沐: "舉球", 小荷: "大砲", 小栗: "大砲", 小芸: "副攻", 小寧: "自由", 小夏: "大砲" };
const roster = Object.entries(spots).map(([name, wish1]) => ({ id: name, name, wish1 }));
let now;
function Box({ start, manage = true }) {
  const [practice, set] = useState(start || practiceOf({}));
  return <SquadPanel practice={practice} roster={roster} date={D} lineup={{ court: [] }} manage={manage} onPractice={(fn) => set((p) => { now = fn(p); return now; })} onLineup={() => {}} />;
}
const at = (name) => screen.getByRole("button", { name });
const team = () => now.days[D].teams[0].lineup;
const pointer = (type, el, x, y, pointerType) => act(() => { el.dispatchEvent(new PointerEvent(type, { bubbles: true, cancelable: true, pointerId: 1, pointerType, button: 0, clientX: x, clientY: y })); });
const drag = (from, to, { type = "mouse", wait = 0 } = {}) => {
  const el = at(from);
  document.elementFromPoint = () => (to ? at(to) : document.body);
  pointer("pointerdown", el, 10, 300, type);
  if (wait) act(() => { vi.advanceTimersByTime(wait); });
  pointer("pointermove", el, 90, 300, type);
  pointer("pointerup", el, 90, 300, type);
  fireEvent.click(el);
};
beforeEach(() => { vi.useFakeTimers(); now = null; render(<Box />); fireEvent.click(at("都讓系統排")); fireEvent.click(at("發給大家")); fireEvent.click(at("不寫，直接發給大家")); });
afterEach(() => { cleanup(); vi.useRealTimers(); delete document.elementFromPoint; });

describe("分隊：拖人交換位置", () => {
  it("拖到另一格，兩個人互換，格子的位置不變", () => {
    const was = team();
    const [a, b] = [was.court[0], was.court[1]];
    drag(a, b);
    expect(team().court).toEqual([b, a, ...was.court.slice(2)]);
    expect(team().who[a].role).toBe(was.who[b].role);
    expect(team().who[b].role).toBe(was.who[a].role);
    expect(at(a).getAttribute("aria-pressed")).toBe("false");
  });
  it("還沒上場的人拖上去，被換的人下來；反過來拖也一樣", () => {
    const z = team().court.indexOf("小葵");
    drag("小荷", "小葵");
    expect(team().court[z]).toBe("小荷");
    expect(within(screen.getByRole("group", { name: "還沒上場" })).getByRole("button", { name: "小葵" })).toBeTruthy();
    drag("小荷", "小葵");
    expect(team().court[z]).toBe("小葵");
  });
  it("拖到自由那一格，就換自由球員", () => {
    drag("小寧", "小柔");
    expect(team().liberoId).toBe("小寧");
  });
  it("拖到空的格子就補上去", () => {
    const z = team().court.indexOf("小琪");
    const p = setLeave(now, "小琪", D, { id: "m" });
    cleanup();
    render(<Box start={p} />);
    drag("小夏", "大砲空位");
    expect(team().court[z]).toBe("小夏");
  });
  it("放在場外、或兩個都還沒上場，什麼都不變", () => {
    const was = now;
    drag("小葵", null);
    drag("小荷", "小夏");
    expect(now).toBe(was);
  });
  it("手機：手指按到名字就能拖，瀏覽器不會搶去捲頁面", () => {
    expect(at("小葵").style.touchAction).toBe("none");
    expect(at("小荷").style.touchAction).toBe("none");
    drag("小荷", "小葵", { type: "touch", wait: 250 });
    expect(team().court).toContain("小荷");
  });
  it("手機：很快滑一下是捲頁面，不會換人", () => {
    const was = now;
    const scroll = vi.spyOn(window, "scrollBy").mockImplementation(() => {});
    const el = at("小荷");
    document.elementFromPoint = () => at("小葵");
    pointer("pointerdown", el, 90, 600, "touch");
    act(() => { vi.advanceTimersByTime(100); });
    pointer("pointermove", el, 90, 300, "touch");
    pointer("pointerup", el, 90, 300, "touch");
    expect(now).toBe(was);
    expect(scroll).toHaveBeenCalled();
    scroll.mockRestore();
  });
  it("按久一點但沒有移動，還是算點名字", () => {
    const el = at("小葵");
    pointer("pointerdown", el, 10, 300, "touch");
    act(() => { vi.advanceTimersByTime(400); });
    pointer("pointerup", el, 10, 300, "touch");
    fireEvent.click(el);
    expect(at("小葵").getAttribute("aria-pressed")).toBe("true");
  });
  it("學妹看的畫面拖不動", () => {
    const p = now;
    cleanup();
    render(<Box start={p} manage={false} />);
    expect(document.querySelector("[data-drag^='seat']")).toBe(null);
    expect(at("小荷").style.touchAction).toBe("");
    expect(screen.queryByText(/按住名字拖/)).toBe(null);
  });
});
