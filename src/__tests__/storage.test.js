import { describe, it, expect } from "vitest";
import { upgradeSave, STORAGE_V } from "../data/storage.js";
import { DEFAULT_ANCHORS, normalizeAnchors } from "../domain/team/anchors.js";

const v18Anchors = () => {
  const A = normalizeAnchors(DEFAULT_ANCHORS);
  delete A.def["中砲(雙)"];
  A.def["砲中(雙)"].M.L.FL = [0.111, 0.222];
  return A;
};

describe("載入時補上新模式的防守定點（不改 STORAGE_V）", () => {
  it("v18 存檔缺 中砲(雙) 時，複製該隊自己校準的 砲中(雙).M", () => {
    const A = v18Anchors();
    const d = upgradeSave(JSON.stringify({ v: STORAGE_V, teams: [{ id: "t", anchors: A }] }));
    expect(d.v).toBe(STORAGE_V);
    const def = d.teams[0].anchors.def;
    expect(def["中砲(雙)"]).toEqual({ M: A.def["砲中(雙)"].M });
    expect(def["中砲(雙)"].M.L.FL).toEqual([0.111, 0.222]);
    expect(def["中砲(雙)"].M.L.FL).not.toBe(def["砲中(雙)"].M.L.FL);
  });

  it("既有模式的座標原封不動", () => {
    const A = v18Anchors();
    const d = upgradeSave(JSON.stringify({ v: STORAGE_V, teams: [{ id: "t", anchors: A }] }));
    const def = d.teams[0].anchors.def;
    Object.keys(A.def).forEach((m) => expect(def[m]).toEqual(A.def[m]));
    expect(Object.keys(def).sort()).toEqual([...Object.keys(A.def), "中砲(雙)"].sort());
    expect(d.teams[0].anchors.recv).toEqual(A.recv);
  });

  it("已經有 中砲(雙) 的存檔不會被改動", () => {
    const save = { v: STORAGE_V, teams: [{ id: "t", anchors: normalizeAnchors(DEFAULT_ANCHORS) }] };
    expect(upgradeSave(JSON.stringify(save))).toEqual(save);
  });

  it("沒有 anchors 的隊伍不受影響", () => {
    const save = { v: STORAGE_V, teams: [{ id: "t", anchors: null }] };
    expect(upgradeSave(JSON.stringify(save))).toEqual(save);
  });
});
