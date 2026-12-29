// @vitest-environment happy-dom
import { describe, it, expect, afterEach } from "vitest";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { ResultPanel } from "../ui/pages/ResultPanel.jsx";

afterEach(cleanup);
const set = { _i: 0, setNo: 1, input: "quick", names: { p1: "小安", p2: "小雨" }, rallies: [
  { rot: 0, serving: true, won: false, end: "usGift", who: "p1" },
  { rot: 0, serving: true, won: false, end: "usGift", who: "p2" },
] };
const show = (seeOnly) => {
  render(<ResultPanel sets={[set]} seeOnly={seeOnly} mayAlign={() => false} onWho={() => {}} onStar={() => {}} />);
  screen.getAllByRole("button").filter((b) => /我們能改/.test(b.textContent)).slice(0, 1).forEach((b) => fireEvent.click(b));
  return document.body.textContent;
};

describe("學妹看比賽結果", () => {
  it("失分的球只看得到自己的名字", () => {
    expect(show("p2")).toContain("小雨");
    expect(document.body.textContent).not.toContain("小安");
  });
  it("管理員看得到每個人", () => {
    expect(show(null)).toContain("小安");
  });
});
