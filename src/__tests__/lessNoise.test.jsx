// @vitest-environment happy-dom
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { SendButton } from "../ui/components/SendButton.jsx";
import { AbilityView } from "../ui/pages/AbilityView.jsx";
import { LineupPanel } from "../ui/pages/LineupPanel.jsx";
import { secondSay } from "../domain/practice/arrange.js";
import { pubText } from "../domain/practice/squads.js";
import { levelsOf, rankItem } from "../domain/match/rating.js";

const press = (name) => fireEvent.click(screen.getByRole("button", { name }));
afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const ids = ["a", "b", "c", "d", "e"];
const roster = ids.map((id) => ({ id, name: `${id}名` }));
const served = (n) => [{ input: "quick", court: [...ids, null], rallies: ids.slice(0, n).flatMap((id, i) => ids.map((_, k) => ({ won: true, rot: 0, serving: true, serverId: id, first: k <= i ? "good" : "plain" }))) }];

describe("少一點雜訊", () => {
  it("沒寫練什麼就發，先問一次", () => {
    const [send, drills] = [vi.fn(), vi.fn()];
    const show = (ask) => render(<SendButton ask={ask} onSend={send} onDrills={drills}>發給大家</SendButton>);
    show(true);
    press("發給大家");
    expect(send).not.toHaveBeenCalled();
    press("先去寫練什麼");
    expect(drills).toHaveBeenCalledTimes(1);
    press("不寫，直接發給大家");
    expect(send).toHaveBeenCalledTimes(1);
    cleanup();
    show(false);
    press("發給大家");
    expect(send).toHaveBeenCalledTimes(2);
  });
  it("有數據的人不到 5 個不標強弱，5 個就標；排人的算法不受影響", () => {
    const view = (n) => { render(<AbilityView roster={roster} sets={served(n)} item="srv" setItem={() => {}} onPerson={() => {}} />); const t = screen.getByRole("list").textContent; cleanup(); return t; };
    expect(rankItem("srv", roster, served(4))).toHaveLength(4);
    expect(view(4)).not.toMatch(/強|弱/);
    expect(view(5)).toMatch(/強.*弱/);
    expect(levelsOf(roster, served(4), 0, 5)("d", "srv")).toBe(0);
    expect(levelsOf(roster, served(4))("d", "srv")).toBe(3);
  });
  it("兩隊的提醒一樣就只寫一次，不一樣就各寫各的", () => {
    const pub = (x, y) => ({ teams: [x, y].map((note) => ({ ids: ["a"], note, lineup: { court: [] } })), record: [] });
    const count = (p) => pubText(p, "2027-01-05", roster).match(/提醒：/g).length;
    expect(count(pub("先喊", "先喊"))).toBe(1);
    expect(count(pub("先喊", "站深"))).toBe(2);
    expect(pubText(pub("", ""), "2027-01-05", roster)).not.toContain("提醒");
  });
  it("第 2 隊換了陣形就說缺什麼，照平常打就不說", () => {
    const people = ["舉球", "大砲", "大砲", "攔中", "攔中", "大砲"].map((p, i) => ({ id: String(i), name: p, able: { [p]: 2 } }));
    expect(secondSay(people, "砲中(雙)", { mode: "輪舉" })).toBe("這幾個人打 4-2 砲中（舉砲中）少 1 個舉球，先排輪舉。");
    expect(secondSay(people, "砲中(雙)", { mode: "單舉" })).toBe(null);
  });
  it("陣容頁也可以拖人交換", () => {
    const names = ["甲", "乙", "丙", "丁", "戊", "己", "庚"];
    const team = { mode: "砲中(雙)", slotRot: 0, liberoId: null, court: names.slice(0, 6), roster: names.map((n) => ({ id: n, name: n, able: { 大砲: 2 } })) };
    let next = null;
    render(<LineupPanel team={team} onTeam={(fn) => { next = fn(team); }} onMode={() => {}} />);
    const at = (name) => screen.getByRole("button", { name });
    document.elementFromPoint = () => at("庚");
    const ev = (type, x) => Object.assign(new Event(type, { bubbles: true, cancelable: true }), { clientX: x, clientY: 300, pointerId: 1, pointerType: "mouse", button: 0 });
    fireEvent(at("甲"), ev("pointerdown", 10));
    fireEvent(window, ev("pointermove", 60));
    fireEvent(window, ev("pointerup", 60));
    expect(next.court[0]).toBe("庚");
    expect(at("庚").getAttribute("aria-description")).toBe("大砲");
  });
});
