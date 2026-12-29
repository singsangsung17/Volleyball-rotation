import { describe, it, expect } from "vitest";
import { findFix, applyFix, fixText } from "../domain/match/fix.js";
import { recordQuick, nameLast, changeRally, dropRally, addRally, flipServe } from "../domain/match/quick.js";
import { addSub, serverOn } from "../domain/match/court.js";

const begin = (serving) => ({
  input: "quick", target: 25, us: 0, them: 0, rot: 0, serving, serveCount: 0, serverId: null, page: "quick",
  marks: [], rallies: [], winner: null, court: ["a", "b", "c", "d", "e", "f"], libs: [2, 5], liberoId: "L",
});
const one = (m, won, i = m.rallies.length) => nameLast(recordQuick(m, won ? "usKill" : "themKill", m.serving ? serverOn(m.rot, m.rallies.length, m) : null, i + 1), "a");
const goalOf = (m) => ({ us: m.us, them: m.them, serving: m.serving, rot: m.rot });
const random = (seed) => { let r = seed; return () => ((r = (r * 1103515245 + 12345) & 0x7fffffff) / 0x7fffffff); };

const truthOf = (rnd) => {
  let m = begin(rnd() < 0.5);
  const long = 1 + Math.floor(rnd() * 46);
  while (m.rallies.length < long && !m.winner) {
    if (rnd() < 0.05) m = addSub(m, Math.floor(rnd() * 6), `n${m.rallies.length}`);
    m = one(m, rnd() < 0.5);
  }
  return m;
};
const spoil = (m, rnd) => {
  const i = Math.floor(rnd() * m.rallies.length);
  const k = Math.floor(rnd() * 7);
  if (k === 6) return flipServe(m, serverOn);
  if (k < 2) return m.rallies.length > 1 ? dropRally(m, i, serverOn) : m;
  if (k < 4) return addRally(m, i, rnd() < 0.5 ? "usKill" : "themKill", serverOn);
  return m.rallies.length ? changeRally(m, i, { end: m.rallies[i].won ? "themKill" : "usKill" }, serverOn) : m;
};

describe("比分跟記分板不一樣", () => {
  it.each([1, 2, 3, 4, 5])("一次錯 %s 球：比分、輪次、誰發球都改得回來，改的球數不比錯的多", (errors) => {
    const rnd = random(100 + errors);
    for (let t = 0; t < 40; t += 1) {
      const truth = truthOf(rnd);
      let bad = truth;
      for (let e = 0; e < errors; e += 1) bad = spoil(bad, rnd);
      const ops = findFix(bad, goalOf(truth));
      expect(ops).not.toBe(null);
      expect(ops.length).toBeLessThanOrEqual(errors);
      const fixed = applyFix(bad, ops);
      expect(goalOf(fixed)).toEqual(goalOf(truth));
      expect(fixed.winner).toBe(truth.winner);
      expect(fixed.serving ? serverOn(fixed.rot, fixed.rallies.length, { ...fixed, subs: truth.subs }) : null)
        .toBe(truth.serving ? serverOn(truth.rot, truth.rallies.length, truth) : null);
    }
  });

  it("沒有錯就不用改；兜不起來的說得出來", () => {
    const m = one(one(begin(true), true), false);
    expect(findFix(m, goalOf(m))).toEqual([]);
    expect(findFix(m, { us: 1, them: 1, serving: false, rot: 4 })).toBe(null);
    expect(findFix(m, { us: 0, them: 0, serving: false, rot: 2 })).toBe(null);
  });

  it("少記一球補在最後面，不會算到任何人身上，也不動前面記好的", () => {
    const m = [true, true, false, true].reduce((x, w) => one(x, w), begin(true));
    const goal = { us: 4, them: 1, serving: true, rot: 1 };
    const ops = findFix(m, goal);
    expect(ops).toEqual([{ do: "add", i: 4, won: true }]);
    const out = applyFix(m, ops);
    expect(out.rallies.slice(0, 4).map((r) => r.who)).toEqual(["a", "a", "a", "a"]);
    expect(out.rallies[4]).toMatchObject({ end: "usUnsure", first: "none" });
    expect(out.rallies[4].who).toBe(undefined);
    expect(fixText(m, ops)[0]).toBe("少記了 1 球我們得分，已經補上。");
  });

  it("比分對、發球的人不對：先發球選反也找得到", () => {
    const m = one(one(begin(true), true), true);
    const ops = findFix(m, { us: 2, them: 0, serving: true, rot: 1 });
    expect(ops).toEqual([{ do: "start" }]);
    expect(fixText(m, ops)).toEqual(["一開始誰先發球選反了，已經改過來。"]);
  });

  it("我們還沒發過球：一定是先接發", () => {
    const m = one(begin(true), false);
    const ops = findFix(m, { us: 0, them: 1, serving: false, rot: 0, never: true });
    expect(ops).toEqual([{ do: "start" }]);
  });

  it("差很多球也很快算完", () => {
    let m = begin(true);
    for (let i = 0; i < 44; i += 1) m = one(m, i % 2 === 0);
    const t = performance.now();
    expect(findFix(m, { us: 12, them: 20, serving: false, rot: 3 })).not.toBe(null);
    expect(performance.now() - t).toBeLessThan(2500);
  });
});
