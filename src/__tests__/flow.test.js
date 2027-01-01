import { describe, it, expect } from "vitest";
import { beginFlow, stepFlow, zoneAt } from "../domain/match/flow.js";

describe("先發球、先接發怎麼走", () => {
  it("發球得分同一個人繼續發；接發得分才轉一格；對方得分不轉", () => {
    [true, false].forEach((first) => {
      let m = beginFlow(first);
      let rot = first ? 0 : 5;
      let serving = first;
      for (let i = 0; i < 200; i += 1) {
        const won = (i * 7919) % 13 < 7;
        m = stepFlow(m, won);
        if (won && !serving) rot = (rot + 1) % 6;
        serving = won;
        expect([m.rot, m.serving, m.winner]).toEqual([rot, serving, null]);
      }
    });
  });
  it("1 號位的人發球；轉一格以後 2 號位的人到 1 號位", () => {
    expect([0, 1, 5].map((s) => zoneAt(s, 0))).toEqual([1, 2, 6]);
    expect([0, 1, 5].map((s) => zoneAt(s, 1))).toEqual([6, 1, 5]);
  });
});
