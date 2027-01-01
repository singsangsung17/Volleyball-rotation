// @vitest-environment happy-dom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import RotationBoard from "../App.jsx";
import { DEFAULT_ANCHORS } from "../domain/team/anchors.js";
import { STORAGE_KEY, STORAGE_V } from "../data/storage.js";
import { PRESETS } from "../domain/team/team.js";
import { flipServe, recordQuick } from "../domain/match/quick.js";
import { beginFlow, stepFlow } from "../domain/match/flow.js";
import { addSub, liberoSlot, serverOn, startAt } from "../domain/match/court.js";

const NAMES = ["甲", "乙", "丙", "丁", "戊", "己"];
const MIDS = ["攔中", "副攻"];
const save = (mode) => {
  const roster = NAMES.map((name, i) => ({ id: `p${i}`, name, role: PRESETS[mode][i], ...(mode !== "輪舉" && PRESETS[mode][i] === (PRESETS[mode].includes("攔中") ? MIDS[0] : MIDS[1]) ? { libero: true } : {}) })).concat({ id: "l", name: "庚" });
  return { v: STORAGE_V, activeId: "t", match: null, sets: [], games: [{ id: "g", teamId: "t", name: "系際盃", date: "2027-01-16", opponent: "", kind: "正式比賽", bestOf: 3 }],
    teams: [{ id: "t", name: "隊", roster, court: roster.slice(0, 6).map((e) => e.id), mode, slotRot: 0, pri: {}, backMode: "def", tweaks: {}, liberoId: "l", recvMode: "R5", anchors: JSON.parse(JSON.stringify(DEFAULT_ANCHORS)) }] };
};
const wait = (ms) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const press = (name) => fireEvent.click(screen.getByRole("button", { name }));
const begin = async (mode, serve, keep = false) => {
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(save(mode)));
  render(<RotationBoard />);
  await wait(0);
  press("比賽");
  if (!screen.queryByRole("button", { name: "我們先接發" })) fireEvent.click(screen.getByText("記這場比賽"));
  press(serve ? "我們先發球" : "我們先接發");
  if (keep) press("用原本的站法");
  press("跟場上一樣，開始");
  await wait(900);
  const m = JSON.parse(window.localStorage.getItem(STORAGE_KEY)).match;
  cleanup();
  return m;
};
const servers = (m, weServe) => {
  let now = { ...beginFlow(weServe), rot: 0 };
  const out = [];
  for (let i = 0; i < 6; i += 1) {
    if (!now.serving) now = stepFlow(now, true);
    out.push(serverOn(now.rot, 0, m));
    now = stepFlow(now, false);
  }
  return out;
};
beforeEach(() => { vi.useFakeTimers(); window.localStorage.clear(); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("先接發先退一格", () => {
  it.each(Object.keys(PRESETS))("%s：先發球和先接發，六輪的發球順序、舉球和自由球員替的人都一樣", async (mode) => {
    const [a, b] = [await begin(mode, true), await begin(mode, false)];
    const order = NAMES.map((_, i) => `p${i}`);
    expect([servers(a, true), servers(b, false)]).toEqual([order, order]);
    for (let r = 0; r < 6; r += 1) {
      const next = (r + 1) % 6;
      expect(b.setters[next]).toBe(a.setters[r]);
      [true, false].forEach((s) => {
        const out = (m, rot) => { const z = liberoSlot(m, rot, s); return z < 0 ? null : m.court[z]; };
        expect(out(b, next)).toBe(out(a, r));
      });
    }
  });
  it("選用原本的站法，就照原本的開始；陣容本身都不會被改", async () => {
    const m = await begin("砲中(雙)", false, true);
    expect(m.court).toEqual(NAMES.map((_, i) => `p${i}`));
    await begin("砲中(雙)", false);
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY)).teams[0].court).toEqual(m.court);
  });
  it("開始以後才發現先發球按錯，改過來就跟一開始選對一樣", async () => {
    const [a, b] = [await begin("砲中(雙)", true), await begin("砲中(雙)", false)];
    const play = (m) => ["usKill", "themKill", "usKill", "usKill", "themKill", "usKill"].reduce((x, k, i) => recordQuick(x, k, x.serving ? serverOn(x.rot, i, x) : null, i), m);
    const facts = (m) => [m.court, m.libs, m.setters, m.rot, m.serving, m.rallies.map((r) => [r.rot, r.serving, r.serverId])];
    const fix = (m, weServe) => facts(flipServe(startAt(m, a.court, weServe), serverOn));
    expect(fix(play(b), true)).toEqual(facts(play(a)));
    expect(fix(play(a), false)).toEqual(facts(play(b)));
    expect(fix(b, true)).toEqual(facts(a));
    const subbed = addSub(play(b), 0, "l");
    expect(startAt(subbed, a.court, true)).toBe(subbed);
  });
  it("一球一球走：先接發從退一格開始，拿到發球權就是第 1 輪", () => {
    const first = beginFlow(false);
    expect([first.rot, stepFlow(first, true).rot, beginFlow(true).rot]).toEqual([5, 0, 0]);
  });
});
