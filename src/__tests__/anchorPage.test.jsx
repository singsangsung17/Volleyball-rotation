// @vitest-environment happy-dom
import { describe, it, expect, vi, afterEach } from "vitest";
import { useState } from "react";
import { render, screen, fireEvent, cleanup } from "@testing-library/react";
import { AnchorPage } from "../ui/pages/AnchorPage.jsx";
import { DEFAULT_ANCHORS } from "../domain/team/anchors.js";
import { anchorSetKeys } from "../domain/rotation/rotation.js";
import { MODE_ORDER } from "../foundation/constants.js";

const copy = (x) => JSON.parse(JSON.stringify(x));
const press = (name) => fireEvent.click(screen.getByRole("button", { name }));
let now;
const onCopy = vi.fn();

function Host({ mode }) {
  const [anchors, setAnchors] = useState(() => copy(DEFAULT_ANCHORS));
  const [recvMode, setRecvMode] = useState("R5");
  return (
    <AnchorPage team={{ id: "a", name: "甲隊", mode }} teams={[{ id: "a", name: "甲隊" }, { id: "b", name: "乙隊" }]}
      anchors={anchors} setAnchors={(u) => { const next = typeof u === "function" ? u(anchors) : u; now = next; setAnchors(next); }}
      recvMode={recvMode} onRecvMode={setRecvMode} onCopy={onCopy} />
  );
}
const open = (mode) => { now = copy(DEFAULT_ANCHORS); render(<Host mode={mode} />); };
const dragFirst = (x, y) => {
  const big = [...document.querySelectorAll("svg")].pop();
  big.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 148 });
  const dot = [...big.querySelectorAll("g")].find((g) => g.style.cursor === "grab");
  fireEvent.pointerDown(dot);
  fireEvent.pointerMove(big, { clientX: x, clientY: y });
  fireEvent.pointerUp(big);
  fireEvent.pointerMove(big, { clientX: 1, clientY: 1 });
};
afterEach(() => { cleanup(); onCopy.mockClear(); });

describe("定點頁", () => {
  it("每個陣形要編的每一張都有小圖，打開看不會改到座標", () => {
    MODE_ORDER.forEach((mode) => {
      open(mode);
      const count = () => screen.getAllByRole("button", { name: /舉球在 \d 號$|打來$/ }).length;
      const recv = count();
      press("防守");
      expect(recv + count()).toBe(anchorSetKeys(mode, "R5").length);
      expect(now).toEqual(DEFAULT_ANCHORS);
      cleanup();
    });
  });

  it("拖一個點只改那一張的那一個點，還原這一張要按兩次", () => {
    open("砲背(雙)");
    expect(screen.queryByRole("button", { name: "還原這一張" })).toBe(null);
    press("4人接發");
    press("舉球在 3 號");
    dragFirst(20, 80);
    const want = copy(DEFAULT_ANCHORS);
    want.recv.R4.P3["1"] = [0.2, 0.5];
    expect(now).toEqual(want);
    press("防守");
    press("右邊打來");
    dragFirst(40, 60);
    want.def["砲背(雙)"].A.R.FL = [0.4, 0.3];
    expect(now).toEqual(want);
    press("還原這一張");
    expect(now).toEqual(want);
    press("確定還原這一張");
    want.def["砲背(雙)"].A.R = copy(DEFAULT_ANCHORS.def["砲背(雙)"].A.R);
    expect(now).toEqual(want);
    press("更多");
    press("全部還原成預設");
    press(/確定還原$/);
    expect(now).toEqual(DEFAULT_ANCHORS);
  });

  it("單舉只能選 3 人或 4 人接發", () => {
    open("單舉");
    expect(screen.queryByRole("button", { name: "5人接發" })).toBe(null);
    expect(screen.getByRole("button", { name: "3人接發" }).getAttribute("aria-pressed")).toBe("true");
    press("4人接發");
    expect(screen.getByRole("button", { name: "4人接發" }).getAttribute("aria-pressed")).toBe("true");
  });

  it("單舉的防守分前排和後排；複製別隊要再確認", () => {
    open("單舉");
    press("防守");
    press("舉球在後排左邊打來");
    expect(screen.getByText("舉球在後排，對方從左邊打來")).toBeTruthy();
    press("更多");
    fireEvent.change(screen.getByLabelText("複製哪一隊的定點"), { target: { value: "b" } });
    press("複製過來");
    expect(onCopy).not.toHaveBeenCalled();
    press(/確定複製/);
    expect(onCopy).toHaveBeenCalledWith("b");
  });
});
