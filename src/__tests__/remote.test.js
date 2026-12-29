import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { createRemote, sameSave } from "../data/remote.js";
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

  it("連續存檔時依序送出，最後送的是最新的一份", async () => {
    const sent = [];
    const r = createRemote({ fetcher: async (_, o) => { sent.push(o.body); return reply(204); } });
    r.push("1");
    r.push("2");
    await r.push("3");
    expect(sent).toEqual(["1", "3"]);
  });
});

const team = (...names) => JSON.stringify({ v: 19, teams: names.map((name) => ({ id: name, name })), activeId: names[0] });
const database = () => {
  const db = { text: null, rev: 0, down: false, lost: false, puts: 0 };
  const answer = (status, text = "") => ({ ...reply(status, text), headers: new Headers(db.text ? { ETag: `"${db.rev}"` } : {}) });
  db.fetcher = async (_, o) => {
    if (db.down) throw new Error("offline");
    if (o.method === "GET") return db.text ? answer(200, db.text) : answer(404);
    db.puts += 1;
    if (o.headers["If-None-Match"] && db.text) return answer(412);
    if (o.headers["If-Match"] && o.headers["If-Match"] !== `"${db.rev}"`) return answer(412);
    db.text = o.body;
    db.rev += 1;
    if (db.lost) { db.lost = false; throw new Error("timeout"); }
    return answer(204);
  };
  return db;
};
const device = (db) => {
  const mine = {};
  let s;
  const on = (f) => async (...a) => { local = mine; const r = await f(...a); await new Promise((d) => setTimeout(d, 5)); return r; };
  const reopen = () => { s = createStore(createRemote({ fetcher: db.fetcher, retry: 1e6 })); };
  reopen();
  return {
    reopen, open: on(async () => (await s.get(STORAGE_KEY))?.value ?? null), save: on((v) => s.set(STORAGE_KEY, v)),
    check: on(() => s.sync.check()), mine: on(() => s.sync.keepMine()), theirs: on(() => s.sync.takeTheirs(STORAGE_KEY)),
    status: () => s.sync.status(), text: () => mine[STORAGE_KEY],
  };
};

describe("兩台裝置共用資料庫", () => {
  it("沒有修改的裝置，重新打開會拿到另一台的新資料", async () => {
    const db = database();
    const [a, b] = [device(db), device(db)];
    await a.open();
    await a.save(team("甲隊"));
    expect(await b.open()).toBe(team("甲隊"));
    await b.save(team("甲隊", "乙隊"));
    await a.check();
    expect(a.status()).toBe("newer");
    a.reopen();
    expect(await a.open()).toBe(team("甲隊", "乙隊"));
    expect(a.status()).toBe("ok");
  });

  it("兩台都改過時不會蓋掉，選了哪一份才存哪一份", async () => {
    const db = database();
    const [a, b] = [device(db), device(db)];
    await a.open();
    await a.save(team("甲隊"));
    await b.open();
    await b.save(team("甲隊", "乙隊"));
    await a.save(team("甲隊", "丙隊"));
    expect(a.status()).toBe("conflict");
    expect(db.text).toBe(team("甲隊", "乙隊"));
    await a.save(team("甲隊", "丙隊", "丁隊"));
    a.reopen();
    expect(await a.open()).toBe(team("甲隊", "丙隊", "丁隊"));
    expect(a.status()).toBe("conflict");
    expect(db.text).toBe(team("甲隊", "乙隊"));
    await a.mine();
    expect(a.status()).toBe("ok");
    expect(db.text).toBe(team("甲隊", "丙隊", "丁隊"));
    await b.save(team("乙隊"));
    expect(b.status()).toBe("conflict");
    await b.theirs();
    expect(b.text()).toBe(db.text);
  });

  it("斷線時存在這台，連上後補存；沒改過就不會被當成衝突", async () => {
    const db = database();
    const [a, b] = [device(db), device(db)];
    await a.open();
    await a.save(team("甲隊"));
    db.down = true;
    await a.save(team("甲隊", "乙隊"));
    expect(a.status()).toBe("offline");
    db.down = false;
    await a.check();
    expect(a.status()).toBe("ok");
    expect(db.text).toBe(team("甲隊", "乙隊"));
    await b.open();
    db.down = true;
    b.reopen();
    await b.open();
    expect(b.status()).toBe("offline");
    db.down = false;
    await a.save(team("丙隊"));
    await b.check();
    expect(b.status()).toBe("newer");
  });

  it("存進去了但回應沒收到，再存一次不會被當成衝突", async () => {
    const db = database();
    const a = device(db);
    await a.open();
    await a.save(team("甲隊"));
    db.lost = true;
    await a.save(team("乙隊"));
    expect(a.status()).toBe("offline");
    await a.save(team("丙隊"));
    expect(a.status()).toBe("ok");
    expect(db.text).toBe(team("丙隊"));
  });

  it("只是換一隊來看，不會存進資料庫", async () => {
    const db = database();
    const a = device(db);
    await a.open();
    await a.save(team("甲隊", "乙隊"));
    await a.save(JSON.stringify({ ...JSON.parse(team("甲隊", "乙隊")), activeId: "乙隊" }));
    expect(db.puts).toBe(1);
    expect(sameSave(team("甲隊"), team("乙隊"))).toBe(false);
  });
});
