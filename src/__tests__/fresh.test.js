import { describe, it, expect } from "vitest";
import { startFresh } from "../data/fresh.js";

const box = (init = {}) => {
  const m = new Map(Object.entries(init));
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, v), clear: () => m.clear() };
};
const win = (search, old, temp) => {
  const w = { location: { search, pathname: "/" }, sessionStorage: temp, history: { replaceState: (a, b, url) => { w.url = url; } } };
  Object.defineProperty(w, "localStorage", { get: () => old, configurable: true });
  return w;
};

describe("從頭試用", () => {
  it("一般網址照舊用原本的資料", () => {
    const old = box({ a: "1" });
    const w = win("", old, box());
    expect(startFresh(w)).toBe(false);
    expect(w.localStorage).toBe(old);
  });

  it("從頭的連結看不到也動不到原本的資料，重新整理會留著試用的", () => {
    const old = box({ a: "1" }), temp = box({ a: "上次試的" });
    const w = win("?try=new", old, temp);
    expect(startFresh(w)).toBe(true);
    expect(w.localStorage.getItem("a")).toBe(null);
    w.localStorage.setItem("a", "2");
    expect(old.getItem("a")).toBe("1");
    expect(w.url).toBe("/?try=1");
    const again = win("?try=1", old, temp);
    startFresh(again);
    expect(again.localStorage.getItem("a")).toBe("2");
  });
});
