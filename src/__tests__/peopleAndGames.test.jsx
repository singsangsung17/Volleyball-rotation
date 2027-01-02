// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { GamesPage } from "../ui/pages/GamesPage.jsx";
import { MyProgress } from "../ui/pages/MyProgress.jsx";
import { PersonSkills } from "../ui/pages/PersonSkills.jsx";
import { PlayersPage } from "../ui/pages/PlayersPage.jsx";
import { WishLine } from "../ui/pages/WishPick.jsx";

const press = (name) => fireEvent.click(screen.getByRole("button", { name }));
afterEach(cleanup);

describe("球員名單", () => {
  it("寫出會打、在練和志願；沒填的會說", () => {
    const roster = [{ id: "a", name: "甲", number: 10, able: { 大砲: 2, 副攻: 1 }, wish1: "大砲", wish2: "副攻" }, { id: "b", name: "乙" }];
    render(<PlayersPage roster={roster} sets={[]} games={[]} keepWhy={() => null} />);
    const lines = [...screen.getByRole("button", { name: "看甲" }).querySelectorAll('span[style*="block"]')].map((x) => x.textContent);
    expect(lines).toEqual(["會打：大砲", "在練：副攻", "志願：大砲、副攻"]);
    expect(screen.getByRole("button", { name: "看乙" }).textContent).toContain("還沒勾會打的位置");
  });
});

describe("一個人的強弱", () => {
  it("沒資料的收成一行，有資料的寫照什麼排", () => {
    const rally = (who, first) => ({ won: true, rot: 0, serving: true, serverId: who, first });
    const sets = [{ input: "quick", court: ["a", "b", null, null, null, null], rallies: [rally("a", "good"), rally("a", "good"), rally("b", "plain")] }];
    const roster = [{ id: "a", name: "甲" }, { id: "b", name: "乙" }];
    render(<PersonSkills e={roster[0]} roster={roster} sets={sets} levelOf={() => 0} onItem={() => {}} onPatch={() => {}} />);
    expect(within(screen.getByRole("region", { name: "發球" })).getByText("照有效發球率排，有數據的 2 個人裡第 1。人太少，先不標強弱。")).toBeTruthy();
    expect(screen.getByText(/^還沒有資料：.*接發球/)).toBeTruthy();
    expect(document.body.textContent).not.toContain("目前沒有記");
  });
});

describe("比賽清單", () => {
  it("同一個盃賽放一起，對手寫大；只有一場的寫比賽名稱", () => {
    const g = (id, name, date, opponent) => ({ id, teamId: "t", name, date, opponent, kind: "正式比賽", bestOf: 3 });
    const games = [g("1", "冬季盃", "2026-12-05", "紅隊"), g("2", "冬季盃", "2026-12-06", "藍隊"), g("3", "週末賽", "2026-11-21", "灰隊"), g("4", "沒對手", "2026-11-01", "")];
    const won = { gameId: "2", setNo: 1, us: 25, them: 20, rallies: [] };
    render(<GamesPage team={{ id: "t", roster: [] }} games={games} sets={[won]} match={null} openId={null} setOpenId={() => {}} formal={{ at: 3 }} />);
    const cup = within(screen.getByRole("group", { name: "冬季盃" }));
    expect(cup.getAllByRole("button").map((b) => b.textContent.slice(0, 4))).toEqual(["對 藍隊", "對 紅隊"]);
    expect(cup.getByText("贏 1 場，輸 0 場")).toBeTruthy();
    expect(screen.getByRole("button", { name: /^對 灰隊/ }).textContent).toContain("週末賽");
    expect(screen.getByRole("button", { name: /^沒對手/ })).toBeTruthy();
  });
});

describe("學妹的「我的」", () => {
  it("只列最近 3 次和最好的一次，按了才看全部", () => {
    const tally = Object.fromEntries([9, 4, 4, 6, 7, 8].map((ok, i) => [`2026-12-0${i + 1}`, { serve: { n: 10, ok } }]));
    render(<MyProgress player={{ id: "a", tally }} sets={[]} />);
    expect(screen.getAllByText(/^發進/).map((x) => x.textContent)).toEqual(["發進 8／10", "發進 7／10", "發進 6／10", "發進 9／10"]);
    expect(screen.getByText("進步了，最近 3 次 70%")).toBeTruthy();
    press("看全部 6 次");
    expect(screen.getAllByText(/^發進/)).toHaveLength(6);
  });
  it("志願收成一行，按改才打開", () => {
    render(<WishLine player={{ id: "a", wish1: "大砲", wish2: "" }} onWish={() => {}} />);
    expect(screen.getByText("第一志願 大砲")).toBeTruthy();
    expect(screen.queryByRole("group", { name: "第二志願" })).toBe(null);
    press("改志願");
    expect(screen.getByRole("group", { name: "第二志願" })).toBeTruthy();
  });
});

