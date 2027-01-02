// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useEffect, useState } from "react";
import { SquadPanel } from "../ui/pages/SquadPanel.jsx";
import { arrange, arrangeWith, fillGaps, gapsOn, mustOn, pickFull, shakyOf } from "../domain/practice/arrange.js";
import { publish, squadsOn } from "../domain/practice/squads.js";
import { practiceOf, setLeave } from "../domain/practice/practice.js";
import { lateMiss } from "../domain/match/skill.js";
import { toItems, putTeams } from "../data/shareItems.js";

const D = "2027-01-05";
const LEFT = "砲中(雙)";
const spots = { 小安: "舉球", 小晴: "舉球", 小琪: "大砲", 小葵: "大砲", 小雨: "攔中", 小恩: "攔中", 小柔: "自由", 小沐: "舉球", 小荷: "大砲", 小栗: "大砲", 小芸: "攔中", 小寧: "自由", 小夏: "大砲" };
const roster = Object.entries(spots).map(([name, pos]) => ({ id: name, name, able: { [pos]: 2 } }));
const lineup = { court: [], mode: LEFT };
const plan = (must, people = roster, mode = LEFT) => arrange(practiceOf({}), people, D, lineup, "game", () => 0, () => 0, null, { must, mode })[0];
const withMust = (must, p = practiceOf({})) => arrangeWith(p, roster, D, lineup, { must, mode: LEFT }, () => 0, () => 0, null);
const roleIn = (t, id) => (t.lineup.who[id] || {}).role;

describe("你先點人，系統補空位", () => {
  it("點的人都在場上，站自己會打的位置，其他位置也補滿", () => {
    const must = ["小栗", "小夏", "小沐", "小芸"];
    const t = plan(must);
    must.forEach((id) => expect(roleIn(t, id)).toBe(spots[id]));
    expect(t.lineup.court.every(Boolean)).toBe(true);
    expect(Object.values(t.lineup.who).map((x) => x.role).sort()).toEqual(["大砲", "大砲", "攔中", "攔中", "舉球", "舉球"].sort());
    expect(t.lineup.liberoId).toBeTruthy();
  });
  it("同一個位置點太多，還是都上場；自由也留得住", () => {
    const must = ["小琪", "小葵", "小荷", "小栗", "小寧"];
    const t = plan(must);
    expect(must.every((id) => t.ids.includes(id))).toBe(true);
    expect(t.lineup.liberoId).toBe("小寧");
  });
  it("兩個位置都會的人，讓出只有別人補不了的位置", () => {
    const people = [...roster.filter((e) => e.id !== "小沐" && e.id !== "小晴"), { id: "小米", name: "小米", able: { 大砲: 2, 舉球: 2 } }];
    expect(roleIn(plan(["小米"], people), "小米")).toBe("舉球");
  });
  it("每一種陣形、輪舉也一樣留得住", () => {
    ["輪舉", "砲背(雙)", LEFT, "中砲(雙)", "單舉"].forEach((mode) => {
      const t = plan(["小夏", "小栗", "小芸"], roster, mode);
      expect(["小夏", "小栗", "小芸"].every((id) => t.lineup.court.includes(id))).toBe(true);
      expect(new Set(t.lineup.court).size).toBe(6);
    });
  });
  it("一個都不點，跟以前排的一樣", () => {
    expect(plan([])).toEqual(arrange(practiceOf({}), roster, D, lineup, "game", () => 0)[0]);
  });
  it("六個點滿，只剩會打自由的還能點", () => {
    const six = ["小琪", "小葵", "小安", "小晴", "小雨", "小恩"];
    const { full, may } = pickFull(roster, six, LEFT);
    expect(full).toBe(true);
    expect(may(roster.find((e) => e.id === "小寧"))).toBe(true);
    expect(may(roster.find((e) => e.id === "小荷"))).toBe(false);
  });
  it("請假只補那一格，其他人都不動", () => {
    const p = setLeave(withMust(["小栗", "小夏"]), "小夏", D, { id: "m" });
    const before = squadsOn(p, roster, D).teams[0].lineup.court;
    expect(gapsOn(p, roster, D)).toHaveLength(1);
    const after = fillGaps(p, roster, D, () => 0, null).days[D].teams[0];
    expect(after.lineup.court.filter((id, z) => id !== before[z])).toHaveLength(1);
    expect(after.lineup.court.every(Boolean)).toBe(true);
    const z = before.indexOf(null);
    expect(spots[after.lineup.court[z]]).toBe("大砲");
  });
  it("點了誰不會發給學妹；其他管理層一起更新看得到", () => {
    const p = publish(withMust(["小栗"]), roster, D);
    expect(JSON.stringify(p.pubs[D])).not.toContain("must");
    const data = { teams: [{ id: "t", roster, practice: p }], sets: [], games: [], match: null };
    const items = toItems(data, "t", { id: "c", role: "captain" });
    expect(items[`day:${D}`].must).toEqual(["小栗"]);
    expect(Object.keys(toItems(data, "t", { id: "m", role: "member", playerId: "小琪" })).some((k) => k.startsWith("day:"))).toBe(false);
    expect(typeof putTeams).toBe("function");
  });
});

