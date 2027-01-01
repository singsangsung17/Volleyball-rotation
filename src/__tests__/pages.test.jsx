// @vitest-environment happy-dom
import { describe, it, expect, afterEach, beforeEach } from "vitest";
import { render, screen, fireEvent, cleanup, within } from "@testing-library/react";
import App from "../App.jsx";

const ids = ["甲", "乙", "丙", "丁", "戊", "己"];
const save = {
  v: 19, activeId: "t", match: null, games: [], sets: [],
  teams: [{ id: "t", name: "測試隊", roster: ids.map((name, i) => ({ id: `p${i}`, name, role: ["舉球", "攔中", "大砲"][i % 3] })), court: ids.map((_, i) => `p${i}`), mode: "中砲(雙)", slotRot: 0, pri: {}, backMode: "def", tweaks: {}, liberoId: null, recvMode: "R5", anchors: null }],
};
const press = (name) => fireEvent.click(screen.getAllByRole("button", { name })[0]);
const has = (name) => screen.queryAllByRole("button", { name }).length > 0;
const nav = () => within(screen.getByRole("navigation")).getAllByRole("button").map((b) => b.textContent);

beforeEach(async () => {
  window.localStorage.clear();
  window.localStorage.setItem("volley-squad-v1", JSON.stringify(save));
  render(<App />);
  await screen.findByRole("navigation");
});
afterEach(cleanup);

describe("頁數整理", () => {
  it("管理層五頁，全圖和定點併進陣容", () => {
    expect(nav()).toEqual(["練習", "球員", "陣容", "比賽", "分析"]);
    press("陣容");
    ["排人", "六輪全圖", "微調站位"].forEach((n) => expect(has(n)).toBe(true));
    press("微調站位");
    expect(screen.getByText(/幾個人接/)).toBeTruthy();
    press("六輪全圖");
    expect(screen.getByText("顯示：")).toBeTruthy();
  });
  it("隊員四頁，只能看陣容，不能改", () => {
    press("隊伍設定");
    press(/^看隊員看到的樣子/);
    expect(nav()).toEqual(["練習", "比賽", "我的", "分析"]);
    press("六輪全圖和試排");
    expect(has("排人")).toBe(false);
    expect(has("微調站位")).toBe(false);
    expect(has("一球一球走")).toBe(true);
    press("比賽");
    expect(has("比賽的更多功能")).toBe(false);
    press("我的");
    expect(has("＋ 新增")).toBe(false);
    press("回到管理");
    expect(nav()).toEqual(["練習", "球員", "陣容", "比賽", "分析"]);
  });
  it("備份在右上角，打開再回來還在同一支隊伍", () => {
    press("隊伍設定");
    press(/^資料備份/);
    expect(has("匯出備份")).toBe(true);
    press("回到上一頁");
    press("回到上一頁");
    expect(has("匯出備份")).toBe(false);
    expect(nav()).toHaveLength(5);
  });
});
