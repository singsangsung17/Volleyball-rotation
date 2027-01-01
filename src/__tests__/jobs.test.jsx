// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { PracticePage } from "../ui/pages/PracticePage.jsx";
import { PubPanel } from "../ui/pages/PubPanel.jsx";
import { dateOf } from "../domain/match/game.js";
import { PARTS } from "../domain/match/parts.js";
import { WHATS, isWaiting, jobTrouble, partnerOf, setJob } from "../domain/practice/jobs.js";
import { dayOf, patchSquad, publish, pubState, pubText, squadsOn } from "../domain/practice/squads.js";
import { addDays, practiceOf, setLeave } from "../domain/practice/practice.js";
import { putTeams, toItems } from "../data/shareItems.js";

const D = addDays(dateOf(), 2);
const court = ["a", "b", "c", "d", "e", "f"];
const roles = ["舉球", "大砲", "攔中", "舉球", "大砲", "攔中", "", "", ""];
const roster = ["小安", "小琪", "小雨", "小晴", "小葵", "小恩", "小柔", "小荷", "小寧"].map((name, i) => ({ id: "abcdefghi"[i], name, role: roles[i], libero: roles[i] === "攔中" }));
const lineup = { court, liberoId: "g", mode: "砲中(雙)", who: Object.fromEntries(court.map((id, i) => [id, { role: roles[i] }])) };
const base = { ...practiceOf({}), plan: { week: [], extra: [D], off: [] }, days: { [D]: { teams: [{ ids: [...court, "g"], lineup, note: "" }], record: {} } } };
const learn = { do: "learn", team: 0, who: "b", sub: "e" };
const write = { do: "record", team: 0, what: "recv" };
const press = (name, where = screen) => fireEvent.click(where.getByRole("button", { name }));
afterEach(cleanup);

