// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act, cleanup } from "@testing-library/react";
import RotationBoard from "../App.jsx";
import { STORAGE_KEY } from "../data/storage.js";

const button = (name) => screen.getByRole("button", { name });
const press = (name) => fireEvent.click(button(name));
const fill = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const score = () => screen.getByLabelText("比分").textContent;
const flush = (ms = 0) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const saved = () => JSON.parse(window.localStorage.getItem(STORAGE_KEY));
const NAMES = ["甲", "乙", "丙", "丁", "戊", "己", "庚"];

const openApp = async () => { render(<RotationBoard />); await flush(); };
const makeTeam = async () => {
  await openApp();
  fireEvent.change(screen.getByPlaceholderText("隊伍名稱"), { target: { value: "新隊" } });
  press("＋ 建立隊伍");
  fill("一次貼多個名字", NAMES.join(" "));
  press("一次新增");
};
const fillCourt = async () => {
  await flush(900);
  const d = saved();
  const t = d.teams.find((x) => x.name === "新隊");
  t.court = t.roster.slice(0, 6).map((e) => e.id);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(d));
  cleanup();
  await openApp();
};
const startSet = async () => {
  await makeTeam();
  await fillCourt();
  press("③ 比賽");
  press("＋ 新增比賽");
  fill(/比賽名稱/, "系際盃");
  press("建立比賽");
  press("先發球");
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-29T10:00:00+08:00"));
  window.localStorage.clear();
});
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("球員資料", () => {
  it("名字必填、不能重複，資料存得起來", async () => {
    await makeTeam();
    press("新增球員");
    expect(screen.getByRole("alert").textContent).toBe("請填名字");
    fill(/^名字/, "甲");
    press("新增球員");
    expect(screen.getByRole("alert").textContent).toBe("已經有「甲」了");
    fill(/^名字/, "辛");
    fill("第一志願", "舉球");
    fill("第二志願", "自由");
    fill("身高（公分）", "165");
    fill("慣用手", "左手");
    press("新增球員");
    await flush(900);
    const t = saved().teams.find((x) => x.name === "新隊");
    expect(t.roster).toHaveLength(8);
    expect(t.roster[7]).toMatchObject({ name: "辛", wish1: "舉球", wish2: "自由", height: 165, hand: "左手" });
  });

  it("編輯和刪除，刪除要按兩次", async () => {
    await makeTeam();
    press("編輯 庚");
    fireEvent.change(screen.getAllByLabelText(/^名字/)[1], { target: { value: "壬" } });
    press("存起來");
    press("刪除 壬");
    expect(button("刪除 壬").textContent).toBe("確定刪除");
    press("刪除 壬");
    expect(screen.queryByText("壬")).toBe(null);
  });
});

describe("開比賽", () => {
  it("沒填比賽名稱不能建立，陣容沒排滿不能開始", async () => {
    await makeTeam();
    press("③ 比賽");
    press("＋ 新增比賽");
    press("建立比賽");
    expect(screen.getByRole("alert").textContent).toBe("請填比賽名稱");
    fill(/比賽名稱/, "系際盃");
    press("建立比賽");
    expect(screen.queryByRole("button", { name: "先發球" })).toBe(null);
    expect(button("去排陣容")).toBeTruthy();
  });
});

describe("按兩下記分", () => {
  it("記球、點名字、上一步，存起來後結果對得上", async () => {
    await startSet();
    press("我們打下的");
    expect(screen.getByText("誰打下的？")).toBeTruthy();
    press("甲");
    expect(score()).toBe("1：0");
    press("我們送的");
    press("不在上面");
    press("庚");
    press("被打下的");
    press("不確定");
    press("對方送的");
    expect(score()).toBe("2：2");
    press(/^← 上一步/);
    expect(score()).toBe("1：2");
    press("結束並存檔");
    press("還沒打完，確定結束");
    expect(button("我們送的 1 分")).toBeTruthy();
    expect(button("庚：我們送的 1 球")).toBeTruthy();
    press("被打下的 1 分");
    fireEvent.change(screen.getByLabelText("第 1 局第 3 球是誰"), { target: { value: screen.getByRole("option", { name: "乙" }).value } });
    expect(button("乙：被打下的 1 球")).toBeTruthy();
    await flush(900);
    const d = saved();
    expect(d.games).toHaveLength(1);
    expect(d.sets[0]).toMatchObject({ gameId: d.games[0].id, setNo: 1, us: 1, them: 2, input: "quick" });
    expect(screen.getByLabelText(/第幾局/).value).toBe("2");
  });

  it("沒點名字可以直接記下一球，重新打開接得上", async () => {
    await startSet();
    press("我們打下的");
    press("對方送的");
    await flush(900);
    cleanup();
    await openApp();
    press("③ 比賽");
    press("繼續記");
    expect(score()).toBe("2：0");
  });

  it("打到 25 分就停，存起來後局數是 1：0", async () => {
    await startSet();
    for (let i = 0; i < 25; i++) press("對方送的");
    expect(score()).toBe("25：0");
    expect(button("對方送的").disabled).toBe(true);
    press("存起來，看結果");
    expect(screen.getByLabelText("局數").textContent).toBe("1：0");
  });
});
