// @vitest-environment happy-dom
import { afterEach, describe, expect, it } from "vitest";
import { cleanup, render, screen } from "@testing-library/react";
import { paceOf, reachRadius } from "../domain/match/reach.js";
import { PlayersPage } from "../ui/pages/PlayersPage.jsx";
import { newPlayer } from "../domain/team/team.js";

afterEach(cleanup);

describe("快球和慢球的防守範圍", () => {
  it("接發用慢球，防守用快球；沒填過用中間那一格，還不穩就沒有圈", () => {
    expect(["recv", "d1", "d2", "d3"].map(paceOf)).toEqual(["slow", "fast", "fast", "fast"]);
    expect([reachRadius({}, "fast"), reachRadius({}, "slow")]).toEqual([8, 22]);
    expect([0, 1, 2, 3].map((fastSteps) => reachRadius({ fastSteps }, "fast"))).toEqual([0, 8, 11, 16]);
    expect([1, 2, 3].map((steps) => reachRadius({ steps }, "slow"))).toEqual([11, 22, 27]);
    expect(reachRadius({}, "slow", false)).toBe(0);
  });
  it("學妹看自己的頁，看不到快球和還不穩", () => {
    const me = newPlayer({ id: "a", name: "甲", steps: 2, fastSteps: 0 });
    render(<PlayersPage roster={[me]} sets={[]} games={[]} keepWhy={() => null} locked seeOnly="a" onAdd={() => {}} onAddNames={() => {}} onImport={() => {}} onPatch={() => {}} onRemove={() => {}} />);
    expect(screen.getByRole("group", { name: "防守範圍" }).textContent).toContain("兩步");
    expect(document.body.textContent).not.toMatch(/快球|還不穩|全隊一起設定/);
    expect(document.querySelector(".reach-bar")).toBe(null);
  });
});
