// @vitest-environment happy-dom
import { describe, it, expect, beforeEach, afterEach, vi } from "vitest";
import { act } from "react";
import { createRoot } from "react-dom/client";
import RotationBoard from "../App.jsx";
import { STORAGE_KEY, STORAGE_V, buildBackup } from "../data/storage.js";
import { newTeam } from "../domain/team/team.js";

const NOTICE = "比較新的版本存的";
const newerSave = JSON.stringify({ v: STORAGE_V + 1, teams: [{ id: "n1", name: "新版隊伍" }], extra: { keep: true } });

let root;
let host;
const button = (text) => [...host.querySelectorAll("button")].find((b) => b.textContent.trim() === text);
const click = (text) => act(async () => { button(text).click(); });
const starts = (text) => act(async () => { [...host.querySelectorAll("button")].find((b) => b.textContent.startsWith(text)).click(); });
const openLineup = async () => { await starts("4-2 兩邊"); await starts("看六輪站位"); await starts("排人"); await starts("其他設定"); };
const type = (sel, value) => act(async () => {
  const el = host.querySelector(sel);
  Object.getOwnPropertyDescriptor(Object.getPrototypeOf(el), "value").set.call(el, value);
  el.dispatchEvent(new Event("input", { bubbles: true }));
});
const addPlayer = async (name) => {
  if (button("＋ 新增")) await click("＋ 新增");
  const input = host.querySelector("form input");
  await act(async () => {
    Object.getOwnPropertyDescriptor(window.HTMLInputElement.prototype, "value").set.call(input, name);
    input.dispatchEvent(new Event("input", { bubbles: true }));
  });
  await click("新增球員");
};
const wait = (ms) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const saved = () => window.localStorage.getItem(STORAGE_KEY);
const mount = async (raw) => {
  if (raw) window.localStorage.setItem(STORAGE_KEY, raw);
  await act(async () => { root.render(<RotationBoard />); });
  await wait(0);
};
const chooseBackup = async (text) => {
  const input = host.querySelector('input[type="file"]');
  Object.defineProperty(input, "files", { configurable: true, value: [{ text: async () => text }] });
  await act(async () => { input.dispatchEvent(new Event("change", { bubbles: true })); });
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
  window.localStorage.clear();
  host = document.createElement("div");
  document.body.appendChild(host);
  root = createRoot(host);
});

afterEach(async () => {
  await act(async () => { root.unmount(); });
  host.remove();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("存檔比程式新", () => {
  it("顯示提示", async () => {
    await mount(newerSave);
    expect(host.textContent).toContain(NOTICE);
  });

  it("按「儲存」不會寫入", async () => {
    await mount(newerSave);
    await click("進入");
    await click("陣容"); await openLineup();
    await click("儲存");
    await wait(2000);
    expect(saved()).toBe(newerSave);
  });

  it("按「清除儲存並還原預設」不會刪掉存檔", async () => {
    await mount(newerSave);
    await click("清除儲存並還原預設");
    await wait(2000);
    expect(saved()).toBe(newerSave);
  });

  it("改了畫面上的資料也不會自動寫入", async () => {
    await mount(newerSave);
    await click("進入");
    await click("球員");
    await addPlayer("甲");
    await wait(2000);
    expect(saved()).toBe(newerSave);
  });

  it("只選了備份檔、沒有再按一次確認，不會寫入", async () => {
    await mount(newerSave);
    await chooseBackup(buildBackup({ teams: [newTeam("備份隊")], activeId: null, match: null, sets: [] }));
    await wait(4000);
    expect(saved()).toBe(newerSave);
  });

  it("確認匯入備份後會寫入，提示消失，之後可以照常儲存", async () => {
    await mount(newerSave);
    await chooseBackup(buildBackup({ teams: [newTeam("備份隊")], activeId: null, match: null, sets: [] }));
    await click("再按一次確認匯入");
    expect(JSON.parse(saved()).v).toBe(STORAGE_V);
    expect(JSON.parse(saved()).teams[0].name).toBe("備份隊");
    expect(host.textContent).not.toContain(NOTICE);
    await click("進入");
    await addPlayer("甲");
    await click("陣容"); await openLineup();
    await click("儲存");
    expect(JSON.parse(saved()).teams[0].roster).toHaveLength(1);
  });
});

describe("存檔版本相同或沒有存檔", () => {
  it("沒有提示，按「儲存」照常寫入相同格式", async () => {
    const team = newTeam("原本的隊");
    await mount(JSON.stringify({ v: STORAGE_V, teams: [team], activeId: team.id, match: null, sets: [] }));
    expect(host.textContent).not.toContain(NOTICE);
    await addPlayer("甲");
    await click("陣容"); await openLineup();
    await click("儲存");
    const d = JSON.parse(saved());
    expect(Object.keys(d)).toEqual(["v", "teams", "activeId", "match", "sets", "games"]);
    expect(d.v).toBe(STORAGE_V);
    expect(d.teams[0].name).toBe("原本的隊");
    expect(d.teams[0].roster).toHaveLength(1);
  });

  it("第一次使用沒有提示，按「儲存」會寫入", async () => {
    await mount();
    expect(host.textContent).not.toContain(NOTICE);
    expect(host.textContent).toContain("你們隊叫什麼？");
    await type("input", "新隊");
    await click("下一步");
    await type("textarea", "甲 乙");
    await click("下一步");
    await click("沒有固定，一天一天加");
    await click("陣容"); await openLineup();
    await click("儲存");
    expect(JSON.parse(saved()).v).toBe(STORAGE_V);
    expect(JSON.parse(saved()).teams.map((t) => [t.name, t.roster.length])).toEqual([["新隊", 2]]);
  });
});
