import { describe, it, expect } from "vitest";
import { MODE_KEYS, MODE_LABEL, MODE_DESC } from "../foundation/constants.js";

describe("模式顯示名稱", () => {
  it("MODE_LABEL 涵蓋每一個模式，且名稱不重複", () => {
    MODE_KEYS.forEach((m) => expect(MODE_LABEL[m]).toBeTruthy());
    expect(Object.keys(MODE_LABEL).sort()).toEqual([...MODE_KEYS].sort());
    expect(new Set(Object.values(MODE_LABEL)).size).toBe(MODE_KEYS.length);
    expect(MODE_LABEL).toEqual({ "砲中(雙)": "4-2 攔中1", "中砲(雙)": "4-2 攔中2", "砲背(雙)": "4-2 副攻", "砲中背(雙)": "6-2", 單舉: "5-1" });
  });

  it("MODE_DESC 涵蓋每一個模式", () => {
    MODE_KEYS.forEach((m) => expect(MODE_DESC[m]).toBeTruthy());
    expect(Object.keys(MODE_DESC).sort()).toEqual([...MODE_KEYS].sort());
  });
});
