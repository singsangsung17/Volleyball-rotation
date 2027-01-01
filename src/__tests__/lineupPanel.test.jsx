// @vitest-environment happy-dom
import { useEffect, useState } from "react";
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup, within } from "@testing-library/react";
import { LineupPanel } from "../ui/pages/LineupPanel.jsx";
import { firstLineup } from "../domain/practice/arrange.js";
import { newPlayer, newTeam } from "../domain/team/team.js";

const MODE = "砲中(雙)";
const roles = ["舉球", "舉球", "大砲", "大砲", "攔中", "攔中", "自由", "大砲"];
const names = ["甲", "乙", "丙", "丁", "戊", "己", "庚", "辛"];
const team = (knows) => ({ ...newTeam("隊"), roster: names.map((name, i) => newPlayer({ id: name, name, ...(knows ? { wish1: roles[i] } : {}) })) });
let now;
const see = (t) => { now = t; };
function Box({ start, ...rest }) {
  const [t, setT] = useState(start);
  useEffect(() => see(t), [t]);
  return <LineupPanel team={t} onTeam={setT} onMode={() => {}} onSheet={() => {}} onMore={() => {}} onPlayers={() => {}} {...rest} />;
}
const press = (name) => fireEvent.click(screen.getByRole("button", { name }));
const seated = () => [...now.court].filter(Boolean).sort();
afterEach(cleanup);

describe("比賽的陣容", () => {
  it("知道誰打哪裡就先排好，攔中後排由自由球員替", () => {
    const t = firstLineup(team(true), MODE, () => 0);
    expect(t.court.filter(Boolean)).toHaveLength(6);
    expect(t.liberoId).toBe("庚");
    expect(t.roster.filter((e) => e.libero).map((e) => e.id).sort()).toEqual(["己", "戊"].sort());
  });
  it("還不知道的人不亂排；點缺人再點名字，或反過來，都排得進去", () => {
    const t = firstLineup(team(false), MODE, () => 0);
    expect(t.court.every((x) => !x)).toBe(true);
    render(<Box start={t} />);
    fireEvent.click(screen.getAllByRole("button", { name: "舉球空位" })[0]);
    press("甲");
    press("丙");
    fireEvent.click(screen.getAllByRole("button", { name: "大砲空位" })[0]);
    expect(seated()).toEqual(["丙", "甲"].sort());
    expect(now.roster.find((e) => e.id === "甲").role).toBe("舉球");
  });
  it("點兩個名字對調，替攔中的設定留在那個位置；後排設定不動", () => {
    const t = firstLineup(team(true), MODE, () => 0);
    render(<Box start={{ ...t, roster: t.roster.map((e) => (e.id === "甲" ? { ...e, back: "L" } : e)) }} />);
    const bench = within(screen.getByRole("group", { name: "還沒上場" })).getAllByRole("button").map((b) => b.textContent);
    expect(bench).toEqual(["辛大砲"]);
    press("戊"); press("辛");
    expect(now.court).toContain("辛");
    expect(now.court).not.toContain("戊");
    expect(now.roster.filter((e) => e.libero).map((e) => e.id).sort()).toEqual(["己", "辛"].sort());
    expect(now.roster.find((e) => e.id === "甲").back).toBe("L");
  });
});
