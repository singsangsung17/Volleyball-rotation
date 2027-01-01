import { describe, it, expect } from "vitest";
import { practiceOf } from "../domain/practice/practice.js";
import { setCount, toggleSquad, publish } from "../domain/practice/squads.js";
import { setupStep, practiceStep, matchStep } from "../ui/steps.js";

const six = [1, 2, 3, 4, 5, 6].map((id) => ({ id, name: `球員${id}` }));
const START = practiceOf({});
const none = Array(6).fill(null);

describe("現在第幾步", () => {
  it("建隊：加球員、選陣形、排六個人，排滿就換成選接下來要做什麼", () => {
    expect(setupStep({ roster: [], court: none, mode: null }).at).toBe(0);
    expect(setupStep({ roster: six.slice(0, 5), court: none, mode: null }).text).toContain("現在有 5 個人");
    expect(setupStep({ roster: six, court: none, mode: null }).at).toBe(1);
    expect(setupStep({ roster: six, court: [1, 2, null, null, null, null], mode: "42" }).text).toContain("還有 4 格");
    expect(setupStep({ roster: six, court: [1, 2, 3, 4, 5, 6], mode: "42" }).at).toBe(3);
  });

  it("練習：沒有練習日先排日子", () => {
    expect(practiceStep(START, six, null).at).toBe(0);
  });

  it("練習：選幾隊、放人、排人、發布，發布後又改會提醒再發布", () => {
    const d = "2027-01-04";
    const at = (p) => practiceStep(p, six, d);
    const bare = { court: none, mode: "42", liberoId: null };
    expect(at(START).button).toBe("去分隊");
    let p = setCount(START, d, 1, bare);
    expect(at(p).button).toBe("去放人");
    six.forEach((e) => { p = toggleSquad(p, d, 0, e.id); });
    expect(at(p).at).toBe(2);
    expect(at(p).button).toBe("去排第 1 隊");
    p = publish(p, six, d);
    expect(at(p).at).toBe(4);
    p = toggleSquad(p, d, 0, 6);
    expect(at(p).at).not.toBe(4);
  });

  it("比賽：沒選、沒排滿、可以記、記好了", () => {
    expect(matchStep({ game: null, sets: [], ready: true }).at).toBe(0);
    expect(matchStep({ game: {}, sets: [], ready: false }).text).toContain("去排陣容");
    expect(matchStep({ game: {}, sets: [], ready: true }).text).toContain("誰先發球");
    expect(matchStep({ game: {}, sets: [1], ready: true, member: true }).text).not.toContain("檢討");
  });
});