describe("接發不穩的提醒", () => {
  const set = (gameId, at, firsts) => ({ gameId, startedAt: at, input: "quick", rallies: firsts.map((first) => ({ serving: false, won: false, first, firstBy: "小葵" })) });
  it("只算最近三場", () => {
    const sets = [set("g1", 1, ["miss", "miss"]), set("g2", 2, ["good"]), set("g3", 3, ["good"]), set("g4", 4, ["miss"])];
    expect(lateMiss("小葵", sets)).toEqual({ part: 1, total: 3, games: 3 });
  });
  it("只提醒你點的、要接發的、球數夠的人", () => {
    const t = plan(["小葵", "小芸"]).lineup;
    const late = (part, total) => () => ({ part, total, games: 3 });
    expect(shakyOf(t, ["小葵", "小芸"], late(9, 20)).id).toBe("小葵");
    expect(shakyOf(t, ["小葵"], late(9, 19))).toBe(null);
    expect(shakyOf(t, ["小葵"], late(2, 20))).toBe(null);
    expect(shakyOf(t, ["小芸"], late(9, 20))).toBe(null);
  });
});

let now;
function Box({ start, late }) {
  const [practice, set] = useState(start || practiceOf({}));
  useEffect(() => { now = practice; }, [practice]);
  return <SquadPanel practice={practice} roster={roster} date={D} lineup={lineup} manage lateOf={late} onPractice={(fn) => set(fn)} onLineup={() => {}} />;
}
const press = (name) => fireEvent.click(screen.getByRole("button", { name }));
const court = () => now.days[D].teams[0].lineup.court;
beforeEach(() => { window.scrollTo = () => {}; });
afterEach(cleanup);

describe("先點人的畫面", () => {
  it("點人、補空位、再改，點過的都記得", () => {
    render(<Box late={(id) => ({ part: id === "小夏" ? 10 : 0, total: 20, games: 3 })} />);
    press("小夏");
    press("小栗");
    press("剩下的讓系統補");
    expect(court()).toEqual(expect.arrayContaining(["小夏", "小栗"]));
    expect(screen.getByText("你點的人，系統不會換掉")).toBeTruthy();
    expect(screen.getByText("小夏最近 3 場接發比較不穩，要不要換你決定。")).toBeTruthy();
    press("改我點的人");
    expect(screen.getByRole("button", { name: "小夏" }).getAttribute("aria-pressed")).toBe("true");
    press("小夏");
    press("小荷");
    press("剩下的讓系統補");
    expect(mustOn(now, D)).toEqual(["小栗", "小荷"]);
    expect(court()).toEqual(expect.arrayContaining(["小栗", "小荷"]));
  });
  it("自己換上場的人也算你點的，換下來的就不算", () => {
    render(<Box />);
    press("小栗");
    press("剩下的讓系統補");
    press("小夏");
    press("小栗");
    expect(mustOn(now, D)).toEqual(["小夏"]);
  });
  it("有人請假，按一下只補那一格", () => {
    render(<Box start={setLeave(withMust(["小栗", "小夏"]), "小夏", D, { id: "m" })} />);
    expect(screen.queryByRole("button", { name: "發給大家" })).toBe(null);
    press("讓系統補這一格");
    expect(court()).toContain("小栗");
    expect(court().every(Boolean)).toBe(true);
    expect(mustOn(now, D)).not.toContain(court().find((id) => !["小栗"].includes(id)));
    expect(screen.getByRole("button", { name: "發給大家" })).toBeTruthy();
  });
  it("先看打開心，再回練比賽，還是先問要誰", () => {
    render(<Box />);
    press("打開心");
    expect(now.days[D].goal).toBe("fun");
    press("練比賽");
    expect(screen.getByText("誰一定要上？")).toBeTruthy();
    press("小夏");
    press("剩下的讓系統補");
    press("打開心");
    press("練比賽");
    expect(court()).toContain("小夏");
  });
});
