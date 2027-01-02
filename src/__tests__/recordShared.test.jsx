// @vitest-environment happy-dom
import { afterEach, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import App from "../App.jsx";
import { dateOf } from "../domain/match/game.js";
import { EMPTY_PRACTICE } from "../domain/practice/practice.js";

const D = dateOf();
const now = Date.now();
const gameId = `gm-practice-t-${D}`;
const view = vi.hoisted(() => ({ at: null }));
vi.mock("../data/share.js", async (real) => ({
  ...(await real()),
  share: new Proxy({}, { get: (_, k) => (k === "get" ? () => view.at : k === "mayEdit" ? () => false : k === "connect" || k === "subscribe" ? () => () => {} : () => Promise.resolve({ ok: false })) }),
}));
const person = (id, name, role, playerId = null) => ({ id, name, role, playerId, joined: 1 });
const roster = ["甲", "乙", "丙", "丁", "戊", "己", "小嵐", "小夏"].map((name, i) => ({ id: `p${i}`, name, role: "" }));
const ids = roster.slice(0, 6).map((e) => e.id);
const team = {
  id: "t", name: "隊", roster, court: ids, mode: "中砲(雙)", slotRot: 0, pri: {}, backMode: "def", tweaks: {}, liberoId: null, recvMode: "R5", anchors: null,
  practice: {
    ...EMPTY_PRACTICE, plan: { week: [], extra: [D], off: [] },
    pubs: { [D]: { teams: [{ ids, lineup: { court: ids, liberoId: null, mode: "中砲(雙)", who: {} }, note: "" }], record: ["p6", "p7"].map((id) => ({ id, note: "" })), first: 1, at: 1 } },
    picks: { [`p6@${D}`]: { do: "record", slot: 0, at: 1 }, [`p7@${D}`]: { do: "record", slot: 1, at: 1 } },
  },
};
const open = async ({ live = {}, meta = {}, sets = [] }) => {
  view.at = {
    on: true, status: "ok", team: { id: "t", name: "隊" }, me: person("h", "小青", "helper"), own: false, skew: 0, hand: null, meta, live,
    people: [person("cap", "小宋", "captain"), person("h", "小青", "helper"), person("a", "小嵐", "member", "p6"), person("b", "小夏", "member", "p7")],
  };
  window.localStorage.setItem("volley-squad-v1", JSON.stringify({ v: 19, activeId: "t", match: null, teams: [team], games: [], sets }));
  render(<App />);
  await screen.findByRole("navigation");
  expect(screen.queryByRole("button", { name: "練習" })).toBe(null);
};
const text = () => document.body.textContent;
afterEach(() => { cleanup(); window.localStorage.clear(); });

it("球經用自己的連結：打的時候看得到隊友的比分和誰還沒開始", async () => {
  await open({ live: { a: { at: now, gameId, setNo: 1, name: "練習", us: 8, them: 6, set: "x" } } });
  expect(text()).toContain("第 1 局正在打");
  expect(text()).toContain("小嵐，8：6");
  expect(text()).toContain("去提醒小夏");
});
it("球經用自己的連結：沒記過的人標第一次記，打完看得到誰沒存", async () => {
  await open({});
  expect(text()).toContain("這天會來嗎？");
  fireEvent.click(screen.getByRole("button", { name: "不會來" }));
  cleanup();
  const set = { teamId: "t", gameId, setNo: 1, name: "練習", squad: 1, practice: D, input: "quick", court: ids, mode: "中砲(雙)", us: 25, them: 20, split: true, rallies: [], startedAt: 5, endedAt: 6, at: 6, names: {} };
  await open({ sets: [set], meta: { [`set:${gameId}|5`]: { by: "a" } } });
  expect(text()).toContain("第 1 局打完了25：20");
  expect(text()).toContain("小夏，這一局沒有存到");
  expect(text()).toContain("小嵐存好了");
});
