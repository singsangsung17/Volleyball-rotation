import { describe, expect, it } from "vitest";
import { chooseRecord, flipLeave, mentorOf, openSlots, picksOn, recordersOf, setPick, sideOf, slotText, withPicks, dropPick } from "../domain/practice/picks.js";
import { practiceOf } from "../domain/practice/practice.js";

const D = "2027-01-05";
const team = (...ids) => ({ ids, lineup: { court: ids, who: { a: { role: "大砲" }, d: { role: "大砲" } } }, note: "" });
const pubOf = (teams, off) => ({ teams, record: off.map((id) => ({ id, note: "" })), first: 1, at: 1 });
const two = pubOf([team("a", "b"), team("d", "e")], ["x", "y", "z"]);
const three = pubOf([team("a"), team("b"), team("d")], ["x"]);
const one = pubOf([team("a", "b")], ["x", "y", "z"]);
const rec = (slot, at, more = {}) => ({ do: "record", slot, at, ...more });
const who = (pub) => recordersOf(pub).map((r) => `${r.id} ${slotText(r, pub.teams.length)}`);

describe("場邊的人自己選", () => {
  it("兩隊對打：先補兩隊的每一球，再分接發", () => {
    let p = withPicks(two, {});
    expect(openSlots(p)).toMatchObject({ lack: 2, have: 0 });
    const picks = {};
    ["x", "y", "z"].forEach((id, i) => { picks[id] = { ...chooseRecord(p), at: i }; p = withPicks(two, picks); });
    expect(who(p)).toEqual(["x 第 1 隊，每一球都記", "y 第 2 隊，每一球都記", "z 第 1 隊，只記接發"]);
    expect(openSlots(p).lack).toBe(0);
  });
  it("只有一隊：第二個人記接發", () => {
    const p = withPicks(one, { x: rec(0, 1), y: rec(1, 2) });
    expect(who(p)).toEqual(["x 第 1 隊，每一球都記", "y 只記接發"]);
    expect(openSlots(p).lack).toBe(0);
    expect(openSlots(withPicks(one, { y: rec(1, 2) }))).toMatchObject({ lack: 1, missing: [{ what: "all" }] });
  });
  it("兩個人同時按到同一份，先按的留著，後按的換下一份", () => {
    expect(who(withPicks(two, { y: rec(0, 2), x: rec(0, 1) }))).toEqual(["x 第 1 隊，每一球都記", "y 第 2 隊，每一球都記"]);
  });
  it("有人不記了，其他人記的不會跟著換", () => {
    const p = withPicks(two, { x: { do: "ball", at: 9 }, y: rec(1, 2), z: rec(2, 3) });
    expect(who(p)).toEqual(["y 第 2 隊，每一球都記", "z 第 1 隊，只記接發"]);
    expect(openSlots(p)).toMatchObject({ lack: 1, missing: [{ side: 0, what: "all" }] });
  });
  it("管理層先排好的算人數，自己選的會蓋過去", () => {
    const pub = { ...two, record: [{ id: "x", note: "", team: 1, what: "all" }, { id: "y", note: "" }] };
    expect(openSlots(withPicks(pub, {}))).toMatchObject({ lack: 1, missing: [{ side: 0 }] });
    expect(who(withPicks(pub, { y: rec(0, 1) }))).toEqual(["x 第 2 隊，每一球都記", "y 第 1 隊，每一球都記"]);
    expect(recordersOf(withPicks(pub, { x: { do: "ball", at: 1 } }))).toEqual([]);
    expect(recordersOf(withPicks(pub, { x: { do: "job", at: 1 } })).length).toBe(1);
  });
  it("三隊：在隊上的人也能選記錄；兩隊時已經上場的不算", () => {
    expect(who(withPicks(three, { a: rec(0, 1), x: rec(1, 2) }))).toEqual(["a 先選的那一隊，每一球都記", "x 另一隊，每一球都記"]);
    expect(recordersOf(withPicks(two, { a: rec(0, 1) }))).toEqual([]);
  });
  it("球經有選記錄才算", () => {
    expect(who(withPicks(two, { mb1: rec(0, 1, { name: "小青" }) }))).toEqual(["mb1 第 1 隊，每一球都記"]);
    expect(recordersOf(withPicks(two, { mb1: { do: "rest", name: "小青", at: 1 } }))).toEqual([]);
  });
  it("選了記錄又請假，位置空出來；其他選擇不動", () => {
    const p = setPick({ ...practiceOf({}), pubs: { [D]: two } }, D, "x", rec(0), 1);
    const gone = flipLeave(p, "x", D, { id: "m", name: "x", at: 2 });
    expect(picksOn(gone, D).x.do).toBe("");
    expect(sideOf(withPicks(two, picksOn(gone, D)), (id) => id === "x").waiting.map((x) => x.id)).toEqual(["y", "z"]);
    const ball = setPick(p, D, "x", { do: "ball" }, 1);
    expect(flipLeave(ball, "x", D, { id: "m", at: 2 }).picks).toEqual(ball.picks);
    expect(picksOn(dropPick(p, D, "x"), D).x.do).toBe("job");
    expect(dropPick(p, D, "y")).toBe(p);
  });
  it("跟同位置最穩的人學", () => {
    const roster = [{ id: "a", name: "小琪" }, { id: "d", name: "小葵" }, { id: "x", name: "小荷", wish1: "大砲" }, { id: "y", name: "小寧" }];
    expect(mentorOf(two, roster[2], roster, (id) => (id === "d" ? 2 : 1))).toMatchObject({ id: "d", team: 1, spot: "大砲" });
    expect(mentorOf(two, roster[3], roster)).toBe(null);
  });
});
