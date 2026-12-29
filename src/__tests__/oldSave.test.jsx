// @vitest-environment happy-dom
import { describe, it, expect, afterEach, vi } from "vitest";
import { render, screen, cleanup, act, waitFor } from "@testing-library/react";
import App from "../App.jsx";
import { STORAGE_KEY, OLD_KEY, STORAGE_V, buildBackup, keepOld, oldBackup, parseBackup } from "../data/storage.js";
import { newTeam, newPlayer } from "../domain/team/team.js";

const wait = (ms) => act(async () => { await new Promise((r) => setTimeout(r, ms)); });
const old = () => {
  const team = { ...newTeam("舊隊"), roster: [newPlayer({ id: "p1", name: "甲" })] };
  const d = JSON.parse(buildBackup({ teams: [team], activeId: null, match: null, sets: [{ at: 1, teamId: team.id, us: 25, them: 20, rallies: [], court: [] }] }));
  delete d.app;
  delete d.exportedAt;
  return JSON.stringify({ ...d, v: 18 });
};
afterEach(() => { cleanup(); vi.restoreAllMocks(); window.localStorage.clear(); });

describe("更新前的紀錄", () => {
  it("換成新版時原封不動留一份，之後不會被蓋掉", async () => {
    const raw = old();
    window.localStorage.setItem(STORAGE_KEY, raw);
    render(<App />);
    await wait(1300);
    await waitFor(() => expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY)).v).toBe(STORAGE_V), { timeout: 3500 });
    expect(window.localStorage.getItem(OLD_KEY)).toBe(raw);
    expect(screen.getByRole("button", { name: "下載更新前的紀錄" })).toBeTruthy();
    keepOld(JSON.stringify({ v: 17, teams: [] }));
    expect(window.localStorage.getItem(OLD_KEY)).toBe(raw);
    const back = parseBackup(oldBackup());
    expect(back.ok).toBe(true);
    expect(back.data.teams[0]).toMatchObject({ name: "舊隊", roster: [{ name: "甲" }] });
    expect(back.data.sets[0]).toMatchObject({ us: 25, them: 20 });
  });

  it("打不開的舊存檔也留著；已經是新版就不留", async () => {
    keepOld(JSON.stringify({ v: STORAGE_V, teams: [] }));
    expect(oldBackup()).toBe(null);
    window.localStorage.setItem(STORAGE_KEY, "{壞掉");
    render(<App />);
    await wait(1300);
    expect(window.localStorage.getItem(OLD_KEY)).toBe("{壞掉");
  });
});
