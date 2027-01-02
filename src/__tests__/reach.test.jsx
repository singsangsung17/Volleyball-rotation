// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { isSure, paceOf, reachArea } from "../domain/match/reach.js";
import { PlayersPage } from "../ui/pages/PlayersPage.jsx";
import { ReachBar } from "../ui/components/ReachBar.jsx";
import { newPlayer } from "../domain/team/team.js";

afterEach(cleanup);

describe("快球和慢球的防守範圍", () => {
  it("接發用慢球，防守用快球；沒填過用中間那一格，還不穩就沒有圈", () => {
    expect(["recv", "d1", "d2", "d3"].map(paceOf)).toEqual(["slow", "fast", "fast", "fast"]);
    expect([reachArea({}, "fast"), reachArea({ steps: null }, "slow")]).toEqual([{ r: 8, sure: false }, { r: 22, sure: false }]);
    expect([0, 1, 2, 3].map((fastSteps) => reachArea({ fastSteps }, "fast"))).toEqual([null, { r: 8, sure: true }, { r: 11, sure: true }, { r: 16, sure: true }]);
    expect([1, 2, 3, 4].map((steps) => reachArea({ steps }, "slow").r)).toEqual([11, 22, 27, 33]);
    expect([isSure({ fastSteps: 0 }, "fast"), reachArea({}, "slow", false)]).toEqual([true, null]);
  });
  it("沒填過是不確定；選中間那一格就確定，按不確定會清掉", () => {
    const got = [];
    const bar = (e) => { cleanup(); render(<ReachBar e={{ id: "a", name: "甲", ...e }} pace="fast" label="甲" onPatch={(id, f) => got.push(f)} />); };
    const unsure = () => screen.getByRole("button", { name: "甲的快球不確定" });
    bar({});
    expect(unsure().getAttribute("aria-pressed")).toBe("true");
    const track = screen.getByLabelText("甲的快球").parentElement;
    track.getBoundingClientRect = () => ({ left: 0, width: 324 });
    fireEvent.pointerDown(track, { clientX: 112 });
    fireEvent.pointerUp(track, { clientX: 112 });
    bar({ fastSteps: 1 });
    expect(unsure().getAttribute("aria-pressed")).toBe("false");
    fireEvent.click(unsure());
    expect(got).toEqual([{ fastSteps: 1 }, { fastSteps: null }]);
  });
  it("學妹看自己的頁，看不到快球和還不穩", () => {
    const me = newPlayer({ id: "a", name: "甲", steps: 2, fastSteps: 0 });
    render(<PlayersPage roster={[me]} sets={[]} games={[]} keepWhy={() => null} locked seeOnly="a" onAdd={() => {}} onAddNames={() => {}} onImport={() => {}} onPatch={() => {}} onRemove={() => {}} />);
    expect(screen.getByRole("group", { name: "防守範圍" }).textContent).toContain("兩步");
    expect(document.body.textContent).not.toMatch(/快球|還不穩|全隊一起設定/);
    expect(document.querySelector(".reach-bar")).toBe(null);
  });
});
