// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { RecordPage } from "../ui/pages/RecordPage.jsx";
import { LESSONS } from "../ui/recordLesson.js";
import { dateOf } from "../domain/match/game.js";
import { addDays, practiceOf } from "../domain/practice/practice.js";
import { keeperOf, recordText } from "../domain/practice/keeper.js";

const D = addDays(dateOf(), 1);
const ids = (p) => [1, 2, 3, 4, 5, 6].map((n) => `${p}${n}`);
const squad = (p) => ({ ids: ids(p), lineup: { court: ids(p), liberoId: null, mode: "砲中(雙)", who: {} }, note: "" });
const roster = [...["a", "b", "c"].flatMap((p) => ids(p).map((id) => ({ id, name: `甲${id}` }))), { id: "x", name: "小嵐" }, { id: "y", name: "小夏" }];
const me = { id: "mb1", name: "小青", role: "helper", playerId: null };
const plan = { week: [], extra: [D], off: [] };
const picks = { [`mb1@${D}`]: { do: "record", slot: 0, name: "小青", at: 1 }, [`x@${D}`]: { do: "record", slot: 1, at: 2 } };
const pubOf = (...n) => ({ [D]: { teams: n.map(squad), record: ["x", "y"].map((id) => ({ id, note: "" })), first: 1, at: 1 } });
const calls = { onRecord: vi.fn(), onResume: vi.fn(), onNames: vi.fn() };
const Box = ({ leaves = { mb1: { dates: {}, back: { [D]: { at: 1 } } } }, teams = ["a"], picked = picks, pubs = pubOf(...teams), sets = [], lives = [], links = { x: "px", mb1: "mb1", y: "py" }, news = [], late = [] }) => {
  const [practice, set] = useState({ ...practiceOf({}), plan, pubs, leaves, picks: picked });
  return <RecordPage team={{ id: "t", roster, practice }} games={[]} me={me} helpers={[me]} setsOn={() => sets} livesOn={() => lives} late={late} personOf={(id) => links[id] || null} newTo={(id) => news.includes(id)} nameBy={(id) => ({ px: "小嵐", cap: "隊長" })[id]} onPractice={(fn) => set(fn)} {...calls} />;
};
const press = (name, where = screen) => fireEvent.click(where.getByRole("button", { name }));
const text = () => document.body.textContent;
const live = (by, more = {}) => ({ by, squad: 1, setNo: 1, us: 12, them: 10, ...more });
const saved = (by, more = {}) => ({ id: `s-${by}`, by, mine: by === "mb1", squad: 1, setNo: 1, us: 25, them: 22, unnamed: 0, name: "練習", ...more });
beforeEach(() => Object.values(calls).forEach((f) => f.mockClear()));
afterEach(cleanup);

