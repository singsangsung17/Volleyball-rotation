// @vitest-environment happy-dom
import { describe, it, expect, afterEach, beforeEach } from "vitest";
import { render, screen, fireEvent, cleanup, within } from "@testing-library/react";
import App from "../App.jsx";
import { dateOf } from "../domain/match/game.js";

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
  it("管理層五頁，陣容在球員和比賽中間", () => {
    expect(nav()).toEqual(["練習", "球員", "陣容", "比賽", "分析"]);
    press("陣容");
    ["逆轉一格", "輪轉一格", "舉球互換", "看六輪全圖", "其他設定"].forEach((n) => expect(has(n)).toBe(true));
    press("看六輪全圖");
    expect(screen.getByText(/幾個人接/)).toBeTruthy();
    expect(screen.getByText("顯示：")).toBeTruthy();
    press("隊伍設定"); press(/^每種陣形預設站哪裡/);
    expect(screen.getByText(/按住圓圈拖動/)).toBeTruthy();
  });
  it("隊員三頁，只能看陣容，不能改", () => {
    press("隊伍設定");
    press(/^看隊員看到的樣子/);
    expect(nav()).toEqual(["練習", "比賽", "我的"]);
    press("比賽"); press(/^正式陣容/); press("六輪全圖");
    expect(has("輪轉一格")).toBe(false);
    expect(screen.queryByLabelText("幾個人接發球")).toBe(null);
    expect(has("一球一球走")).toBe(true);
    press("比賽");
    expect(has("比賽的更多功能")).toBe(false);
    press("我的");
    expect(has("＋ 新增")).toBe(false);
    press("回到管理");
    expect(nav()).toEqual(["練習", "球員", "陣容", "比賽", "分析"]);
  });
  it("比賽頁分下一場和打過的，點同一頁回到清單", () => {
    press("比賽");
    press("＋ 新增比賽");
    fireEvent.change(screen.getByLabelText(/比賽名稱/), { target: { value: "新年盃" } });
    press("建立比賽");
    expect(has(/^正式陣容/)).toBe(false);
    press("比賽");
    expect(has(/^正式陣容/)).toBe(false);
    expect(screen.getByRole("heading", { name: "下一場" })).toBeTruthy();
    expect(screen.queryByRole("heading", { name: "打過的" })).toBe(null);
    press("記這場比賽");
    expect(screen.getByText("記第 1 局")).toBeTruthy();
    press("不一樣，改陣容");
    press("回到上一頁");
    expect(screen.getByText("記第 1 局")).toBeTruthy();
  });
  it("從比賽看和練習的變化在分析，隊員打開我的", () => {
    press("分析");
    expect(screen.getByText("還沒有比賽的紀錄")).toBeTruthy();
    press("練習的變化");
    expect(screen.getByText("還沒有發球的紀錄")).toBeTruthy();
    press("隊伍設定");
    press(/^看隊員看到的樣子/);
    press("我的");
    expect(has("從比賽看")).toBe(false);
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

describe("比賽當天", () => {
  const on = () => within(screen.getByRole("navigation")).getAllByRole("button").find((b) => b.getAttribute("aria-current")).textContent;
  const openWith = async (date) => {
    cleanup();
    window.localStorage.setItem("volley-squad-v1", JSON.stringify({ ...save, games: [{ id: "g", teamId: "t", name: "新年盃", date, kind: "正式比賽" }] }));
    render(<App />);
    await screen.findByRole("navigation");
  };
  it("有正式比賽的那天先到比賽，其他天先到練習，也點得回練習", async () => {
    await openWith("2999-01-01");
    expect(on()).toBe("練習");
    await openWith(dateOf());
    expect(on()).toBe("比賽");
    press("練習");
    expect(on()).toBe("練習");
  });
});
