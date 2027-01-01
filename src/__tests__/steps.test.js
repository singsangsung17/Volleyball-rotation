import { describe, it, expect } from "vitest";
import { setupStep, matchStep } from "../ui/steps.js";

const six = [1, 2, 3, 4, 5, 6].map((id) => ({ id, name: `球員${id}` }));
const none = Array(6).fill(null);

describe("現在第幾步", () => {
  it("建隊：加球員、選陣形、排六個人，排滿就換成選接下來要做什麼", () => {
    expect(setupStep({ roster: [], court: none, mode: null }).at).toBe(0);
    expect(setupStep({ roster: six.slice(0, 5), court: none, mode: null }).text).toContain("現在有 5 個人");
    expect(setupStep({ roster: six, court: none, mode: null }).at).toBe(1);
    expect(setupStep({ roster: six, court: [1, 2, null, null, null, null], mode: "42" }).text).toContain("還有 4 格");
    expect(setupStep({ roster: six, court: [1, 2, 3, 4, 5, 6], mode: "42" }).at).toBe(3);
  });

  it("比賽：沒選、沒排滿、可以記、記好了", () => {
    expect(matchStep({ game: null, sets: [], ready: true }).at).toBe(0);
    expect(matchStep({ game: {}, sets: [], ready: false }).text).toContain("去排陣容");
    expect(matchStep({ game: {}, sets: [], ready: true }).text).toContain("誰先發球");
    expect(matchStep({ game: {}, sets: [1], ready: true, member: true }).text).not.toContain("檢討");
  });
});
