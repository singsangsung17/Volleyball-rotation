// @vitest-environment happy-dom
import { afterEach, expect, it } from "vitest";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useState } from "react";
import { WishPick } from "../ui/pages/WishPick.jsx";

afterEach(cleanup);
it("學妹改自己的志願：選一樣的就對調，再按一次取消", () => {
  let now;
  const Box = () => {
    const [p, set] = useState({ id: "p1", wish1: "大砲", wish2: "攔中" });
    now = p;
    return <WishPick player={p} onWish={(f) => set({ ...p, ...f })} />;
  };
  render(<Box />);
  const press = (group, name) => fireEvent.click(within(screen.getByRole("group", { name: group })).getByRole("button", { name }));
  press("第一志願", "攔中");
  expect(now).toMatchObject({ wish1: "攔中", wish2: "大砲" });
  press("第二志願", "舉球");
  expect(now).toMatchObject({ wish1: "攔中", wish2: "舉球" });
  press("第二志願", "舉球");
  expect(now).toMatchObject({ wish1: "攔中", wish2: "" });
  expect(screen.getByText("✓ 改好了")).toBeTruthy();
});