describe("球經的記錄頁", () => {
  it("一步一步問：會不會來、能不能幫忙、誰來記、怎麼記，再開始", () => {
    render(<Box picked={{}} leaves={{}} />);
    expect(text()).toContain("還沒說");
    expect(text()).not.toContain("能幫忙記錄嗎？");
    press("會來");
    expect(text()).not.toContain("誰來記？");
    press("可以");
    expect(text()).toContain("系統先排好了");
    expect(text()).toContain("還缺 1 個人");
    press(/^記接發.*找人/);
    press("小夏", within(screen.getByRole("group", { name: "這次沒上場的" })));
    expect(text()).not.toContain("還缺");
    press("排好了");
    expect(text()).toContain("你記分，小夏記接發");
    expect(screen.getByRole("button", { name: "記接發，練 5 球" }).textContent).toContain("小夏要記");
    expect(screen.queryByRole("button", { name: "記攔網，練 5 球" })).toBe(null);
    press("開始記");
    expect(calls.onRecord.mock.calls[0]).toEqual([D, 0, "all"]);
  });
  it("換人：點名字就對調，自己被換下來不會再問一次能不能幫忙", () => {
    render(<Box />);
    press("改：你記分，小嵐記接發");
    press(/^記分.*你/);
    press("小嵐", within(screen.getByRole("group", { name: "說可以幫忙的" })));
    expect(text()).toContain("記分誰得分、怎麼得的小嵐");
    expect(text()).toContain("記接發誰接發、接得好不好你");
    press(/^記接發.*你/);
    press("小夏");
    press("排好了");
    expect(text()).toContain("小嵐記分，小夏記接發");
    expect(screen.queryByRole("button", { name: "開始記" })).toBe(null);
  });
  it("多找一個人記攻擊，也可以先不記", () => {
    render(<Box />);
    press("改：你記分，小嵐記接發");
    press("＋ 記攻擊");
    press("小夏");
    press(/^記攻擊.*小夏/);
    press("先不記攻擊");
    press("排好了");
    expect(text()).toContain("你記分，小嵐記接發");
    expect(text()).not.toContain("小夏");
  });
  it("不會來也能先排人，不會排到自己", () => {
    render(<Box picked={{}} leaves={{}} />);
    press("不會來");
    expect(text()).toContain("你不在，先排好誰來記");
    press(/^記分.*找人/);
    expect(screen.queryByRole("button", { name: "你" })).toBe(null);
    press("小嵐");
    press("先這樣");
    expect(text()).toContain("小嵐記分，還缺 1 個人");
    press("改：不會來");
    press("會來");
    expect(text()).toContain("能幫忙記錄嗎？");
    press("想休息");
    expect(text()).toContain("會來，想休息");
  });
  it("三隊時寫清楚幫哪一隊，在隊上的人也能選，開始時再選哪兩隊打", () => {
    render(<Box teams={["a", "b", "c"]} />);
    press(/^改：你幫先選的那一隊記分/);
    press("＋ 另一隊記接發");
    press("甲c1", within(screen.getByRole("group", { name: "沒輪到打的時候可以記" })));
    press("排好了");
    expect(text()).toContain("你幫先選的那一隊記分，小嵐幫另一隊記分，甲c1幫另一隊記接發");
    press("開始記");
    expect(calls.onRecord).not.toHaveBeenCalled();
    expect(text()).toContain("現在是哪兩隊");
  });
  it("第一次記和沒有連結的人會標出來", () => {
    render(<Box news={["px"]} />);
    expect(text()).toContain("小嵐要記，第一次記");
    cleanup();
    render(<Box links={{ mb1: "mb1" }} />);
    press("改：你記分，小嵐記接發");
    expect(text()).toContain("還沒有自己的連結");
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
    press("可以");
    expect(text()).toContain("隊伍還在排");
    expect(text()).toContain("怎麼記？");
    press("補名字");
    expect(calls.onNames).toHaveBeenCalledWith("s-mb1");
  });
  it("練習 5 球：按對按錯都說為什麼，練完接下一種，也回得去", () => {
    render(<Box />);
    press("記分，練 5 球");
    expect(text()).toContain("怎麼記分？");
    press("練習 5 球");
    press("難球");
    expect(text()).toContain("你按「難球」，這一球是「我們打下的」");
    press("下一球");
    press("撿到");
    expect(text()).toContain("對，是「撿到」");
    press("下一球");
    press("難球"); press("下一球"); press("我們能改"); press("下一球"); press("我們能改"); press("練完了");
    press("接著練記發球");
    expect(text()).toContain("怎麼記發球？");
    press("回到上一頁");
    expect(text()).toContain("每種練 5 球");
  });
  it("每一種都有 5 球，每個按鈕都練得到", () => {
    Object.values(LESSONS).forEach(({ means, balls }) => {
      expect(balls).toHaveLength(5);
      expect([...new Set(balls.map(([, end]) => end))].sort()).toEqual(means.map((x) => x.key).sort());
      expect(means.every((x) => x.label)).toBe(true);
    });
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
    expect(recordText(two, "2027-01-06", (id) => ({ x: "小嵐", y: "小夏" })[id])).toBe("1/6（三）記錄：小嵐幫第 1 隊記分，小夏幫第 2 隊記分。");
  });
});
