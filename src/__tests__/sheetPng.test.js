import { describe, expect, it } from "vitest";
import { countTweaks, dropTweaks, moveNotes, movesOf } from "../domain/rotation/moves.js";
import { formation } from "../domain/rotation/rotation.js";
import { DEFAULT_ANCHORS } from "../domain/team/anchors.js";
import { PRESETS } from "../domain/team/team.js";
import { markArrows } from "../ui/sheetPng.js";
import { placeNames } from "../ui/spots.js";

const MODE = "砲中(雙)";
const NAMES = ["小琪", "小芸", "小晴", "小葵", "小雨", "小安"];
const lineup = PRESETS[MODE].map((role, i) => ({ id: NAMES[i], name: NAMES[i], role }));
const at = (r, scene) => formation(lineup, r, scene, DEFAULT_ANCHORS, "R3", {}, "def", undefined, undefined, MODE).spots;
const put = (spots, moves) => spots.map((s) => (moves[s.pos] ? { ...s, xy: moves[s.pos] } : s));
const nameOf = (s) => s.e.name;
const notes = (scene, moves, hidden) => moveNotes(scene, at(0, scene), put(at(0, scene), moves), nameOf, hidden);
const nameAt = (scene, pos) => nameOf(at(0, scene).find((s) => s.pos === pos));

describe("移動過的人", () => {
  it("幾乎沒動的不算移動", () => {
    const base = at(0, "recv");
    const [x, y] = base[0].xy;
    expect(movesOf(base, put(base, { 1: [x - 0.02, y] }))).toEqual([]);
    expect(movesOf(base, put(base, { 1: [x - 0.1, y] })).map((m) => m.pos)).toEqual([1]);
  });

  it("沒有移動就沒有話要寫", () => {
    ["serve", "recv", "d1", "d2", "d3"].forEach((k) => [0, 1, 2, 3, 4, 5].forEach((r) => expect(moveNotes(k, at(r, k), at(r, k), nameOf)).toEqual([])));
  });

  it("發球寫改在哪裡發，接發寫誰站錯，防守寫攔網人數", () => {
    expect(notes("serve", { 1: [0.5, 1.06] })).toEqual([{ text: `${nameAt("serve", 1)}改在中間發球` }]);
    expect(notes("serve", { 3: [0.5, 0.4] })).toEqual([]);
    const bad = notes("recv", { 4: [0.62, 0.05] });
    expect(bad).toHaveLength(1);
    expect(bad[0].bad).toBe(true);
    expect(bad[0].text).toContain(`站位錯誤：${nameAt("recv", 4)}站得比${nameAt("recv", 3)}還右邊`);
    expect(notes("recv", { 6: [0.7, 0.75] })).toEqual([]);
    expect(notes("d3", { 3: [0.4, 0.1] })).toEqual([{ text: "攔網 1 人變 2 人" }]);
    expect(notes("d3", { 1: [0.6, 0.46] })).toEqual([]);
  });

  it("箭頭從原本的位置出發；太短的不畫，改用一句話", () => {
    const base = at(0, "recv");
    const names = (moves) => placeNames(put(base, moves).map((s) => ({ s, xy: s.xy, text: nameOf(s) })), 8.6);
    const far = markArrows(base, names({ 6: [0.6, 0.45] }));
    expect(far.moved).toEqual([6]);
    expect(far.arrows[0].from).toEqual([84, 65.8]);
    const [x, y] = base.find((s) => s.pos === 6).xy;
    const near = markArrows(base, names({ 6: [x - 0.08, y] }));
    expect(near.arrows).toEqual([]);
    expect(near.hidden).toEqual([6]);
    expect(notes("recv", { 6: [x - 0.08, y] }, near.hidden)).toEqual([{ text: `${nameAt("recv", 6)}往左一點` }]);
  });

  it("算幾張移過、只清掉一頁的", () => {
    const t = { "0:recv:1": [0, 0], "0:recv:2": [0, 0], "3:recv:1": [0, 0], "0:d3:1": [0, 0] };
    expect([countTweaks(t, "recv"), countTweaks(t), countTweaks(undefined)]).toEqual([2, 3, 0]);
    expect(dropTweaks(t, "recv")).toEqual({ "0:d3:1": [0, 0] });
    expect(dropTweaks(t)).toEqual({});
  });
});
