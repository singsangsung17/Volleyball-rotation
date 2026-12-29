// @vitest-environment happy-dom
import { describe, it, expect, vi, afterEach } from "vitest";
import { render, screen, cleanup, fireEvent, act } from "@testing-library/react";
import { SharePanel } from "../ui/pages/SharePanel.jsx";
import { JoinCard } from "../ui/components/ShareNotice.jsx";
import { isTrial } from "../ui/invite.js";
import { share } from "../data/share.js";

const press = async (name) => { await act(async () => { fireEvent.click(screen.getByRole("button", { name })); }); };
const team = { id: "t1", name: "測試隊", roster: [{ id: "p1", name: "甲" }, { id: "p2", name: "乙" }, { id: "p3", name: "丙" }, { id: "p4", name: "丁" }, { id: "p5", name: "" }] };
const cap = { id: "c", name: "管理員", role: "captain", playerId: null, joined: true, revoked: false };
const third = { id: "m3", name: "丙", role: "member", playerId: "p3", joined: false, revoked: false };
const fourth = { id: "m4", name: "丁", role: "member", playerId: "p4", joined: true, revoked: false };
const shared = (people) => ({ on: true, team: { id: "t1", name: "測試隊" }, me: cap, people });
const tokenOf = (id) => `token-${id}-abcdefghijklmnopqrstuvwxyz`;

afterEach(() => { cleanup(); vi.restoreAllMocks(); });

const setup = () => {
  const copied = [];
  vi.spyOn(navigator.clipboard, "writeText").mockImplementation(async (t) => { copied.push(t); });
  const invite = vi.spyOn(share, "invite").mockImplementation(async (f) => ({ ok: true, data: { id: `m-${f.playerId}`, token: tokenOf(f.playerId) } }));
  const relink = vi.spyOn(share, "relink").mockImplementation(async (id) => ({ ok: true, data: { id, token: tokenOf(id) } }));
  render(<SharePanel shared={shared([cap, third, fourth])} teams={[team]} />);
  return { copied, invite, relink };
};

describe("一次複製大家的連結", () => {
  it("只產生還沒有連結的人，名字和連結一起複製", async () => {
    const { copied, invite, relink } = setup();
    await press("產生 2 個人的連結");
    expect(invite.mock.calls.map(([f]) => [f.name, f.role, f.playerId])).toEqual([["甲", "member", "p1"], ["乙", "member", "p2"]]);
    expect(relink).not.toHaveBeenCalled();
    await press("複製全部 2 個人");
    expect(copied[0]).toContain("每個人只點自己名字下面那一條");
    expect(copied[0]).toMatch(new RegExp(`甲\\n\\S+#join=${tokenOf("p1")}\\n\\n乙\\n\\S+#join=${tokenOf("p2")}$`));
    await press("複製乙的連結");
    expect(copied[1]).toMatch(new RegExp(`^\\S+#join=${tokenOf("p2")}$`));
  });

  it("勾了才換還沒打開的人，已經加入的不動", async () => {
    const { relink } = setup();
    await act(async () => { fireEvent.click(screen.getByRole("checkbox")); });
    await press("產生 3 個人的連結");
    expect(relink.mock.calls).toEqual([["m3"]]);
    expect(screen.getByRole("button", { name: "複製丙的連結" })).toBeTruthy();
    await press("給丙換一條新連結");
    await press("給丙換一條新連結");
    expect(screen.queryByRole("button", { name: "複製丙的連結" })).toBe(null);
  });

  it("做到一半斷線，前面的還在，再按接著做；沒複製要按兩次才關", async () => {
    const { invite } = setup();
    invite.mockImplementationOnce(async () => ({ ok: true, data: { id: "m-p1", token: tokenOf("p1") } })).mockImplementationOnce(async () => ({ ok: false, status: 0, error: "連不到" }));
    await press("產生 2 個人的連結");
    expect(screen.getByText(/做到乙的時候停住了/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "複製甲的連結" })).toBeTruthy();
    await press("產生 1 個人的連結");
    await press("關掉");
    expect(screen.getByRole("button", { name: "複製乙的連結" })).toBeTruthy();
    await press("還沒複製，確定關掉");
    expect(screen.queryByRole("group", { name: "大家的連結" })).toBe(null);
  });

  it("只有試用網址會提醒隊友打不開", () => {
    expect(isTrial("volleyball-rotation-git-claude-1fedb0-singsangsung17s-projects.vercel.app")).toBe(true);
    expect(isTrial("volleyball-rotation-azure.vercel.app")).toBe(false);
    expect(isTrial("localhost")).toBe(false);
  });

  it("點到有人用過的連結會提醒", async () => {
    const who = vi.spyOn(share, "who").mockResolvedValue({ ok: true, data: { me: { id: "m4", name: "丁", role: "member", joined: true }, team: { id: "t1", name: "測試隊" } } });
    await act(async () => { render(<JoinCard token="x" shared={{ on: false }} onDone={() => {}} />); });
    expect(who).toHaveBeenCalled();
    expect(screen.getByRole("alert").textContent).toContain("已經有人用過了");
  });
});
