import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createRemote } from "../data/remote.js";
import { createStore, store, STORAGE_KEY } from "../data/storage.js";

const reply = (status, text = "") => ({ status, ok: status >= 200 && status < 300, text: async () => text });
const SAVE = JSON.stringify({ v: 18, teams: [] });

let local;
beforeEach(() => {
  local = {};
  vi.stubGlobal("window", {
    localStorage: {
      getItem: (k) => (k in local ? local[k] : null),
      setItem: (k, v) => { local[k] = v; },
      removeItem: (k) => { delete local[k]; },
    },
  });
  vi.spyOn(console, "warn").mockImplementation(() => {});
});
afterEach(() => { vi.unstubAllGlobals(); vi.restoreAllMocks(); });

describe("同步到資料庫", () => {
  it("沒有開啟同步時，完全不連線", async () => {
    const f = vi.fn();
    vi.stubGlobal("fetch", f);
    expect(await store.get(STORAGE_KEY)).toBe(null);
    await store.set(STORAGE_KEY, SAVE);
    expect(local[STORAGE_KEY]).toBe(SAVE);
    expect(f).not.toHaveBeenCalled();
  });

  it("存檔時，瀏覽器和資料庫收到同一份內容", async () => {
    const f = vi.fn(async () => reply(204));
    await createStore(createRemote({ fetcher: f })).set(STORAGE_KEY, SAVE);
    expect(local[STORAGE_KEY]).toBe(SAVE);
    expect(f.mock.calls[0][1]).toMatchObject({ method: "PUT", body: SAVE });
  });

  it("後端連不上，存檔照樣成功", async () => {
    const s = createStore(createRemote({ fetcher: async () => { throw new Error("offline"); } }));
    await expect(s.set(STORAGE_KEY, SAVE)).resolves.toEqual({ key: STORAGE_KEY, value: SAVE });
    expect(local[STORAGE_KEY]).toBe(SAVE);
    delete local[STORAGE_KEY];
    expect(await s.get(STORAGE_KEY)).toBe(null);
  });

  it("瀏覽器沒有存檔時，從資料庫拿回來", async () => {
    const s = createStore(createRemote({ fetcher: async () => reply(200, SAVE) }));
    expect(await s.get(STORAGE_KEY)).toEqual({ key: STORAGE_KEY, value: SAVE });
    expect(local[STORAGE_KEY]).toBe(SAVE);
  });

  it("資料庫回傳的不是存檔時，不採用", async () => {
    const s = createStore(createRemote({ fetcher: async () => reply(200, "<html></html>") }));
    expect(await s.get(STORAGE_KEY)).toBe(null);
    expect(local).toEqual({});
  });

  it("瀏覽器已有存檔時，以瀏覽器為準，只在資料庫是空的時候補進去", async () => {
    local[STORAGE_KEY] = SAVE;
    const f = vi.fn(async () => reply(412));
    const s = createStore(createRemote({ fetcher: f }));
    expect(await s.get(STORAGE_KEY)).toEqual({ key: STORAGE_KEY, value: SAVE });
    expect(f).toHaveBeenCalledTimes(1);
    expect(f.mock.calls[0][1].headers["If-None-Match"]).toBe("*");
  });

  it("連續存檔時依序送出，最後送的是最新的一份", async () => {
    const sent = [];
    const r = createRemote({ fetcher: async (_, o) => { sent.push(o.body); return reply(204); } });
    r.push("1");
    r.push("2");
    await r.push("3");
    expect(sent).toEqual(["1", "3"]);
  });
});
