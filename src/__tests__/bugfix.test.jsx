import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { C } from "../foundation/constants.js";
import { Court } from "../ui/components/Court.jsx";
import { CourtEditor } from "../ui/components/CourtEditor.jsx";

const B2 = "砲中背(雙)";
const setter = { id: "s1", name: "舉", role: "舉球" };
const spotsWithFrontSetter = [
  { pos: 2, e: setter, xy: [0.8, 0.3] },
  { pos: 3, e: { id: "m1", name: "中", role: "攔中" }, xy: [0.5, 0.3] },
  { pos: 4, e: { id: "x1", name: "砲", role: "大砲" }, xy: [0.2, 0.3] },
];
const hasRed = (html) => html.includes(C.red);

describe("bug 1：紅圈要用 effRole 判斷前排舉球", () => {
  it("Court：砲中背(雙) 前排的舉球（實際打副攻）沒有紅圈", () => {
    expect(hasRed(renderToStaticMarkup(<Court spots={spotsWithFrontSetter} teamMode={B2} />))).toBe(false);
  });

  it("Court：砲中(雙) 前排的舉球仍有紅圈", () => {
    expect(hasRed(renderToStaticMarkup(<Court spots={spotsWithFrontSetter} teamMode="砲中(雙)" />))).toBe(true);
  });

  const editor = (teamMode) => renderToStaticMarkup(
    <CourtEditor zoneEntry={(p) => (p === 2 ? setter : null)} selZone={null}
      onTap={() => {}} onSwap={() => {}} zoneRole={() => ""} teamMode={teamMode} />,
  );

  it("CourtEditor：砲中背(雙) 前排的舉球沒有紅框", () => {
    expect(hasRed(editor(B2))).toBe(false);
  });

  it("CourtEditor：砲中(雙) 前排的舉球仍有紅框", () => {
    expect(hasRed(editor("砲中(雙)"))).toBe(true);
  });
});
