// @vitest-environment happy-dom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { readTable, guessColumns, readAnswers, planImport } from "../domain/team/importPlayers.js";
import { newPlayer, ROSTER_LIMIT } from "../domain/team/team.js";
import { ImportPlayers } from "../ui/pages/ImportPlayers.jsx";

afterEach(cleanup);

const HEAD = "時間戳記\t姓名\t手機號碼\t想打的位置（第一志願）\t第二志願\t慣用手\t你的身高是幾公分？\t摸高\t立定跳遠\t坐姿體前彎\t100 公尺幾秒\t球衣背號";
const sheet = (...rows) => [HEAD, ...rows].join("\n");
const plan = (text, roster = [], over = false) => {
  const t = readTable(text);
  const list = readAnswers(t.slice(1), guessColumns(t[0]), roster);
  return { list, ...planImport(list, roster, over) };
};

describe("從表單匯入球員", () => {
  it("認出每一題，換算單位，不拿電話", () => {
    const p = plan(sheet("2026/9/1\t王小安\t0912345678\t大砲（主攻）\t舉球員\t右手\t１６５ cm\t2.7m\t180\t-3\t16.5秒\t7"));
    expect(p.added).toBe(1);
    expect(p.roster[0]).toMatchObject({ name: "王小安", wish1: "大砲", wish2: "舉球", hand: "右手", height: 165, reach: 270, jump: 180, flex: -3, sprint: 16.5, number: 7 });
    expect(JSON.stringify(p.roster)).not.toContain("0912345678");
  });
  it("一題複選的志願拆成第一和第二", () => {
    const p = plan("名字,想打什麼位置\n小琪,\"攔中, 自由球員\"");
    expect(p.roster[0]).toMatchObject({ wish1: "攔中", wish2: "自由" });
  });
  it("名單上有的人只補空白，勾了才蓋過去", () => {
    const old = newPlayer({ name: "小安", height: 170 });
    const text = "姓名,身高,背號\n王小安,165,5";
    const p = plan(text, [old]);
    expect([p.added, p.updated]).toEqual([0, 1]);
    expect(p.roster[0]).toMatchObject({ id: old.id, name: "小安", height: 170, number: 5 });
    expect(plan(text, [old], true).roster[0].height).toBe(165);
    expect(old.number).toBe(null);
  });
  it("填兩次的用最後一次，看不懂的留空白，背號撞到不放", () => {
    const p = plan("姓名,身高,背號\n小雨,160,3\n小晴,很高,3\n小雨,162,3");
    expect(p.list.map((r) => r.to)).toEqual(["skip", "new", "new"]);
    expect(p.list[1].skipped).toEqual(["身高「很高」"]);
    expect(p.roster.map((e) => [e.name, e.height, e.number])).toEqual([["小晴", null, 3], ["小雨", 162, null]]);
  });
  it("超過人數上限會說出來", () => {
    expect(ROSTER_LIMIT).toBe(40);
    const full = Array.from({ length: ROSTER_LIMIT }, (_, i) => newPlayer({ name: `甲${i}` }));
    expect(plan("姓名,身高\n小葵,160", full).errors[0]).toContain(`${ROSTER_LIMIT} 人`);
  });
  it("引號裡的換行和逗號不會切斷", () => {
    expect(readTable('\uFEFF姓名,"備註\n(選填)"\r\n小恩,"a, ""b"""\r\n')).toEqual([["姓名", "備註\n(選填)"], ["小恩", 'a, "b"']]);
  });
  it("貼上、檢查、匯入", () => {
    const onImport = vi.fn();
    render(<ImportPlayers roster={[]} onImport={onImport} onCancel={() => {}} />);
    fireEvent.change(screen.getByLabelText("貼上表單的答案"), { target: { value: sheet("t\t小安\t09\t舉球\t\t左手\t160\t\t\t\t\t1", "t\t小琪\t09\t\t\t\t\t\t\t\t\t") } });
    fireEvent.click(screen.getByText("讀表單"));
    expect(screen.getByText(/不會存的題目：時間戳記、手機號碼/)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("小琪要怎麼匯入"), { target: { value: "skip" } });
    fireEvent.click(screen.getByText("新增 1 人"));
    const next = onImport.mock.calls[0][0].apply([]);
    expect(next).toHaveLength(1);
    expect(next[0]).toMatchObject({ name: "小安", hand: "左手", height: 160 });
  });
});