describe("球員頁：重點在最上面", () => {
  const tally = (a, b) => Object.fromEntries([a, a, a, b, b, b].map((ok, i) => [`2026-12-0${i + 1}`, { serve: { n: 10, ok }, receive: { n: 10, ok: 5 } }]));
  const roster = [{ id: "a", name: "甲", number: 11, height: 165, able: { 大砲: 2 }, tally: tally(8, 6) }];
  it("先寫進步退步和要練什麼，其他點了才打開", () => {
    render(<PlayersPage roster={roster} sets={[]} games={[]} keepWhy={() => null} onPatch={() => {}} />);
    press("看甲");
    const top = screen.getByRole("group", { name: "最近練得怎樣" }).textContent;
    expect(top).toContain("發球比之前退步，接發跟之前差不多。可以先練發球。");
    expect(top).toContain("發球進之前 80%最近 60%退步");
    expect(screen.queryByRole("button", { name: "改 甲 的名字和資料" })).toBe(null);
    press(/^身體和基本資料/);
    expect(screen.getByRole("button", { name: "改 甲 的名字和資料" })).toBeTruthy();
    press(/^會打的位置/);
    expect(screen.getByRole("group", { name: "會打大砲" })).toBeTruthy();
  });
});

describe("一場比賽：重點在最上面", () => {
  const game = { id: "g", teamId: "t", name: "冬季盃", date: "2026-12-06", opponent: "藍隊", kind: "正式比賽", bestOf: 3 };
  const set = (setNo, us, them) => ({ gameId: "g", teamId: "t", setNo, us, them, input: "quick", at: setNo, names: { a: "甲" }, rallies: [{ won: true, rot: 0, serving: true, end: "usKill", who: "a" }, { won: false, rot: 0, serving: true, end: "usGift", who: "a" }] });
  const show = (sets) => render(<GamesPage team={{ id: "t", roster: [{ id: "a", name: "甲" }], court: [] }} games={[game]} sets={sets} match={null} openId="g" setOpenId={() => {}} formal={{ at: 3 }} canReopen={() => true} onPractice={() => {}} onNames={() => {}} />);
  it("打完的：比分、輸在哪、下次練什麼在前，其他收起來，刪除在 ⋯ 裡", () => {
    show([set(1, 25, 21), set(2, 25, 15)]);
    expect(screen.getByRole("heading", { name: "對 藍隊" })).toBeTruthy();
    expect(screen.getByLabelText("局數").textContent).toBe("2：0");
    const text = document.body.textContent;
    expect(["分數丟在哪", "下次練什麼", "要討論的球", "每個人", "每一輪", "每一局"].map((x) => text.indexOf(x)).every((n, i, all) => n > 0 && (!i || n > all[i - 1]))).toBe(true);
    expect(screen.queryByRole("button", { name: "刪除比賽" })).toBe(null);
    expect(screen.queryByRole("button", { name: "刪除第 1 局" })).toBe(null);
    press("這場比賽的更多功能");
    expect(screen.getByRole("button", { name: "刪除比賽" })).toBeTruthy();
    press(/^每一局/);
    expect(screen.getByRole("button", { name: "打開第 1 局來改" })).toBeTruthy();
    press(/^每個人/);
    press("甲：我們能改 2 球");
    expect(screen.getByText("這 2 球")).toBeTruthy();
  });
  it("還沒打完的：記下一局在上面，每一局直接打開，記錯馬上能改", () => {
    show([set(1, 25, 21)]);
    expect(document.body.textContent.indexOf("記第 2 局")).toBeLessThan(document.body.textContent.indexOf("分數丟在哪"));
    expect(screen.getByRole("button", { name: "打開第 1 局來改" })).toBeTruthy();
  });
});
