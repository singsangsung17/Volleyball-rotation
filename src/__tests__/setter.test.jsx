import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { C, toPx, toPy } from "../foundation/constants.js";
import { occupancy, setterPos, formation } from "../domain/rotation/rotation.js";
import { PRESETS } from "../domain/team/team.js";
import { DEFAULT_ANCHORS } from "../domain/team/anchors.js";
import { Court } from "../ui/components/Court.jsx";
import { CourtEditor } from "../ui/components/CourtEditor.jsx";

const makeLineup = (mode) => PRESETS[mode].map((role, i) => ({ id: `p${i + 1}`, name: `${i + 1}`, role }));

const EXPECTED = {
  "砲中(雙)": [4, 3, 2, 4, 3, 2],
  "砲背(雙)": [4, 3, 2, 4, 3, 2],
  "砲中背(雙)": [1, 6, 5, 1, 6, 5],
  單舉: [1, 6, 5, 4, 3, 2],
};

describe("setterPos：這一輪實際舉球的號位", () => {
  Object.entries(EXPECTED).forEach(([mode, want]) => {
    it(`${mode}：6 輪逐輪`, () => {
      const lineup = makeLineup(mode);
      const got = [0, 1, 2, 3, 4, 5].map((r) => setterPos(occupancy(lineup, r), mode));
      expect(got).toEqual(want);
    });
  });

  it("全場沒有舉球時回傳 null", () => {
    const lineup = makeLineup("砲中(雙)").map((e) => ({ ...e, role: "大砲" }));
    expect(setterPos(occupancy(lineup, 0), "砲中(雙)")).toBe(null);
  });

  it("空的站位回傳 null", () => {
    expect(setterPos({}, "單舉")).toBe(null);
  });
});

const redCount = (html) => html.split(C.red).length - 1;
const courtRed = (spots, mode) => redCount(renderToStaticMarkup(<Court spots={spots} teamMode={mode} byRole />));
const courtRedXY = (spots, mode) => renderToStaticMarkup(<Court spots={spots} teamMode={mode} byRole />)
  .split("<circle").filter((c) => c.includes(C.red))
  .map((c) => [Number(c.match(/cx="([^"]+)"/)[1]), Number(c.match(/cy="([^"]+)"/)[1])]);
const ZONE_LEFT = { 4: "21%", 3: "50%", 2: "79%", 5: "21%", 6: "50%", 1: "79%" };
const ZONE_ROW = { 4: "f", 3: "f", 2: "f", 5: "b", 6: "b", 1: "b" };
const editorRedZone = (entry, mode) => renderToStaticMarkup(
  <CourtEditor zoneEntry={entry} selZone={null} onTap={() => {}} onSwap={() => {}} zoneRole={() => ""} teamMode={mode} />,
).split("<button").filter((b) => b.includes(C.red)).map((b) => b.match(/left:([^;]+);top:([^;]+)/).slice(1));
const editorRed = (entry, mode) => redCount(renderToStaticMarkup(
  <CourtEditor zoneEntry={entry} selZone={null} onTap={() => {}} onSwap={() => {}} zoneRole={() => ""} teamMode={mode} />,
));

describe("Court／CourtEditor 的紅圈跟著 setterPos", () => {
  Object.keys(EXPECTED).forEach((mode) => {
    it(`${mode}：Court 紅圈在舉球的號位`, () => {
      const lineup = makeLineup(mode);
      for (let r = 0; r < 6; r++) {
        const { spots } = formation(lineup, r, "d1", DEFAULT_ANCHORS, "R5", {}, "def", undefined, undefined, mode);
        expect(courtRed(spots, mode)).toBe(1);
        const at = spots.find((s) => s.pos === EXPECTED[mode][r]).xy;
        expect(courtRedXY(spots, mode)).toEqual([[toPx(at[0]), toPy(at[1])]]);
      }
    });

    it(`${mode}：CourtEditor 紅框在舉球的號位`, () => {
      const lineup = makeLineup(mode);
      for (let r = 0; r < 6; r++) {
        const occ = occupancy(lineup, r);
        const sp = EXPECTED[mode][r];
        expect(editorRed((p) => occ[p], mode)).toBe(1);
        const [[left, top]] = editorRedZone((p) => occ[p], mode);
        expect(left).toBe(ZONE_LEFT[sp]);
        expect(Number.parseFloat(top) < 50 ? "f" : "b").toBe(ZONE_ROW[sp]);
      }
    });
  });

  it("砲中背(雙)：後排舉球有紅圈", () => {
    const spots = [
      { pos: 4, e: { id: "s2", name: "背", role: "舉球" }, xy: [0.2, 0.3] },
      { pos: 1, e: { id: "s1", name: "舉", role: "舉球" }, xy: [0.8, 0.7] },
    ];
    const html = renderToStaticMarkup(<Court spots={spots} teamMode="砲中背(雙)" />);
    expect(redCount(html)).toBe(1);
    const noBack = renderToStaticMarkup(<Court spots={[spots[0]]} teamMode="砲中背(雙)" />);
    expect(redCount(noBack)).toBe(0);
  });
});
