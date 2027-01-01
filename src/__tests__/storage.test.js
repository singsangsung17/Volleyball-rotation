import { describe, it, expect, vi, afterEach } from "vitest";
import { upgradeSave, STORAGE_V, STORAGE_KEY, buildBackup, parseBackup, backupFileName, writeSave, BACKUP_APP, createSaveGate } from "../data/storage.js";
import { DEFAULT_TEAMS } from "../domain/team/team.js";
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

const NOT_BACKUP = "這不是 Volley Lab 的備份檔";
const TOO_NEW = "備份檔版本比目前程式新，請先更新網頁";
const sample = () => ({
  teams: JSON.parse(JSON.stringify(DEFAULT_TEAMS)).map((t) => ({ ...t, anchors: normalizeAnchors(DEFAULT_ANCHORS) })),
  activeId: "t-giants",
  match: { us: 3, them: 1, rallies: [{ end: "atkPoint", won: true }] },
  sets: [{ name: "第一局", us: 25, them: 20 }],
});

describe("buildBackup／parseBackup：匯出與匯入備份", () => {
  it("匯出的內容帶 app、v、exportedAt 與四份資料", () => {
    const now = new Date("2026-12-24T03:04:05.000Z");
    const b = JSON.parse(buildBackup(sample(), now));
    expect(b.app).toBe(BACKUP_APP);
    expect(b.v).toBe(STORAGE_V);
    expect(b.exportedAt).toBe("2026-12-24T03:04:05.000Z");
    expect(Object.keys(b)).toEqual(["app", "v", "exportedAt", "teams", "activeId", "match", "sets"]);
  });

  it("匯出再匯入，資料不變", () => {
    const src = sample();
    const res = parseBackup(buildBackup(src));
    expect(res.ok).toBe(true);
    expect(res.data.teams).toEqual(src.teams);
    expect(res.data.activeId).toBe(src.activeId);
    expect(res.data.match).toEqual(src.match);
    expect(res.data.sets).toEqual(src.sets);
  });

  it("舊版本的備份會被升級到 STORAGE_V", () => {
    const old = JSON.stringify({ app: BACKUP_APP, v: 16, teams: [{ id: "t", name: "舊隊", mode: "砲中", roster: [], court: [], anchors: null }], activeId: null, match: null, sets: [] });
    const res = parseBackup(old);
    expect(res.ok).toBe(true);
    expect(res.data.v).toBe(STORAGE_V);
    expect(res.data.teams[0].mode).toBe("砲中(雙)");
  });

  it("錯的檔案被拒絕", () => {
    [
      "這不是 JSON",
      "",
      "null",
      "[]",
      JSON.stringify({ v: STORAGE_V, teams: [] }),
      JSON.stringify({ app: "別的程式", v: STORAGE_V, teams: [] }),
      JSON.stringify({ app: BACKUP_APP, teams: [] }),
      JSON.stringify({ app: BACKUP_APP, v: STORAGE_V, teams: "壞掉" }),
    ].forEach((text) => expect(parseBackup(text)).toEqual({ ok: false, reason: NOT_BACKUP }));
  });

  it("版本比程式新的備份被拒絕", () => {
    const text = JSON.stringify({ app: BACKUP_APP, v: STORAGE_V + 1, teams: [] });
    expect(parseBackup(text)).toEqual({ ok: false, reason: TOO_NEW });
  });

  it("備份檔名是 Volley Lab 備份-YYYYMMDD.json（本地日期）", () => {
    expect(backupFileName(new Date(2026, 0, 5, 23, 59))).toBe("Volley Lab 備份-20260105.json");
    expect(backupFileName(new Date(2026, 11, 24))).toBe("Volley Lab 備份-20261224.json");
  });
});

describe("writeSave：自動存檔回報成功或失敗", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("寫入成功回傳 true，內容與原本的存檔格式相同", async () => {
    const mem = {};
    vi.stubGlobal("window", { localStorage: { setItem: (k, v) => { mem[k] = v; } } });
    const src = sample();
    expect(await writeSave(src)).toBe(true);
    expect(JSON.parse(mem[STORAGE_KEY])).toEqual({ v: STORAGE_V, ...src });
  });

  it("寫入丟錯（例如容量滿了）回傳 false，不會丟出例外", async () => {
    vi.stubGlobal("window", { localStorage: { setItem: () => { throw new Error("QuotaExceededError"); } } });
    expect(await writeSave(sample())).toBe(false);
  });
});

describe("createSaveGate：另一個分頁修改後暫停存檔", () => {
  afterEach(() => vi.unstubAllGlobals());

  it("暫停前照常寫入", async () => {
    const write = vi.fn(async () => true);
    const gate = createSaveGate(write);
    expect(gate.isPaused()).toBe(false);
    expect(await gate.save(sample())).toBe(true);
    expect(write).toHaveBeenCalledTimes(1);
  });

  it("暫停後不會寫入，回傳 null", async () => {
    const write = vi.fn(async () => true);
    const gate = createSaveGate(write);
    gate.pause();
    expect(gate.isPaused()).toBe(true);
    expect(await gate.save(sample())).toBe(null);
    expect(await gate.save(sample())).toBe(null);
    expect(write).not.toHaveBeenCalled();
  });

  it("暫停後 localStorage 完全沒有被寫入", async () => {
    const setItem = vi.fn();
    vi.stubGlobal("window", { localStorage: { setItem } });
    const gate = createSaveGate();
    expect(await gate.save(sample())).toBe(true);
    expect(setItem).toHaveBeenCalledTimes(1);
    gate.pause();
    expect(await gate.save(sample())).toBe(null);
    expect(setItem).toHaveBeenCalledTimes(1);
  });
});

describe("createSaveGate：存檔比程式新時鎖住", () => {
  it("鎖住時不會寫入，解鎖後照常寫入", async () => {
    const write = vi.fn(async () => true);
    const gate = createSaveGate(write);
    gate.lock();
    expect(gate.isLocked()).toBe(true);
    expect(await gate.save(sample())).toBe(null);
    expect(write).not.toHaveBeenCalled();
    gate.unlock();
    expect(await gate.save(sample())).toBe(true);
  });

  it("解鎖不會解除另一個分頁造成的暫停", async () => {
    const write = vi.fn(async () => true);
    const gate = createSaveGate(write);
    gate.pause();
    gate.lock();
    gate.unlock();
    expect(await gate.save(sample())).toBe(null);
    expect(write).not.toHaveBeenCalled();
  });
});
