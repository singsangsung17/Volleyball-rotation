import { describe, it, expect } from "vitest";
import { setupStep } from "../ui/steps.js";

const six = [1, 2, 3, 4, 5, 6].map((id) => ({ id, name: `球員${id}` }));
const none = Array(6).fill(null);

describe("正式陣容排到哪", () => {
  it("人不夠、沒選陣形、還有空格、排滿", () => {
    expect(setupStep({ roster: six.slice(0, 5), court: none, mode: null }).at).toBe(0);
    expect(setupStep({ roster: six, court: none, mode: null }).at).toBe(1);
    expect(setupStep({ roster: six, court: [1, 2, null, null, null, null], mode: "42" })).toEqual({ at: 2, empty: 4 });
    expect(setupStep({ roster: six, court: [1, 2, 3, 4, 5, 6], mode: "42" }).at).toBe(3);
  });
});
