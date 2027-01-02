// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within, fireEvent, act, cleanup } from "@testing-library/react";
import RotationBoard from "../App.jsx";
import { STORAGE_KEY } from "../data/storage.js";

const button = (name) => screen.getByRole("button", { name });
const press = (name) => fireEvent.click(button(name));
const fill = (label, value) => fireEvent.change(screen.getByLabelText(label), { target: { value } });
const score = () => screen.getByLabelText("比分").textContent;
const flush = (ms = 0) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const saved = () => JSON.parse(window.localStorage.getItem(STORAGE_KEY));
const NAMES = ["甲", "乙", "丙", "丁", "戊", "己", "庚"];

const openApp = async () => { render(<RotationBoard />); await flush(); };
const makeTeam = async () => {
  await openApp();
  fill("隊名", "新隊");
  press("下一步");
  fill("全隊的名字", NAMES.join(" "));
  press("下一步");
  press("星期二");
  press("完成");
  press("球員");
  press("＋ 新增");
};
const fillCourt = async () => {
  await flush(900);
  const d = saved();
  const t = d.teams.find((x) => x.name === "新隊");
  t.court = t.roster.slice(0, 6).map((e) => e.id);
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(d));
  cleanup();
  await openApp();
};
const startSet = async () => {
  await makeTeam();
  await fillCourt();
  press("比賽");
  press("＋ 新增比賽");
  fill(/比賽名稱/, "系際盃");
  press("建立比賽");
  press("我們先發球");
  press("跟場上一樣，開始");
};

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-29T10:00:00+08:00"));
  window.localStorage.clear();
});
const mode42 = () => {
  const pick = screen.queryByLabelText("陣形");
  if (pick) fireEvent.change(pick, { target: { value: "砲背(雙)" } }); else press("4-2 兩邊");
};
const toLineup = () => { press("陣容"); if (screen.queryByRole("button", { name: "其他設定" })) press("其他設定"); };
const toSheet = () => { press("陣容"); press("看六輪全圖"); press("防守"); };

afterEach(() => { cleanup(); vi.useRealTimers(); });

describe("球員資料", () => {
  it("名字必填、不能重複，資料存得起來", async () => {
    await makeTeam();
    press("新增球員");
    expect(screen.getByRole("alert").textContent).toBe("請填名字");
    fill(/^名字/, "甲");
    press("新增球員");
    expect(screen.getByRole("alert").textContent).toBe("已經有「甲」了");
    fill(/^名字/, "辛");
    fill("第一志願", "舉球");
    fill("第二志願", "自由");
    fill("背號", "7");
    fill("身高（公分）", "165.5");
    fill("摸高（公分）", "250");
    fill("立定跳（公分）", "180");
    fill("柔軟度（公分）", "-2");
    fill("100 公尺（秒）", "16.3");
    fill("慣用手", "左手");
    press("新增球員");
    await flush(900);
    const t = saved().teams.find((x) => x.name === "新隊");
    expect(t.roster).toHaveLength(8);
    expect(t.roster[7]).toMatchObject({ name: "辛", wish1: "舉球", wish2: "自由", number: 7, height: 165.5, reach: 250, jump: 180, flex: -2, sprint: 16.3, hand: "左手" });
  });

  it("背號不能重複，也不能超過 99", async () => {
    await makeTeam();
    fill(/^名字/, "辛");
    fill("背號", "7");
    press("新增球員");
    fill(/^名字/, "壬");
    fill("背號", "7");
    press("新增球員");
    expect(screen.getByRole("alert").textContent).toBe("背號 7 已經是「辛」的");
    fill("背號", "100");
    press("新增球員");
    expect(screen.getByRole("alert").textContent).toBe("背號請填 0 到 99");
  });

  it("編輯和刪除，刪除要按兩次", async () => {
    await makeTeam();
    press("看庚");
    unfold(/^身體和基本資料/);
    press("改 庚 的名字和資料");
    fireEvent.change(screen.getAllByLabelText(/^名字/)[1], { target: { value: "壬" } });
    press("存起來");
    press("刪除 壬");
    expect(button("刪除 壬").textContent).toBe("確定刪除");
    press("刪除 壬");
    expect(screen.queryByText("壬")).toBe(null);
  });
});