describe("沒分到隊的人：學習或記錄", () => {
  it("沒選之前是還沒安排；選了以後分開放；請假就不算", () => {
    expect(squadsOn(base, roster, D).record.every(isWaiting)).toBe(true);
    const p = setJob(setJob(base, D, "h", learn), D, "i", write);
    const x = squadsOn(p, roster, D);
    expect(x.learn).toEqual([{ id: "h", team: 0, who: "b", sub: "e" }]);
    expect(x.record).toEqual([{ id: "i", note: "", team: 0, what: "recv" }]);
    expect(squadsOn(setLeave(p, "h", D, { id: "m" }), roster, D).learn).toEqual([]);
    expect(squadsOn(patchSquad(p, D, 0, { ids: [...dayOf(p, D).teams[0].ids, "h"] }), roster, D).learn).toEqual([]);
  });
  it("以前發布過的不會變成「改過」；安排以後要再發布；貼出去的文字", () => {
    const old = { ...base, pubs: { [D]: { teams: base.days[D].teams, record: [{ id: "h", note: "" }, { id: "i", note: "" }], first: 1, at: 1 } } };
    expect(pubState(old, roster, D)).toBe("same");
    const p = setJob(setJob(old, D, "h", learn), D, "i", write);
    expect(pubState(p, roster, D)).toBe("changed");
    expect(pubText(publish(p, roster, D, 2).pubs[D], D, roster)).toContain("學習：小荷（看第 1 隊的小琪）\n\n記錄：小寧（第 1 隊，只記接發）");
  });
  it("多人共用時送出去再收回來一樣", () => {
    const p = setJob(base, D, "h", learn);
    const team = { id: "t", name: "隊", roster, court, practice: p };
    const all = toItems({ teams: [team], sets: [], games: [], match: null }, "t", { id: "c", role: "captain" });
    expect(putTeams([], Object.entries(all).map(([key, body]) => ({ key, body })), { teamId: "t", teamName: "隊" })[0].practice.days[D]).toEqual(p.days[D]);
  });
  it("對角同位置的人先填好；自由球員沒有對角；跟的人換隊了會說", () => {
    const [t] = squadsOn(base, roster, D).teams;
    expect(["b", "a", "c", "g"].map((id) => partnerOf(t, roster, id))).toEqual(["e", "d", "f", "g"]);
    expect(jobTrouble(learn, [t], () => "小琪")).toBe("");
    expect(jobTrouble(learn, [{ ...t, ids: ["a"] }], () => "小琪")).toContain("小琪不在第 1 隊了");
    expect(WHATS.slice(2).map(([k, l]) => [k, l])).toEqual(Object.entries(PARTS).map(([k, x]) => [k, `只記${x.label}`]));
  });
  it("從分隊頁安排兩個人", () => {
    window.scrollTo = () => {};
    const Box = () => {
      const [practice, set] = useState(base);
      return <PracticePage team={{ id: "t", roster, practice }} games={[]} me={null} lineup={lineup} onPractice={(fn) => set(fn)} />;
    };
    render(<Box />);
    press(/^分隊和站位/);
    const bar = () => within(screen.getByRole("group", { name: "下一步" }));
    press("小荷");
    press("學習", bar());
    press(/學觀念跑位/);
    press(/小琪/);
    expect(screen.getByText("小葵", { selector: "b" }).closest("span").textContent).toBe("換誰下來：小葵");
    press("好了");
    press("小荷 學習");
    expect(screen.getByText("小荷：學大砲，看第 1 隊的小琪，等一下換小葵")).toBeTruthy();
    press("小寧");
    press("記錄", bar());
    press("只記接發");
    press("好了");
    press("小寧 記錄");
    expect(screen.getByText("小寧：記第 1 隊，只記接發")).toBeTruthy();
    press("先不安排");
    press("小寧");
    press("幫忙練陣型", bar());
    expect(screen.getByRole("button", { name: "小寧 幫忙練陣型" })).toBeTruthy();
    press("小寧 幫忙練陣型");
    press("小琪");
    expect(screen.getByRole("button", { name: "小荷 要重選" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "小寧" })).toBeTruthy();
  });
  it("練球和幫忙練陣型：不算還沒安排，學妹看得到", () => {
    const p = setJob(setJob(base, D, "h", { do: "ball", note: "對牆" }), D, "i", { do: "form", team: 0 });
    const x = squadsOn(p, roster, D);
    expect([x.record, x.learn, x.help.length]).toEqual([[], [], 2]);
    const pub = publish(p, roster, D, 1).pubs[D];
    expect(pubText(pub, D, roster)).toContain("在旁邊練球：小荷（對牆）\n\n幫忙練陣型：小寧（第 1 隊）");
    const { rerender } = render(<PubPanel pub={pub} roster={roster} playerId="h" onOpen={() => {}} />);
    expect(screen.getByText("你這次在旁邊練球")).toBeTruthy();
    rerender(<PubPanel pub={pub} roster={roster} playerId="i" onOpen={() => {}} />);
    expect(screen.getByText("你這次幫忙練陣型")).toBeTruthy();
  });
  it("學妹看到自己學什麼、記什麼，記錄可以直接開始", () => {
    const onRecord = vi.fn();
    const pub = publish(setJob(setJob(base, D, "h", learn), D, "i", write), roster, D, 1).pubs[D];
    const { rerender } = render(<PubPanel pub={pub} roster={roster} playerId="h" onOpen={() => {}} onRecord={onRecord} />);
    expect(screen.getByText("你這次學大砲")).toBeTruthy();
    expect(screen.getByText("等一下你會換小葵上去")).toBeTruthy();
    rerender(<PubPanel pub={pub} roster={roster} playerId="i" onOpen={() => {}} onRecord={onRecord} />);
    expect(screen.getByText("你這次幫忙記錄")).toBeTruthy();
    press("開始記");
    expect(onRecord).toHaveBeenCalledWith(0, "recv");
  });
});
