// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { RecordPage } from "../ui/pages/RecordPage.jsx";
import { LESSON, MEANS } from "../ui/recordLesson.js";
import { dateOf } from "../domain/match/game.js";
import { addDays, practiceOf } from "../domain/practice/practice.js";
import { keeperOf, recordText } from "../domain/practice/keeper.js";

const D = addDays(dateOf(), 1);
const ids = (p) => [1, 2, 3, 4, 5, 6].map((n) => `${p}${n}`);
const squad = (p) => ({ ids: ids(p), lineup: { court: ids(p), liberoId: null, mode: "砲中(雙)", who: {} }, note: "" });
const roster = [...["a", "b"].flatMap((p) => ids(p).map((id) => ({ id, name: `甲${id}` }))), { id: "x", name: "小嵐" }, { id: "y", name: "小夏" }];
const me = { id: "mb1", name: "小青", role: "helper", playerId: null };
const plan = { week: [], extra: [D], off: [] };
const picks = { [`mb1@${D}`]: { do: "record", slot: 0, name: "小青", at: 1 }, [`x@${D}`]: { do: "record", slot: 1, at: 2 } };
const pubOf = (...n) => ({ [D]: { teams: n.map(squad), record: ["x", "y"].map((id) => ({ id, note: "" })), first: 1, at: 1 } });
const calls = { onRecord: vi.fn(), onResume: vi.fn(), onNames: vi.fn() };
const Box = ({ teams = ["a"], picked = picks, pubs = pubOf(...teams), sets = [], lives = [], links = { x: "px", mb1: "mb1", y: "py" }, news = [], late = [] }) => {
  const [practice, set] = useState({ ...practiceOf({}), plan, pubs, picks: picked });
  return <RecordPage team={{ id: "t", roster, practice }} games={[]} me={me} helpers={[me]} setsOn={() => sets} livesOn={() => lives} late={late} personOf={(id) => links[id] || null} newTo={(id) => news.includes(id)} nameBy={(id) => ({ px: "小嵐", cap: "隊長" })[id]} onPractice={(fn) => set(fn)} {...calls} />;
};
const press = (name, where = screen) => fireEvent.click(where.getByRole("button", { name }));
const text = () => document.body.textContent;
const live = (by, more = {}) => ({ by, squad: 1, setNo: 1, us: 12, them: 10, ...more });
const saved = (by, more = {}) => ({ id: `s-${by}`, by, mine: by === "mb1", squad: 1, setNo: 1, us: 25, them: 22, unnamed: 0, name: "練習", ...more });
beforeEach(() => Object.values(calls).forEach((f) => f.mockClear()));
afterEach(cleanup);

