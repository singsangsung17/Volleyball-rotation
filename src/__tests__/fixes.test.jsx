// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, fireEvent, act, cleanup } from "@testing-library/react";
import RotationBoard from "../App.jsx";
import { STORAGE_KEY } from "../data/storage.js";

const button = (name) => screen.getByRole("button", { name });
const press = (name) => fireEvent.click(button(name));
const fill = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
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

const patchSave = async (change) => {
  await flush(900);
  const d = saved();
  change(d);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(d));
  cleanup();
  await openApp();
};
const finish = () => { press("結束並存檔"); press("還沒打完，確定結束"); };

describe("完整測試找到的問題", () => {
  it("比賽中的人和場上的人不能刪，會說明原因", async () => {
    await startSet();
    press("① 球員");
    expect(button("換人，現在是 甲")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "刪除 甲" })).toBe(null);
    expect(screen.getByText("這個人正在比賽，這一局存檔後才能刪除。")).toBeTruthy();
    await patchSave((d) => { d.match = null; });
    press("① 球員");
    expect(screen.getByText("這個人在場上，要先到「② 陣容」換下來才能刪除。")).toBeTruthy();
  });

  it("刪掉自由球員後，不會留下找不到的人", async () => {
    await makeTeam();
    await patchSave((d) => { const t = d.teams.find((x) => x.name === "新隊"); t.liberoId = t.roster[6].id; });
    press("① 球員");
    press("上一位");
    press("刪除 庚");
    press("刪除 庚");
    await flush(900);
    const t = saved().teams.find((x) => x.name === "新隊");
    expect(t.roster).toHaveLength(6);
    expect(t.liberoId).toBe(null);
  });

  it("沒有加進去的名字會列出來", async () => {
    await makeTeam();
    fill("一次貼多個名字", ["甲", ...Array.from({ length: 15 }, (_, i) => `新${i + 1}`)].join(" "));
    press("一次新增");
    const said = screen.getByRole("status").textContent;
    expect(said).toContain("加了 13 個人。");
    expect(said).toContain("名單上已經有：甲");
    expect(said).toContain("這些沒有加進去：新14、新15");
  });

  it("不是發球的人打下，不會出現發球直接得分", async () => {
    await startSet();
    press("我們打下的");
    press("乙");
    expect(screen.queryByRole("button", { name: "直接得分" })).toBe(null);
    press(/上一步/);
    press("甲");
    expect(button("直接得分")).toBeTruthy();
  });

  it("已經分出勝負的比賽，要再記一局會先提醒", async () => {
    await startSet();
    press("我們打下的");
    press("甲");
    press("直接得分");
    finish();
    await patchSave((d) => {
      d.games[0].bestOf = 3;
      const one = { ...d.sets[0], us: 25, them: 10 };
      d.sets = [{ ...one, set: 1 }, { ...one, set: 2 }];
    });
    press("③ 比賽");
    press(/系際盃/);
    expect(screen.queryByRole("button", { name: "先發球" })).toBe(null);
    expect(screen.getByText(/已經 2：0，我們贏了/)).toBeTruthy();
    press("還是要再記一局");
    expect(screen.getByRole("button", { name: "先發球" })).toBeTruthy();
  });
});
