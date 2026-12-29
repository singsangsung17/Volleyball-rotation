// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within, fireEvent, cleanup, act } from "@testing-library/react";
import RotationBoard from "../App.jsx";
import { STORAGE_KEY } from "../data/storage.js";
import { videoIdOf, startOf, resumeAt } from "../domain/match/video.js";

const ID = "abcdefghijk";
const flush = async (ms = 0) => { await act(async () => { await vi.advanceTimersByTimeAsync(ms); }); };
const press = (name) => fireEvent.click(screen.getByRole("button", { name }));
const saved = () => JSON.parse(window.localStorage.getItem(STORAGE_KEY));
let made;

class FakePlayer {
  constructor(el, opt) {
    Object.assign(this, { opt, state: 5, time: 0, log: [] });
    made.push(this);
    setTimeout(() => opt.events.onReady(), 0);
  }
  getPlayerState() { return this.state; }
  getCurrentTime() { return this.time; }
  pauseVideo() { this.state = 2; this.log.push("pause"); }
  playVideo() { this.state = 1; this.log.push("play"); }
  destroy() { this.log.push("destroy"); }
}

const start = async (video, how = "按兩下") => {
  render(<RotationBoard />);
  await flush();
  press("進入");
  await flush(900);
  const d = saved();
  d.teams[0].court = d.teams[0].roster.slice(0, 6).map((e) => e.id);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(d));
  cleanup();
  render(<RotationBoard />);
  await flush();
  if (screen.queryByRole("button", { name: "進入" })) press("進入");
  press("② 陣容");
  press("4-2 兩邊");
  press("③ 比賽");
  press("＋ 新增比賽");
  fireEvent.change(screen.getByLabelText(/比賽名稱/), { target: { value: "系際盃" } });
  fireEvent.change(screen.getByLabelText("影片連結"), { target: { value: video } });
  press("建立比賽");
  if (screen.queryByRole("alert")) return;
  press(how);
  press("先發球");
  await flush(10);
};

beforeEach(() => {
  vi.useFakeTimers();
  window.localStorage.clear();
  made = [];
  window.YT = { Player: FakePlayer };
});
afterEach(() => { cleanup(); delete window.YT; vi.useRealTimers(); });

describe("影片連結", () => {
  it("認得各種 YouTube 連結和開始時間，不認得別的", () => {
    [`https://www.youtube.com/watch?v=${ID}&t=5s`, `youtu.be/${ID}?si=x`, `https://m.youtube.com/live/${ID}`, `https://youtube.com/shorts/${ID}`]
      .forEach((u) => expect(videoIdOf(u)).toBe(ID));
    ["", "哈囉", "https://example.com/watch?v=abcdefghijk", "https://youtu.be/short"].forEach((u) => expect(videoIdOf(u)).toBe(null));
    expect([startOf(`https://youtu.be/${ID}?t=1m30s`), startOf(`https://youtu.be/${ID}?t=95`), startOf(`https://youtu.be/${ID}`)]).toEqual([90, 95, 0]);
    expect(resumeAt([{ clip: ID, sec: 40.5 }, { clip: "other", sec: 90 }, {}], `https://youtu.be/${ID}`)).toBe(40.5);
  });

  it("連結看不懂就說清楚，不會建立", async () => {
    await start("https://example.com/a");
    expect(screen.getByRole("alert").textContent).toContain("看不懂這個影片連結");
  });

  it("按結果就停，答完才接著播，也記下影片時間", async () => {
    await start(`https://youtu.be/${ID}?t=30`);
    const p = made[0];
    expect([p.opt.videoId, p.opt.playerVars.start]).toEqual([ID, 30]);
    p.state = 1;
    p.time = 42.34;
    press("我們打下的");
    expect(p.log).toEqual(["pause"]);
    press("小安");
    expect(p.log).toEqual(["pause"]);
    press("破壞一傳");
    expect(p.log).toEqual(["pause", "play"]);
    p.state = 2;
    p.time = 60;
    press("對方送的");
    press("不確定，下一球");
    expect(p.log).toEqual(["pause", "play"]);
    await flush(900);
    expect(made).toHaveLength(1);
    expect(saved().match.rallies.map((r) => [r.clip, r.sec])).toEqual([[ID, 42.3], [ID, 60]]);
    press("結束並存檔");
    press("還沒打完，確定結束");
    press("對方送的 1 分");
    expect(screen.getByText("影片 1:00")).toBeTruthy();
  });

  it("按錯退回去，影片也會接著播", async () => {
    await start(`https://youtu.be/${ID}`);
    made[0].state = 1;
    press("我們送的");
    press(/上一步/);
    expect(made[0].log).toEqual(["pause", "play"]);
  });

  it("用畫的：開始畫就停，畫完接著播", async () => {
    await start(`https://youtu.be/${ID}`, "用畫的");
    const p = made[0];
    press("成功");
    p.state = 1;
    const court = [...document.querySelectorAll("svg")].find((x) => x.style.touchAction === "none");
    court.getBoundingClientRect = () => ({ left: 0, top: 0, width: 100, height: 148 });
    fireEvent.pointerDown(court, { clientX: 50, clientY: 90 });
    expect(p.log).toEqual(["pause"]);
    for (let i = 0; i <= 20; i++) fireEvent.pointerMove(court, { clientX: 50 + 12 * Math.sin(i * 0.33), clientY: 102 - 12 * Math.cos(i * 0.33) });
    fireEvent.pointerUp(court);
    await flush(600);
    expect(p.log).toEqual(["pause", "play"]);
  });

  it("影片放不出來也能繼續記，可以換一支", async () => {
    await start(`https://youtu.be/${ID}`);
    act(() => made[0].opt.events.onError({ data: 150 }));
    expect(screen.getByRole("alert").textContent).toContain("影片主人不准");
    press("對方送的");
    press("不確定，下一球");
    press("換影片");
    fireEvent.change(screen.getByLabelText("影片連結"), { target: { value: "https://youtu.be/ZZZZZZZZZZZ" } });
    press("放上來");
    await flush(900);
    expect(made[1].opt.videoId).toBe("ZZZZZZZZZZZ");
    expect(saved().match.rallies[0].sec).toBe(undefined);
    expect(saved().match.video).toBe("https://youtu.be/ZZZZZZZZZZZ");
  });

  it("一句話備註存得起來", async () => {
    render(<RotationBoard />);
    await flush();
    press("進入");
    press("① 球員");
    fireEvent.change(screen.getByLabelText("一句話"), { target: { value: "發球變穩了" } });
    await flush(900);
    expect(saved().teams[0].roster[0].note).toBe("發球變穩了");
    expect(within(document.body).getByDisplayValue("發球變穩了")).toBeTruthy();
  });
});
