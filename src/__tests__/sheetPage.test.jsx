// @vitest-environment happy-dom
import { afterEach, describe, expect, it, vi } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { SheetPage } from "../ui/pages/SheetPage.jsx";
import { placeNames } from "../ui/spots.js";
import { formation, SCENES } from "../domain/rotation/rotation.js";
import { DEFAULT_ANCHORS } from "../domain/team/anchors.js";
import { MODE_KEYS, recvChoices } from "../foundation/constants.js";
import { PRESETS } from "../domain/team/team.js";

const NAMES = ["小琪", "小芸", "小晴", "小葵", "小雨", "小安"];
const lineupOf = (mode) => PRESETS[mode].map((role, i) => ({ id: NAMES[i], name: NAMES[i], role }));
const formOf = (mode, recv) => (r, scene) => formation(lineupOf(mode), r, scene, DEFAULT_ANCHORS, recv, {}, "def", undefined, undefined, mode);
const press = (name) => fireEvent.click(screen.getByRole("button", { name }));
const page = (more = {}) => render(<SheetPage mode="砲中(雙)" form={formOf("砲中(雙)", "R3")} changed={() => false} reachOf={() => null} show="name" onShow={() => {}} recvMode="R3" onRecv={() => {}} onMove={() => {}} onUndo={() => {}} onExport={() => {}} {...more} />);
afterEach(cleanup);

describe("六輪全圖", () => {
  it("每種陣形、每一輪，名字都不重疊也不會被切掉", () => {
    MODE_KEYS.forEach((mode) => Object.keys(recvChoices(mode)).forEach((recv) => [0, 1, 2, 3, 4, 5].forEach((r) => SCENES.forEach(({ id }) => {
      const fm = formOf(mode, recv)(r, id);
      expect(fm.ok).toBe(true);
      [[9.3, false], [6.2, true]].forEach(([size, role]) => {
        const all = placeNames(fm.spots.map((s) => ({ xy: s.xy, text: s.e.name })), size, role);
        all.forEach((a, i) => {
          expect(a.x - a.w / 2 >= 0.9 && a.x + a.w / 2 <= 99.1, `${mode} ${recv} ${r} ${id}`).toBe(true);
          all.slice(i + 1).forEach((b) => {
            const hit = Math.min((a.w + b.w) / 2 - Math.abs(a.x - b.x), (a.h + b.h) / 2 - Math.abs(a.y - b.y));
            expect(hit, `${mode} ${recv} 第 ${r + 1} 輪 ${id} ${a.text}${b.text}`).toBeLessThan(0.6);
          });
        });
      });
    }))));
  });
  it("六輪同時看，換頁看發球、接發、防守", () => {
    const { container } = page();
    expect(container.querySelectorAll("svg")).toHaveLength(6);
    expect(screen.getByLabelText("幾個人接發球")).toBeTruthy();
    press("防守");
    expect(container.querySelectorAll("path.from")).toHaveLength(6);
    press("右邊打");
    press("放大第 2 輪");
    expect(within(screen.getByRole("dialog")).getByText(/防守：對方右邊打/)).toBeTruthy();
    press("關閉");
    expect(screen.queryByRole("dialog")).toBe(null);
  });
  it("放大以後可以拖名字，只改那一張；隊員不能拖", () => {
    const onMove = vi.fn();
    const { unmount } = page({ onMove });
    press("放大第 1 輪");
    const svg = screen.getByRole("dialog").querySelector("svg");
    svg.getBoundingClientRect = () => ({ left: 0, top: 0, width: 300, height: 339 });
    const first = svg.querySelector("g[data-x]");
    fireEvent.pointerDown(first);
    fireEvent.pointerMove(svg, { clientX: 150, clientY: 150 });
    expect(onMove).toHaveBeenLastCalledWith(0, "recv", 1, [0.5, 0.5]);
    fireEvent.pointerUp(svg);
    onMove.mockClear();
    fireEvent.pointerMove(svg, { clientX: 30, clientY: 30 });
    expect(onMove).not.toHaveBeenCalled();
    unmount();
    page({ onMove, lookOnly: true });
    expect(screen.queryByLabelText("幾個人接發球")).toBe(null);
    press("放大第 1 輪");
    fireEvent.pointerDown(screen.getByRole("dialog").querySelector("g[data-x]"));
    fireEvent.pointerMove(screen.getByRole("dialog").querySelector("svg"), { clientX: 30, clientY: 30 });
    expect(onMove).not.toHaveBeenCalled();
  });
});
