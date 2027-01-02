// @vitest-environment happy-dom
import { useState } from "react";
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent } from "@testing-library/react";
import { Drills } from "../ui/pages/PracticeParts.jsx";
import { adviceOf, rankOf } from "../domain/practice/rank.js";
import { sparedOn } from "../domain/practice/positions.js";
import { addDrill, addFocus, drillsOf, focusOf } from "../domain/practice/squads.js";

const D = "2027-01-05";
const man = (id, serve, receive) => ({ id, name: id, tally: Object.fromEntries(serve.map((ok, i) => [`2026-12-0${i + 1}`, { serve: { n: 10, ok }, ...(receive ? { receive: { n: 10, ok: receive[i] } } : {}) }])) });
const team = [
  man("甲", [5, 5, 5, 8, 8, 8], [5, 5, 5, 5, 5, 5]),
  man("乙", [5, 5, 5, 6, 6, 6], [6, 6, 6, 3, 3, 3]),
  man("丙", [5, 5, 5, 7, 7, 7], [3, 3, 3, 6, 6, 6]),
  man("丁", [9]), { id: "戊", name: "戊" },
];
const practice = { plan: { week: [2], extra: [], off: [] }, leaves: {}, days: {
  "2026-12-01": { drills: [{ name: "接發", note: "舊的" }] },
  "2026-12-29": { drills: [{ name: "接發", note: "每人 20 顆" }] },
  "2026-12-31": { drills: [{ name: "接發", note: "" }] },
  "2027-01-07": { drills: [{ name: "接發", note: "以後的" }] },
}, pubs: { "review|g": { next: "先站深一點", balls: [], at: 1 } } };
const press = (name) => fireEvent.click(screen.getByRole("button", { name }));
const Host = ({ manage = true, people = team, lineup }) => {
  const [p, setP] = useState(practice);
  return <Drills practice={p} people={people} date={D} lineup={lineup} manage={manage} onPractice={setP} />;
};
afterEach(cleanup);

describe("練什麼的排名", () => {
  it("最需要練的排最上面，記錄不夠的不說進步或退步", () => {
    expect(rankOf(team, "receive").map((r) => [r.name, r.pct, r.mark])).toEqual([["乙", 30, "退步"], ["甲", 50, ""], ["丙", 60, "進步"]]);
    expect(rankOf(team, "serve").at(-1)).toMatchObject({ name: "丁", mark: "只記過 1 次" });
  });
  it("發球和接發各自跟之前比，不互相比", () => {
    expect(adviceOf(team)).toMatchObject({ text: "發球比之前進步，接發跟之前差不多。", first: { key: "receive" } });
    expect(adviceOf([team[3], team[4]])).toEqual({ text: "", first: null });
  });
  it("加項目時帶最近一次有寫的組數，不拿以後的", () => {
    expect(drillsOf(addDrill(practice, D, "接發"), D)).toEqual([{ name: "接發", note: "每人 20 顆" }]);
    expect(drillsOf(addDrill(practice, D, "體能"), D)).toEqual([{ name: "體能", note: "" }]);
  });
  it("檢討放進要注意，不蓋掉已經寫的，也不重複放", () => {
    const one = addFocus(addFocus(practice, D, "先喊"), D, "先站深一點");
    expect(focusOf(one, D)).toBe("先喊\n先站深一點");
    expect(addFocus(one, D, "先站深一點")).toBe(one);
  });
  it("畫面可以切換排名、看全部、放進要注意", () => {
    render(<Host people={[...team, ...["己", "庚"].map((n) => man(n, [9, 9, 9, 9, 9, 9]))]} />);
    expect(screen.getByRole("button", { name: "接發排名" }).getAttribute("aria-pressed")).toBe("true");
    press("發球排名");
    expect(document.body.textContent).not.toContain("還沒記過");
    press("看全部 6 人");
    expect(document.body.textContent).toContain("還沒記過：戊");
    press("放進要注意");
    expect(screen.getByLabelText("要注意什麼").value).toBe("先站深一點");
    press("加接發");
    expect(screen.getByLabelText("接發怎麼練").value).toBe("每人 20 顆");
  });
  it("不用接發的位置排在接發排名最下面，發球排名不變", () => {
    const able = (e, a) => ({ ...e, able: a });
    const six = [5, 5, 5];
    const people = [able(man("攔", [1, 1, 1], [1, 1, 1]), { 攔中: 2, 副攻: 2 }), able(man("砲", [6, 6, 6], [6, 6, 6]), { 大砲: 2 }), able(man("學砲", six, six), { 攔中: 2, 大砲: 1 }), man("沒勾", [9, 9, 9], [9, 9, 9])];
    const on = (mode) => sparedOn(practice, people, D, { mode, court: [] }).ids;
    expect([on("砲中(雙)"), on("單舉"), on("砲背(雙)"), on("輪舉")]).toEqual([["攔"], ["攔"], [], []]);
    render(<Host people={people} lineup={{ mode: "砲中(雙)", court: [] }} />);
    press("接發排名");
    const order = () => [...screen.getByRole("group", { name: "誰最需要練" }).querySelectorAll("b")].map((x) => x.textContent).filter((t) => !t.includes("%"));
    expect(order()).toEqual(["學砲", "砲", "沒勾"]);
    expect(document.body.textContent).toContain("打 4-2 砲中（舉砲中），攔中不用接發");
    press("看全部 4 人");
    expect(order()).toEqual(["學砲", "砲", "沒勾", "攔"]);
    press("發球排名");
    expect(order()[0]).toBe("攔");
  });
  it("學妹看不到排名，也沒有放進要注意的按鈕", () => {
    render(<Host manage={false} />);
    expect(document.body.textContent).toContain("先站深一點");
    expect(document.body.textContent).not.toContain("排名");
    expect(screen.queryAllByRole("button")).toEqual([]);
  });
});
