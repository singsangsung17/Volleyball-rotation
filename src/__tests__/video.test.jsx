// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within, fireEvent, cleanup, act } from "@testing-library/react";
import RotationBoard from "../App.jsx";
import { STORAGE_KEY, STORAGE_V } from "../data/storage.js";
import { DEFAULT_TEAMS } from "../domain/team/team.js";
import { videoIdOf, startOf, resumeAt, alignSets, canAlign, replayFrom } from "../domain/match/video.js";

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
  getDuration() { return 3600; }
  seekTo(t) { this.time = t; }
  destroy() { this.log.push("destroy"); }
}

const seed = () => {
  const [demo] = DEFAULT_TEAMS;
  const team = { ...demo, court: demo.roster.slice(0, 6).map((e) => e.id) };
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify({ v: STORAGE_V, teams: [team], activeId: null, match: null, sets: [], games: [] }));
};
const start = async (video, how = "按兩下") => {
  seed();
  render(<RotationBoard />);
  await flush();
  if (screen.queryByRole("button", { name: "進入" })) press("進入");
  press("陣容"); press("看六輪站位"); press("排人");
  fireEvent.change(screen.getByLabelText("陣形"), { target: { value: "砲背(雙)" } });
  press("比賽");
  press("＋ 新增比賽");
  fireEvent.change(screen.getByLabelText(/比賽名稱/), { target: { value: "系際盃" } });
  fireEvent.change(screen.getByLabelText("影片連結"), { target: { value: video } });
  press("建立比賽");
  if (screen.queryByRole("alert")) return;
  press("改設定或分工記");
  press(how);
  press("我們先發球");
  press("跟場上一樣，開始");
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
    press("撿到");
    press("不確定，下一球");
    expect(p.log).toEqual(["pause", "play"]);
    await flush(900);
    expect(made).toHaveLength(1);
    expect(saved().match.rallies.map((r) => [r.clip, r.sec])).toEqual([[ID, 42.3], [ID, 60]]);
    press("結束並存檔");
    press("還沒打完，確定結束");
    press("撿到 1 分");
    expect(screen.getByText("影片 1:00")).toBeTruthy();
  });

  it("按錯退回去，影片也會接著播", async () => {
    await start(`https://youtu.be/${ID}`);
    made[0].state = 1;
    press("我們能改");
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
    press("撿到");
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
    seed();
    render(<RotationBoard />);
    await flush();
    press("進入");
    press("球員"); fireEvent.click(screen.getAllByRole("button", { name: /^看.*/ }).find((b) => b.textContent.includes("›")));
    fireEvent.change(screen.getByLabelText("一句話"), { target: { value: "發球變穩了" } });
    await flush(900);
    expect(saved().teams[0].roster[0].note).toBe("發球變穩了");
    expect(within(document.body).getByDisplayValue("發球變穩了")).toBeTruthy();
  });

  it("現場記的局，之後放影片對一次時間，標記的球就能直接跳過去", async () => {
    await start("");
    const ball = async (wait) => { await flush(wait); press("撿到"); press("不確定，下一球"); };
    await ball(60000);
    await ball(40000);
    press(/標記剛才這一球/);
    await flush(5000);
    press("結束並存檔");
    press("還沒打完，確定結束");
    await flush(900);
    expect(screen.queryByRole("button", { name: /對時間/ })).toBe(null);
    press("改資料");
    fireEvent.change(screen.getByLabelText("影片連結"), { target: { value: `https://youtu.be/${ID}` } });
    press("存起來");
    press("第 1 局對時間");
    await flush(10);
    const p = made[made.length - 1];
    p.time = 130;
    press("就是這裡");
    await flush(900);
    expect(saved().sets[0].rallies.map((r) => [r.clip, r.sec])).toEqual([[ID, 130], [ID, 170]]);
    press(/標記的球/);
    press("看第 1 局第 2 球的影片");
    await flush(10);
    expect([made[made.length - 1].opt.videoId, made[made.length - 1].opt.playerVars.start]).toEqual([ID, 155]);
  });

  it("對時間：同一支影片的其他局一起對，看影片記的局不動", () => {
    const url = `https://youtu.be/${ID}`;
    const live = (setNo, ats) => ({ gameId: "g", teamId: "t", setNo, rallies: ats.map((at) => ({ at: at * 1000 })) });
    const home = { gameId: "g", teamId: "t", setNo: 3, rallies: [{ at: 9e6, clip: ID, sec: 50 }, { at: 9.1e6, clip: ID, sec: 60 }] };
    const sets = [live(1, [1000, 1030]), live(2, [2000]), home, live(4, [9000])];
    const out = alignSets(sets, { idx: 0, ri: 1, clip: ID, sec: 45, length: 3600 }, () => url);
    expect(out[0].rallies.map((r) => r.sec)).toEqual([15, 45]);
    expect(out[1].rallies[0].sec).toBe(1015);
    expect(out[2]).toBe(home);
    expect(out[3].rallies[0].sec).toBe(undefined);
    expect([canAlign(home), canAlign(out[0])]).toEqual([false, true]);
    expect(replayFrom(out[0].rallies, 1)).toBe(30);
    const again = alignSets(out, { idx: 0, ri: 0, clip: ID, sec: 20, length: 3600 }, () => url);
    expect([again[0].rallies[1].sec, again[1].rallies[0].sec]).toEqual([50, 1015]);
  });

  it("對方得分那一排，難球在上面，我們能改在下面", async () => {
    await start("");
    const names = screen.getAllByRole("button").map((b) => b.textContent);
    expect(names.indexOf("難球")).toBeLessThan(names.indexOf("我們能改"));
  });
});