describe("球經的記錄頁", () => {
  it("練習前：缺人就先找人，找齊了寫誰記什麼", () => {
    render(<Box picked={{}} />);
    expect(text()).toContain("記錄還缺 2 個人");
    press("找人來記");
    press("我自己", within(screen.getByRole("group", { name: "誰來記錄" })));
    press(/^我自己記第 1 隊/);
    press("小夏", within(screen.getByRole("group", { name: "誰來記錄" })));
    press("小夏記接發");
    press("回到上一頁");
    expect(text()).toContain("記錄的人夠了");
    expect(text()).toContain("小青記每一球，小夏記接發。");
    press("開始記");
    expect(calls.onRecord.mock.calls[0]).toMatchObject([D, { id: "mb1", team: 0, what: "all" }]);
  });
  it("練習前：第一次記的人先教，沒有連結的會說", () => {
    render(<Box news={["px"]} />);
    expect(text()).toContain("小嵐，第一次記，先教她");
    press("教小嵐怎麼記");
    expect(screen.getByText("第 1 下：這一分怎麼來的")).toBeTruthy();
    cleanup();
    render(<Box links={{ mb1: "mb1" }} />);
    expect(text()).toContain("小嵐，還沒有自己的連結");
  });
  it("打的時候：看得到比分和誰還沒開始，自己的可以回去記", () => {
    render(<Box lives={[live("mb1")]} />);
    expect(text()).toContain("第 1 局正在打");
    expect(text()).toContain("12：10");
    expect(text()).toContain("去提醒小嵐");
    press("回去記");
    expect(calls.onResume).toHaveBeenCalled();
    cleanup();
    render(<Box lives={[live("mb1", { us: 25, ended: true })]} />);
    expect(text()).toContain("第 1 局打完了，還沒存");
    expect(screen.getByRole("button", { name: "去存" })).toBeTruthy();
    cleanup();
    render(<Box lives={[live("px", { part: "recv" }), live("cap")]} />);
    expect(text()).not.toContain("去提醒");
    expect(text()).toContain("隊長，12：10");
    expect(screen.getByRole("button", { name: "開始記" })).toBeTruthy();
  });
  it("打完：列出沒寫名字的球和沒存的人，只有自己記的能直接補", () => {
    render(<Box sets={[saved("mb1", { unnamed: 3 })]} />);
    expect(text()).toContain("第 1 局打完了25：22");
    expect(text()).toContain("還有 2 件沒弄");
    expect(text()).toContain("小嵐，這一局沒有存到");
    press("補名字");
    expect(calls.onNames).toHaveBeenCalledWith("s-mb1");
    cleanup();
    render(<Box sets={[saved("mb1"), saved("px", { part: "recv" })]} />);
    expect(text()).toContain("都弄好了");
    press("記下一局");
    expect(calls.onRecord).toHaveBeenCalled();
    cleanup();
    render(<Box sets={[saved("px", { unnamed: 2 })]} />);
    expect(text()).toContain("小嵐記的，請她打開「比賽」補");
    expect(screen.queryByRole("button", { name: "補名字" })).toBe(null);
  });
  it("隊伍還沒發，還是可以學怎麼記，也補得到上次的", () => {
    render(<Box pubs={{}} picked={{}} late={[saved("mb1", { unnamed: 1, name: "1/4（一）練習" })]} />);
    expect(text()).toContain("隊伍還在排");
    press("補名字");
    expect(calls.onNames).toHaveBeenCalledWith("s-mb1");
  });
  it("練習 5 球：按對按錯都說為什麼，練完回得去", () => {
    render(<Box />);
    press("怎麼記，練習 5 球");
    press("練習 5 球");
    press("難球");
    expect(text()).toContain("你按「難球」，這一球是「我們打下的」");
    press("下一球");
    press("撿到");
    expect(text()).toContain("對，是「撿到」");
    press("下一球");
    press("難球"); press("下一球"); press("我們能改"); press("下一球"); press("我們能改"); press("練完了");
    press("回到記錄");
    expect(text()).toContain("誰記什麼");
    expect(LESSON.every((q) => MEANS[q.end])).toBe(true);
  });
});

describe("記錄的狀態", () => {
  const two = { teams: [squad("a"), squad("b")], record: [{ id: "x", what: "all", team: 0, slot: 0 }, { id: "y", what: "all", team: 1, slot: 1 }] };
  const personOf = (id) => `p${id}`;
  it("兩隊各記各的局，不會互相說沒存", () => {
    const k = keeperOf({ pub: two, lives: [live("px", { setNo: 2 })], sets: [saved("px"), saved("py", { squad: 2 })], personOf });
    expect(k).toMatchObject({ phase: "on", setNo: 2 });
    expect(k.rows.map((x) => x.state)).toEqual(["on", "saved"]);
  });
  it("貼到群組的文字寫得出哪一隊", () => {
    expect(recordText(two, "2027-01-06", (id) => ({ x: "小嵐", y: "小夏" })[id])).toBe("1/6（三）記錄：小嵐記第 1 隊每一球，小夏記第 2 隊每一球。");
  });
});