const unfold = (name) => { const b = screen.getByRole("button", { name }); if (b.getAttribute("aria-expanded") === "false") fireEvent.click(b); };
describe("看人、看項目、看位置", () => {
  const person = (name) => { press(/^換人/); press(name); };
  const edit = (name, wish1) => {
    person(name);
    unfold(/^身體和基本資料/);
    press(`改 ${name} 的名字和資料`);
    fireEvent.change(screen.getAllByLabelText("第一志願").at(-1), { target: { value: wish1 } });
    press("存起來");
  };
  const rowNames = () => screen.getAllByRole("button", { name: /^看 / }).map((b) => b.getAttribute("aria-label").slice(2));

  it("看項目照比賽數據排，沒有數據的在後面，沒有算法的說清楚；看位置跟著用", async () => {
    await startSet();
    for (const [name, how] of [["甲", "直接得分"], ["甲", "破壞一傳"]]) { press("我們打下的"); press(name); press(how); }
    press("我們能改");
    press("發球");
    for (const [name, how] of [["乙", "到位"], ["丙", "不到位"], ["丁", "沒接起來"]]) {
      press("難球");
      press("乙");
      fireEvent.click(within(screen.getByRole("group", { name: `${name}接發` })).getByRole("button", { name: how }));
    }
    press("結束並存檔");
    press("還沒打完，確定結束");
    press("球員"); press("看甲");
    ["甲", "乙", "丙", "丁"].forEach((n) => edit(n, "自由"));
    press("看項目");
    const items = [...screen.getByRole("group", { name: "選一個項目" }).children].map((x) => x.textContent);
    expect(items).toEqual(["發球", "接發球", "攻擊", "舉球", "比賽穩定度", "防守", "觀念與跑位", "處理球", "後排攻擊", "攔網", "腳步"]);
    press("接發球");
    const rows = () => [...screen.getByRole("list").children].map((x) => x.textContent);
    expect(rows()).toEqual(["1乙100%", "2丙0%", "2丁0%"]);
    expect(screen.getByText(/^其他 \d+ 個人還沒有比賽數據。$/)).toBeTruthy();
    press("怎麼算強和弱");
    expect(document.body.textContent).toContain("現在只有 3 個人，所以先不標");
    expect(screen.queryByRole("button", { name: "強" })).toBe(null);
    press("攔網");
    expect(screen.getByText("這一項還沒有算法，之後再放。")).toBeTruthy();
    press("看位置");
    press(/^自由/);
    expect(rowNames()[0]).toBe("乙");
    expect(screen.getByRole("table").textContent).toContain("100%");
    expect(screen.getByRole("table").textContent).toContain("沒資料");
    expect(screen.getByText(/還沒有資料，先不放。/)).toBeTruthy();
  });

  it("改名字，不能重複，以前的比賽結果也跟著改", async () => {
    await startSet();
    press("我們打下的");
    press("甲");
    press("沒破壞");
    press("結束並存檔");
    press("還沒打完，確定結束");
    press("球員"); press("看甲");
    expect(screen.queryByText(/在場上 \d 號位/)).toBe(null);
    unfold(/^身體和基本資料/);
    press("改 甲 的名字和資料");
    const last = (label, value) => fireEvent.change(screen.getAllByLabelText(label).pop(), { target: { value } });
    last(/^名字/, "乙");
    press("存起來");
    expect(screen.getByRole("alert").textContent).toBe("已經有「乙」了");
    last(/^名字/, "甲甲");
    last("背號", "8");
    press("存起來");
    expect(button("改 甲甲 的名字和資料")).toBeTruthy();
    await flush(900);
    expect(Object.values(saved().sets[0].names)).toContain("甲甲");
    expect(saved().teams.flatMap((t) => t.roster).find((e) => e.name === "甲甲").number).toBe(8);
    expect(Object.values(saved().sets[0].names)).not.toContain("甲");
  });

  it("看人算得出比賽結果，跟記的一樣", async () => {
    await startSet();
    press("我們打下的");
    press("甲");
    press("我們打下的");
    press("甲");
    press("我們能改");
    press("攻擊");
    press("甲");
    press("難球");
    press("乙");
    press("結束並存檔");
    press("還沒打完，確定結束");
    press("球員"); press("看甲");
    unfold(/^每一場/);
    unfold(/^比賽的數字/);
    const cells = () => [...screen.getByRole("table").querySelectorAll("tbody td")].slice(1).map((x) => x.textContent);
    expect(cells()).toEqual(["1", "2", "1", "1", "0"]);
    expect(screen.getByText(/系際盃/)).toBeTruthy();
    expect(screen.getByText(/6 人裡排第 1/)).toBeTruthy();
    person("乙");
    expect(cells()).toEqual(["1", "0", "0", "0", "1"]);
    person("庚");
    expect(screen.getByText(/還沒有比賽記錄/)).toBeTruthy();
    const rank = [...screen.getByRole("list", { name: "比賽穩定度排名", hidden: true }).children].map((x) => x.textContent);
    expect(rank[0]).toContain("乙能改 0 顆");
    expect(rank[5]).toContain("6甲能改 1 顆");
    await flush(900);
    expect(saved().sets[0].setters).toHaveLength(6);
  });

  it("按兩下的第三題：問發球和接發，可以跳過也可以退回", async () => {
    await startSet();
    press("我們打下的");
    press("甲");
    expect(screen.queryByRole("button", { name: "發球失誤" })).toBe(null);
    press("破壞一傳");
    press("我們能改");
    press("不確定");
    press("甲");
    expect(screen.queryByRole("button", { name: "直接得分" })).toBe(null);
    press("發球失誤");
    press("我們打下的");
    press("甲");
    fireEvent.click(within(screen.getByRole("group", { name: "丙接發" })).getByRole("button", { name: "到位" }));
    expect(screen.queryByText("誰接發？接得怎麼樣？")).toBe(null);
    press(/上一步/);
    expect(screen.getByText("誰接發？接得怎麼樣？")).toBeTruthy();
    fireEvent.click(within(screen.getByRole("group", { name: "丙接發" })).getByRole("button", { name: "不到位" }));
    press("撿到");
    press("不確定，下一球");
    await flush(900);
    expect(saved().match.rallies.map((r) => [r.first, r.firstBy])).toEqual([["good", undefined], ["miss", undefined], ["plain", saved().match.court[2]], ["none", undefined]]);
  });

  it("名字列平常收起來，顯示第幾位，防守範圍存得起來也畫在防守圖上", async () => {
    await makeTeam();
    await fillCourt();
    press("陣容");
    mode42();
    press("球員"); press("看甲");
    expect(screen.queryByRole("group", { name: "選一個人" })).toBe(null);
    expect(screen.queryByText(/你覺得/)).toBe(null);
    expect(screen.getByText("1/7")).toBeTruthy();
    press("下一位");
    expect(screen.getByText("2/7")).toBeTruthy();
    const radii = () => [...new Set([...document.querySelectorAll("circle.reach")].map((x) => +x.getAttribute("r")))].sort((x, y) => x - y);
    fireEvent.change(screen.getByLabelText("乙的快球"), { target: { value: "3" } });
    fireEvent.change(screen.getByLabelText("乙的慢球"), { target: { value: "2" } });
    toSheet();
    expect(radii()).toEqual([8, 16]);
    press("接發");
    expect(radii()).toEqual([22, 27]);
    expect(screen.queryByRole("button", { name: "快球" })).toBe(null);
    press("放大第 1 輪");
    const zoom = within(screen.getByRole("dialog"));
    fireEvent.click(zoom.getByRole("button", { name: "快球" }));
    expect([...screen.getByRole("dialog").querySelectorAll("circle.reach")].every((x) => +x.getAttribute("r") <= 16)).toBe(true);
    press("關閉");
    await flush(900);
    expect(saved().teams.find((x) => x.name === "新隊").roster[1]).toMatchObject({ steps: 3, fastSteps: 3 });
    press("球員"); press(/^防守範圍/);
    fireEvent.change(screen.getByLabelText("乙的快球"), { target: { value: "0" } });
    expect(screen.getByText("還不穩")).toBeTruthy();
    press("慢球");
    expect(screen.getByLabelText("乙的慢球").value).toBe("2");
    toSheet();
    expect(radii()).toEqual([8]);
  });
});

