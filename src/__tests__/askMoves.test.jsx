// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import RotationBoard from "../App.jsx";
import { STORAGE_KEY, upgradeSave, buildBackup } from "../data/storage.js";
import { DEFAULT_TEAMS, switchMode } from "../domain/team/team.js";

const press = (name) => fireEvent.click(screen.getByRole("button", { name }));
const flush = (ms = 0) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const team = () => JSON.parse(window.localStorage.getItem(STORAGE_KEY)).teams[0];
const TWEAKS = { "0:recv:1": [0.5, 0.5], "1:recv:2": [0.5, 0.5], "0:d3:1": [0.5, 0.5] };

beforeEach(async () => {
  vi.useFakeTimers();
  window.localStorage.clear();
  const [demo] = DEFAULT_TEAMS;
  const t = { ...switchMode({ ...demo, court: demo.roster.slice(0, 6).map((e) => e.id), slotRot: 0 }, "砲中(雙)"), name: "新隊", tweaks: TWEAKS, recvMode: "R5" };
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(upgradeSave(buildBackup({ teams: [t], activeId: t.id, match: null, sets: [], games: [] }))));
  render(<RotationBoard />);
  await flush();
  press("陣容");
  press("看六輪全圖");
});
afterEach(() => { cleanup(); vi.useRealTimers(); });
const change = (v) => fireEvent.change(screen.getByLabelText("幾個人接發球"), { target: { value: v } });

describe("換接發人數，之前移過的位置", () => {
  it("清掉只清接發的，防守的留著", async () => {
    change("R3");
    expect(screen.getByRole("dialog").textContent).toContain("有 2 張移動過");
    press("清掉，換接發人數");
    await flush(900);
    expect(team()).toMatchObject({ recvMode: "R3", tweaks: { "0:d3:1": [0.5, 0.5] } });
    expect(Object.keys(team().tweaks)).toHaveLength(1);
    change("R4");
    expect(screen.queryByRole("dialog")).toBe(null);
  });
  it("留著就全部留著；先不換就什麼都不變", async () => {
    change("R3");
    press("先不換");
    await flush(900);
    expect(screen.getByLabelText("幾個人接發球").value).toBe("R5");
    change("R3");
    press("留著，換接發人數");
    await flush(900);
    expect(team()).toMatchObject({ recvMode: "R3", tweaks: TWEAKS });
  });
});
