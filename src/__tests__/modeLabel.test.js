import { describe, it, expect } from "vitest";
import { MODE_KEYS, MODE_ORDER, MODE_LABEL, MODE_DESC } from "../foundation/constants.js";

describe("模式顯示名稱", () => {
  it("MODE_LABEL 涵蓋每一個模式，且名稱不重複", () => {
    MODE_KEYS.forEach((m) => expect(MODE_LABEL[m]).toBeTruthy());
    expect(Object.keys(MODE_LABEL).sort()).toEqual([...MODE_KEYS].sort());
    expect(new Set(Object.values(MODE_LABEL)).size).toBe(MODE_KEYS.length);
    expect(MODE_LABEL).toEqual({ "砲中(雙)": "4-2 砲中（舉砲中）", "中砲(雙)": "4-2 砲中（舉中砲）", "砲背(雙)": "4-2 兩邊", "砲中背(雙)": "6-2 砲中背", 單舉: "5-1 單舉", 輪舉: "輪舉" });
  });

  it("MODE_DESC 涵蓋每一個模式", () => {
    MODE_KEYS.forEach((m) => expect(MODE_DESC[m]).toBeTruthy());
    expect(Object.keys(MODE_DESC).sort()).toEqual([...MODE_KEYS].sort());
  });

  it("MODE_ORDER 是畫面上的陣形順序，剛好涵蓋每一個模式", () => {
    expect(MODE_ORDER.map((m) => MODE_LABEL[m])).toEqual(["輪舉", "4-2 兩邊", "4-2 砲中（舉中砲）", "4-2 砲中（舉砲中）", "6-2 砲中背", "5-1 單舉"]);
    expect([...MODE_ORDER].sort()).toEqual([...MODE_KEYS].sort());
    expect(new Set(MODE_ORDER).size).toBe(MODE_ORDER.length);
  });

  it("MODE_KEYS 的順序不變，第一個仍是 砲中(雙)", () => {
    expect(MODE_KEYS).toEqual(["砲中(雙)", "中砲(雙)", "砲背(雙)", "砲中背(雙)", "單舉", "輪舉"]);
  });
});