describe("排陣容", () => {
  it("自由球員也畫防守範圍：沒設定先畫中間那一格，設定了照本人的", async () => {
    await makeTeam();
    toLineup();
    await fillCourt();
    press("陣容");
    mode42();
    toLineup();
    expect(screen.queryByText(/產生輪轉/)).toBe(null);
    fireEvent.pointerDown(document.querySelectorAll('button[style*="absolute"]')[0]);
    fireEvent.pointerUp(document.querySelectorAll('button[style*="absolute"]')[0]);
    press("替自由 L");
    const radii = () => [...new Set([...document.querySelectorAll("circle.reach")].map((x) => x.getAttribute("r")))];
    toSheet();
    expect(radii()).toEqual(["8"]);
    toLineup();
    const box = screen.getAllByRole("combobox").find((x) => x.textContent.includes("未指定"));
    fireEvent.change(box, { target: { value: box.options[1].value } });
    press("球員"); press("看甲");
    press(/^換人/);
    press("庚");
    fireEvent.change(screen.getByLabelText("庚的快球"), { target: { value: "3" } });
    toSheet();
    expect(radii()).toContain("16");
  });

  it("沒選陣形會提醒，選了就不提醒；自由球員和場上的人不會重複", async () => {
    await makeTeam();
    toLineup();
    expect(screen.getByRole("heading", { name: "你們平常打哪一種？" })).toBeTruthy();
    expect(screen.queryByRole("button", { name: "排人" })).toBe(null);
    mode42();
    expect(screen.queryByRole("heading", { name: "你們平常打哪一種？" })).toBe(null);
    expect(screen.getByText(/^還缺 6 個人/)).toBeTruthy();
    await flush(900);
    await fillCourt();
    toLineup();
    const box = screen.getAllByRole("combobox").find((x) => x.textContent.includes("未指定"));
    expect([...box.options].map((o) => o.textContent)).toEqual(["未指定（圖上顯示 L）", "庚"]);
    fireEvent.change(box, { target: { value: box.options[1].value } });
    fireEvent.pointerDown(document.querySelectorAll('button[style*="absolute"]')[0]);
    fireEvent.pointerUp(document.querySelectorAll('button[style*="absolute"]')[0]);
    expect(screen.getByText("沒有其他球員可以排了")).toBeTruthy();
  });

  const tapZone = (n) => {
    const b = screen.getAllByRole("button").find((x) => x.firstChild && x.firstChild.textContent === String(n) && x.style.position === "absolute");
    fireEvent.pointerDown(b, { clientX: 0, clientY: 0 });
    fireEvent.pointerUp(b, { clientX: 0, clientY: 0 });
  };
  const listed = () => NAMES.filter((n) => screen.queryAllByRole("button", { name: n }).length);

  it("排上場的人不再出現在下面", async () => {
    await makeTeam();
    toLineup(); mode42(); toLineup();
    tapZone(1);
    expect(listed()).toEqual(NAMES);
    press("甲");
    expect(listed()).toEqual(NAMES.slice(1));
    expect(screen.queryByRole("button", { name: "大砲" })).toBe(null);
    ["預設換位", "照輪轉", "特殊"].forEach((l) => expect(button(l)).toBeTruthy());
  });

  it("預設最多顯示 10 人，設定裡改得動，也存得起來", async () => {
    await makeTeam();
    fill("一次貼多個名字", Array.from({ length: 5 }, (_, i) => `新${i + 1}`).join(" "));
    press("一次新增");
    toLineup(); mode42(); toLineup();
    tapZone(1);
    expect(screen.queryByRole("button", { name: "新4" })).toBe(null);
    expect(screen.getByText(/還有 2 人沒顯示/)).toBeTruthy();
    press("設定");
    press("15 人");
    expect(button("新5")).toBeTruthy();
    await flush(900);
    expect(saved().teams.find((x) => x.name === "新隊").pickLimit).toBe(15);
  });
});

