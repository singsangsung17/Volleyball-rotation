// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import RotationBoard from "../App.jsx";
import { MODE_LABEL, MODE_ORDER } from "../foundation/constants.js";
import { learnTeam } from "../domain/practice/learn.js";
import { newTeam } from "../domain/team/team.js";
import { buildBackup, STORAGE_KEY } from "../data/storage.js";

const roles = ["舉球", "大砲", "攔中", "舉球", "大砲", "攔中"];
const roster = [..."甲乙丙丁戊己庚"].map((name, i) => ({ id: `p${i}`, name, role: roles[i] || "", libero: false }));
const team = { ...newTeam("測試隊"), id: "t1", roster, court: roster.slice(0, 6).map((e) => e.id), mode: "中砲(雙)", tweaks: { "0:recv:1": [0.5, 0.5] } };

const press = (name) => fireEvent.click(screen.getByRole("button", { name }));
const has = (name) => screen.queryAllByRole("button", { name }).length > 0;
const court = () => within(screen.getByRole("group", { name: "場上的位置" })).getAllByRole("button").map((b) => b.getAttribute("aria-label"));
const learn = () => fireEvent.click(within(screen.getByRole("navigation")).getByRole("button", { name: "陣容" }));

describe("學妹自己學陣形", () => {
  beforeEach(async () => {
    window.localStorage.clear();
    window.localStorage.setItem(STORAGE_KEY, buildBackup({ teams: [team], activeId: "t1", match: null, sets: [], games: [] }));
    render(<RotationBoard />);
    await screen.findByRole("button", { name: /測試隊/ });
  });
  afterEach(cleanup);

  it("六種陣形照順序列出來，點進去跟管理層看到的一樣，怎麼改都不動正式陣容", () => {
    learn();
    const formal = court();
    press("隊伍設定"); press(/^看隊員看到的樣子/);
    learn();
    expect(screen.getByRole("heading", { name: "今天想學哪個陣形？" })).toBeTruthy();
    const names = MODE_ORDER.map((k) => MODE_LABEL[k]);
    expect(screen.getAllByRole("button").map((b) => (b.querySelector("b") || {}).textContent).filter((x) => names.includes(x))).toEqual(names);

    press(MODE_LABEL["中砲(雙)"]);
    expect(court()).toEqual(formal);
    ["輪轉一格", "舉球互換", "看六輪全圖", "一球一球走", "其他設定"].forEach((n) => expect(has(n)).toBe(true));
    press("輪轉一格");
    expect(court()).not.toEqual(formal);
    press("其他設定"); press("清除場上"); press("再按一次確認清除"); press("回到上一頁");
    expect(screen.getAllByText("缺人")).toHaveLength(6);

    press("回到上一頁");
    press(MODE_LABEL["中砲(雙)"]);
    expect(court()).toEqual(formal);
    learn();
    press(MODE_LABEL["單舉"]);
    expect(screen.getByLabelText("陣形").value).toBe("單舉");
    press("看六輪全圖"); press("回到上一頁");
    press("一球一球走");
    expect(screen.getByText("一球一球走一遍")).toBeTruthy();

    press("回到管理");
    learn();
    expect(court()).toEqual(formal);
    expect(screen.getByLabelText("陣形").value).toBe("中砲(雙)");
  });

  it("換成別的陣形，不帶正式陣容移動過的站位", () => {
    expect(learnTeam(team, "中砲(雙)")).toBe(team);
    const next = learnTeam(team, "砲中(雙)");
    expect(next.tweaks).toEqual({});
    expect(next.recvMode).toBe("R3");
    expect([...next.court].sort()).toEqual([...team.court].sort());
    expect(team.tweaks).toEqual({ "0:recv:1": [0.5, 0.5] });
  });
});
