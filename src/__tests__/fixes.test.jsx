// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within, fireEvent, act, cleanup } from "@testing-library/react";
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
  fill("隊名", "新隊");
  press("下一步");
  fill("全隊的名字", NAMES.join(" "));
  press("下一步");
  press("星期二");
  press("完成");
  press("球員");
  press("＋ 新增");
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
  press("比賽");
  press("＋ 新增比賽");
  fill(/比賽名稱/, "系際盃");
  press("建立比賽");
  press("我們先發球");
  press("跟場上一樣，開始");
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

const unfold = (name) => { const b = screen.getByRole("button", { name }); if (b.getAttribute("aria-expanded") === "false") fireEvent.click(b); };
describe("完整測試找到的問題", () => {
  it("比賽中的人和場上的人不能刪，會說明原因", async () => {
    await startSet();
    press("球員"); press("看甲"); unfold(/^身體和基本資料/);
    expect(button("換人，現在是 甲")).toBeTruthy();
    expect(screen.queryByRole("button", { name: "刪除 甲" })).toBe(null);
    expect(screen.getByText("這個人正在比賽，這一局存檔後才能刪除。")).toBeTruthy();
    await patchSave((d) => { d.match = null; });
    press("球員"); press("看甲"); unfold(/^身體和基本資料/);
    expect(screen.getByText("這個人在場上，要先到「陣容」換下來才能刪除。")).toBeTruthy();
  });

  it("刪掉自由球員後，不會留下找不到的人", async () => {
    await makeTeam();
    await patchSave((d) => { const t = d.teams.find((x) => x.name === "新隊"); t.liberoId = t.roster[6].id; });
    press("球員"); press("看甲"); unfold(/^身體和基本資料/);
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
    fill("一次貼多個名字", ["甲", ...Array.from({ length: 35 }, (_, i) => `新${i + 1}`)].join(" "));
    press("一次新增");
    const said = screen.getByRole("status").textContent;
    expect(said).toContain("加了 33 個人。");
    expect(said).toContain("名單上已經有：甲");
    expect(said).toContain("這些沒有加進去：新34、新35");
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
      d.sets = [{ ...one, setNo: 1 }, { ...one, setNo: 2 }];
    });
    press("比賽");
    press(/系際盃/);
    expect(screen.queryByRole("button", { name: "我們先發球" })).toBe(null);
    expect(screen.getByText(/已經 2：0，我們贏了/)).toBeTruthy();
    press("還是要再記一局");
    expect(screen.getByRole("button", { name: "我們先發球" })).toBeTruthy();
  });

  it("全隊失誤、按下有回饋、記錯前面的球可以改，重新整理後還在記分畫面而且能退", async () => {
    await startSet();
    press("我們打下的");
    expect(screen.getByRole("status").textContent).toBe("我們得分，甲繼續發球");
    expect(screen.queryByRole("button", { name: "全隊" })).toBe(null);
    press("乙");
    press("不確定，下一球");
    press("我們能改");
    press("沒喊到");
    press("全隊");
    expect(screen.getByRole("status").textContent).toBe("✓ 記到了：全隊");
    press("不確定，下一球");
    press("撿到");
    press("沒有接發或不確定，下一球");
    expect(score()).toBe("2：1");
    press("改第 1 球");
    fireEvent.click(screen.getAllByRole("button", { name: "難球" }).slice(-1)[0]);
    expect(score()).toBe("1：2");
    await flush(900);
    expect(saved().match.rallies.map((r) => [r.end, r.who, r.serving, r.rot])).toEqual([
      ["themKill", saved().match.court[1], true, 0], ["usGift", "__team", false, 0], ["oppMiss", undefined, false, 0]]);
    cleanup();
    await openApp();
    expect(score()).toBe("1：2");
    press(/上一步/);
    press(/上一步/);
    expect(score()).toBe("0：2");
    press("改第 2 球");
    press("後面漏記一球");
    fireEvent.click(within(screen.getByRole("group", { name: "補一球" })).getByRole("button", { name: "撿到" }));
    expect(score()).toBe("1：2");
    press("刪掉這一球");
    press("確定刪掉");
    expect(score()).toBe("0：2");
  });

  it("不小心結束的那一局，可以打開來繼續改", async () => {
    await startSet();
    press("我們打下的");
    press("甲");
    press("直接得分");
    finish();
    press("打開第 1 局來改");
    expect(score()).toBe("1：0");
    press("撿到");
    press("不確定，下一球");
    finish();
    await flush(900);
    expect(saved().sets).toHaveLength(1);
    expect(saved().sets[0]).toMatchObject({ us: 2, them: 0, setNo: 1 });
  });

  it("匯入播放清單：檢查後變成一場一場，開局就有那一局的影片", async () => {
    const titles = { aaaaaaaaaa1: "12/5 新隊 vs 資工 第1局", aaaaaaaaaa2: "12/5 新隊 vs 資工 第2局", aaaaaaaaaa3: "新隊 vs 電機 第1局" };
    window.YT = { Player: class { getPlaylist() { return Object.keys(titles); } getPlayerState() { return 5; } destroy() {} } };
    vi.stubGlobal("fetch", vi.fn(async (url) => {
      const u = decodeURIComponent(url);
      const id = Object.keys(titles).find((k) => u.includes(k));
      return { ok: true, json: async () => ({ title: id ? titles[id] : "系際盃" }) };
    }));
    await makeTeam();
    await fillCourt();
    press("比賽");
    press("比賽的更多功能"); press("匯入播放清單");
    fill("播放清單連結", "https://youtu.be/aaaaaaaaaa1");
    press("讀清單");
    expect(screen.getByRole("alert").textContent).toContain("這不是播放清單的連結");
    fill("播放清單連結", "https://www.youtube.com/playlist?list=PLabcdefghijkl");
    press("讀清單");
    await flush(500);
    expect(screen.getByText("認不出日期，請填日期")).toBeTruthy();
    expect(button("匯入").disabled).toBe(true);
    fill("沒有日期的，都填這一天", "2026-12-06");
    press("匯入 2 場、3 支影片");
    await flush(900);
    expect(saved().games.map((g) => [g.name, g.date, g.opponent])).toEqual([["系際盃", "2026-12-05", "資工"], ["系際盃", "2026-12-06", "電機"]]);
    press(/^vs 資工/);
    press("我們先發球");
  press("跟場上一樣，開始");
    await flush(900);
    expect(saved().match.video).toBe("https://youtu.be/aaaaaaaaaa1");
    delete window.YT;
    vi.unstubAllGlobals();
  });

  it("星星：剛才那一球和前面的球都能標記，按上一步不會不見，看結果找得到", async () => {
    await startSet();
    press("撿到");
    press("不確定，下一球");
    press(/標記剛才這一球/);
    expect(button("標記第 1 球").getAttribute("aria-pressed")).toBe("true");
    press("撿到");
    press("不確定，下一球");
    press("撿到");
    press("標記第 2 球");
    press(/上一步/);
    await flush(900);
    expect(saved().match.rallies.map((r) => !!r.star)).toEqual([true, true]);
    press("標記第 1 球");
    finish();
    press("★ 標記的球：1 球");
    expect(screen.getByText("第 1 局第 2 球")).toBeTruthy();
    press("標記第 1 局第 2 球");
    await flush(900);
    expect(saved().sets[0].rallies.some((r) => r.star)).toBe(false);
  });
});