describe("開比賽", () => {
  it("沒填比賽名稱不能建立，陣容沒排滿不能開始", async () => {
    await makeTeam();
    press("比賽");
    press("＋ 新增比賽");
    press("建立比賽");
    expect(screen.getByRole("alert").textContent).toBe("請填比賽名稱");
    expect([...screen.getByLabelText("比賽種類").options].map((o) => o.text)).toEqual(["練習賽", "友誼賽", "正式比賽", "沒分類"]);
    expect(screen.getByLabelText("比賽種類").value).toBe("練習賽");
    fill(/比賽名稱/, "系際盃");
    press("建立比賽");
    expect(screen.queryByRole("button", { name: "我們先發球" })).toBe(null);
    expect(button("去排陣容")).toBeTruthy();
  });
});

describe("按兩下記分", () => {
  it("記球、點名字、上一步，存起來後結果對得上", async () => {
    await startSet();
    press("我們打下的");
    expect(screen.getByText("誰打下的？")).toBeTruthy();
    press("甲");
    expect(score()).toBe("1：0");
    press("我們能改");
    press("不確定");
    press("不在上面");
    press("庚");
    press("難球");
    press("不確定");
    press("撿到");
    expect(score()).toBe("2：2");
    press(/^← 上一步/);
    expect(score()).toBe("1：2");
    press("結束並存檔");
    press("還沒打完，確定結束");
    expect(button("我們能改 1 分")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: /^每個人/ }));
    expect(button("庚：我們能改 1 球")).toBeTruthy();
    press("難球 1 分");
    fireEvent.change(screen.getByLabelText("第 1 局第 3 球是誰"), { target: { value: screen.getByRole("option", { name: "乙" }).value } });
    expect(button("乙：難球 1 球")).toBeTruthy();
    await flush(900);
    const d = saved();
    expect(d.games).toHaveLength(1);
    expect(d.sets[0]).toMatchObject({ gameId: d.games[0].id, setNo: 1, us: 1, them: 2, input: "quick" });
    press("改設定或分工記");
    expect(screen.getByLabelText(/第幾局/).value).toBe("2");
  });

  it("沒點名字可以直接記下一球，重新打開接得上", async () => {
    await startSet();
    press("我們打下的");
    press("撿到");
    await flush(900);
    cleanup();
    await openApp();
    expect(score()).toBe("2：0");
  });

  it("打到 25 分就停，存起來後局數是 1：0", async () => {
    await startSet();
    for (let i = 0; i < 25; i++) press("撿到");
    expect(score()).toBe("25：0");
    expect(screen.queryByRole("button", { name: "撿到" })).toBe(null);
    expect(screen.getByText("記分板也是 25：0 嗎？")).toBeTruthy();
    press("一樣，存起來");
    expect(screen.getByLabelText("局數").textContent).toBe("1：0");
  });
});

