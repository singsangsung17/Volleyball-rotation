// @vitest-environment happy-dom
import { describe, it, expect, afterEach, beforeEach, vi } from "vitest";
import { render, screen, fireEvent, cleanup, waitFor } from "@testing-library/react";
import App from "../App.jsx";
import { AnalysisPage } from "../ui/pages/AnalysisPage.jsx";
import { putTally, setBalls, tallyTrend } from "../domain/practice/tally.js";
import { putTeams, toItems } from "../data/shareItems.js";
import { publish, pubState } from "../domain/practice/squads.js";
import { EMPTY_PRACTICE } from "../domain/practice/practice.js";
import { canSee, canWrite } from "../../server/src/shareRules.js";

const KEY = "volley-squad-v1";
const D = "2027-01-05";
const roster = ["甲", "乙", "丙", "丁", "戊", "己"].map((name, i) => ({ id: `p${i}`, name, role: "" }));
const team = { id: "t", name: "隊", roster, court: roster.map((e) => e.id), mode: "中砲(雙)", slotRot: 0, pri: {}, backMode: "def", tweaks: {}, liberoId: null, recvMode: "R5", anchors: null, practice: { ...EMPTY_PRACTICE, plan: { week: [2], extra: [], off: [] } } };
const press = (name) => fireEvent.click(screen.getAllByRole("button", { name })[0]);
const type = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const stored = () => JSON.parse(window.localStorage.getItem(KEY)).teams[0].roster[0].tally;
beforeEach(() => { window.localStorage.clear(); vi.useFakeTimers({ toFake: ["Date"] }); vi.setSystemTime(new Date(2027, 0, 1, 12)); });
afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("記顆數", () => {
  it("填了會存檔，超過顆數的不收，分析看得到，清空就拿掉", async () => {
    window.localStorage.setItem(KEY, JSON.stringify({ v: 19, activeId: "t", match: null, teams: [team], games: [], sets: [] }));
    render(<App />);
    await screen.findByRole("navigation");
    press(/^記顆數/);
    type("甲發進幾顆", "7");
    type("乙發進幾顆", "11");
    expect(screen.getByLabelText("乙發進幾顆").value).toBe("");
    press("接發");
    type("甲到位幾顆", "0");
    await waitFor(() => expect(stored()).toEqual({ [D]: { serve: { n: 10, ok: 7 }, receive: { n: 10, ok: 0 } } }), { timeout: 3000 });
    press("看每個人的變化");
    expect(screen.getByRole("button", { name: "甲的發球" }).textContent).toContain("7／10");
    expect(screen.queryByRole("button", { name: "乙的發球" })).toBe(null);
    press("練習");
    press(/^記顆數/);
    type("甲發進幾顆", "");
    press("接發");
    type("甲到位幾顆", "");
    await waitFor(() => expect(stored()).toBe(undefined), { timeout: 3000 });
  });
  it("改每人幾顆，同一天同一項一起改", () => {
    const r = setBalls(putTally(putTally(roster, "p0", D, "serve", { n: 10, ok: 7 }), "p0", D, "receive", { n: 10, ok: 2 }), D, "serve", 20);
    expect(r[0].tally[D]).toEqual({ serve: { n: 20, ok: 7 }, receive: { n: 10, ok: 2 } });
  });
  it("記滿 6 次才拿最近 3 次跟之前比", () => {
    let r = roster;
    [5, 5, 5, 8, 8].forEach((ok, i) => { r = putTally(r, "p0", `2027-01-0${i + 1}`, "serve", { n: 10, ok }); });
    expect(tallyTrend(r[0], "serve").enough).toBe(false);
    r = putTally(r, "p0", "2027-01-06", "serve", { n: 10, ok: 8 });
    expect(tallyTrend(r[0], "serve")).toMatchObject({ enough: true, now: { pct: 80 }, before: { pct: 50 } });
  });
  it("學妹只收得到、只看得到自己的", () => {
    const r = putTally(putTally(roster, "p0", D, "serve", { n: 10, ok: 7 }), "p1", D, "serve", { n: 10, ok: 3 });
    const items = toItems({ teams: [{ ...team, roster: r }], sets: [], games: [], match: null }, "t", { id: "c", role: "captain" });
    expect(items["body:p0"].tally[D].serve.ok).toBe(7);
    const me = { id: "m", role: "member", playerId: "p0" };
    expect(canSee(me, { kind: "body", id: "p0" })).toBe(true);
    expect(canSee(me, { kind: "body", id: "p1" })).toBe(false);
    expect(canWrite(me, { kind: "body", id: "p0", body: {} })).toBe(false);
    const got = putTeams([{ ...team }], [{ key: "body:p0", body: items["body:p0"] }], { teamId: "t", teamName: "隊" });
    expect(got[0].roster[0].tally).toEqual(r[0].tally);
    render(<AnalysisPage roster={r} sets={[]} seeOnly="p0" />);
    expect(document.body.textContent).toContain("甲");
    expect(document.body.textContent).not.toContain("乙");
  });
  it("以前發布的練習沒有練什麼，不會變成改過", () => {
    const p = publish(EMPTY_PRACTICE, roster, D, 1);
    expect(p.pubs[D].drills).toBe(undefined);
    expect(pubState(p, roster, D)).toBe("same");
  });
});