describe("現場記分", () => {
  const status = () => screen.getByRole("status").textContent;

  it("開始前先對場上六個人，沒選誰先發球不能開始", async () => {
    await makeTeam();
    await fillCourt();
    await flush(900);
    const d = saved();
    const t = d.teams.find((x) => x.name === "新隊");
    t.liberoId = t.roster[6].id;
    t.roster[1].libero = true;
    t.roster[4].libero = true;
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(d));
    cleanup();
    await openApp();
    press("比賽");
    press("＋ 新增比賽");
    fill(/比賽名稱/, "系際盃");
    press("建立比賽");
    expect(button("先選誰先發球").disabled).toBe(true);
    expect([...screen.getByLabelText("場上六個人").children].map((x) => x.textContent)).toEqual(["丁", "丙", "乙", "戊", "己", "甲"]);
    press("我們先接發");
    const names = (label) => [...screen.getByLabelText(label).children].map((x) => x.textContent);
    expect([names("場上六個人"), names("轉一格以後")]).toEqual([["丙", "乙", "甲", "丁", "戊", "己"], ["丁", "丙", "乙", "戊", "己", "甲"]]);
    expect(screen.getByText(/甲第一個發球/)).toBeTruthy();
    press("用原本的站法");
    expect(names("場上六個人")).toEqual(["丁", "丙", "乙", "戊", "己", "甲"]);
    expect(screen.getByText(/乙第一個發球/)).toBeTruthy();
    press("改成退一格，讓甲第一個發球");
    press("我們先發球");
    expect(screen.getByText(/右下角的甲第一個發球。自由球員庚替乙、戊，一開始會先替戊上場/)).toBeTruthy();
    press("改設定或分工記");
    press("打到 15 分");
    press("跟場上一樣，開始");
    await flush(900);
    expect(saved().match).toMatchObject({ target: 15, serving: true, libs: [1, 4], liberoId: t.liberoId });
  });

  it("先跳過可以一直記下去，之後再補是誰；退回去會再問一次", async () => {
    await startSet();
    press("我們打下的");
    expect(status()).toBe("我們得分，甲繼續發球");
    press("先跳過，記下一球");
    expect(screen.queryByText("誰打下的？")).toBe(null);
    press(/^← 上一步/);
    expect(screen.getByText("誰打下的？")).toBeTruthy();
    press("先跳過，記下一球");
    press("難球");
    expect(status()).toBe("對方得分，換對方發球");
    expect(screen.getByText("等一下補：2 球")).toBeTruthy();
    press("先跳過，記下一球");
    press("撿到");
    expect(status()).toBe("我們得分，轉一格，換乙發球");
    press("先跳過，記下一球");
    expect(screen.getByText(/還有 2 球沒點是誰/)).toBeTruthy();
    press("改第 1 球");
    fireEvent.change(screen.getByLabelText("第 1 球是誰"), { target: { value: screen.getByRole("option", { name: "丙" }).value } });
    expect(screen.getByText(/還有 1 球沒點是誰/)).toBeTruthy();
  });

  it("換人：發球的人跟著換，存得起來，按錯可以拿掉，重新打開還在", async () => {
    await startSet();
    press("撿到");
    press("先跳過，記下一球");
    press("換人");
    press("甲下去");
    press("庚上來");
    press("庚 換 甲");
    expect(status()).toBe("✓ 庚 換 甲，庚發球");
    press("我們打下的");
    expect(status()).toBe("我們得分，庚繼續發球");
    press("庚");
    press("直接得分");
    await flush(900);
    const [a, g] = ["甲", "庚"].map((n) => saved().teams.find((x) => x.name === "新隊").roster.find((e) => e.name === n).id);
    expect(saved().match.subs).toEqual([{ at: 1, slot: 0, in: g }]);
    expect(saved().match.rallies.map((r) => r.serverId)).toEqual([a, g]);
    cleanup();
    await openApp();
    expect(screen.getByText("換人：庚 換 甲")).toBeTruthy();
    press("拿掉換人：庚 換 甲");
    expect(screen.queryByText("換人：庚 換 甲")).toBe(null);
    await flush(900);
    expect(saved().match.rallies.map((r) => r.serverId)).toEqual([a, a]);
    press(/^← 上一步/);
    press("結束並存檔");
    press("還沒打完，確定結束");
    await flush(900);
    expect(saved().sets[0]).toMatchObject({ us: 2, subs: [{ at: 1, slot: 0, in: g }] });
    press("打開第 1 局來改");
    expect(screen.getByText("換人：庚 換 甲")).toBeTruthy();
  });

  it("比分不對：照記分板和發球的人改，看得到改了什麼，也能退回去", async () => {
    await startSet();
    press("我們打下的");
    press("甲");
    press("直接得分");
    press("難球");
    press("先跳過，記下一球");
    press("比分不對");
    expect(button("跟現在記的一樣").disabled).toBe(true);
    press("我們多 1 分");
    press("我們發球");
    press("照這樣改");
    expect(screen.getByRole("alert").textContent).toContain("不會輪到這個人發球");
    press("乙發球");
    press("照這樣改");
    expect(score()).toBe("2：1");
    expect(status()).toBe("改好了，跟場上一樣");
    expect(screen.getByText("少記了 1 球我們得分，已經補上。")).toBeTruthy();
    press("← 不對，退回去");
    expect(score()).toBe("1：1");
    press("發球的人不對");
    press("我們多 1 分");
    press("我們發球");
    press("乙發球");
    press("照這樣改");
    press("繼續記下一球");
    press("撿到");
    expect(status()).toBe("我們得分，乙繼續發球");
    await flush(900);
    expect(saved().match).toMatchObject({ us: 3, them: 1, rot: 1, serving: true });
  });

  it("打完先核對，不一樣就去改；存好才一球一球問是誰", async () => {
    await startSet();
    press("我們打下的");
    press("先跳過，記下一球");
    press("我們打下的");
    press("先跳過，記下一球");
    for (let i = 0; i < 23; i++) press("撿到");
    expect(screen.queryByText("誰打下的？")).toBe(null);
    press("不一樣");
    press("對方多 1 分");
    press("乙發球");
    press("照這樣改");
    expect(score()).toBe("25：1");
    press("這一局打完了，去核對");
    press("一樣，存起來");
    expect(status()).toBe("第 1 局存好了");
    expect(screen.getByText("第 1 球，共 2 球")).toBeTruthy();
    press("丙");
    press("之後再點");
    press("補第 1 局是誰");
    expect(screen.getByText("有 1 球還沒點是誰")).toBeTruthy();
    press("不記得，下一球");
    press("看結果");
    expect(screen.queryByRole("button", { name: "補第 1 局是誰" })).toBe(null);
    await flush(900);
    const x = saved().sets[0];
    const c = saved().teams.find((t) => t.name === "新隊").roster.find((e) => e.name === "丙").id;
    expect(x).toMatchObject({ us: 25, them: 1 });
    expect(x.rallies.slice(0, 2).map((r) => r.who)).toEqual([c, null]);
  });
});
