// @vitest-environment happy-dom
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import { render, screen, within, fireEvent, act, cleanup } from "@testing-library/react";
import RotationBoard from "../App.jsx";
import { STORAGE_KEY, STORAGE_V } from "../data/storage.js";
import { DEFAULT_ANCHORS } from "../domain/team/anchors.js";
import { PRESETS } from "../domain/team/team.js";

const MODE = "砲中(雙)";
const NAMES = ["甲", "乙", "丙", "丁", "戊", "己"];
const VIEW_W = 1000;
const VIEW_H = 1480;

const makeSave = () => {
  const roster = NAMES.map((name, i) => ({ id: `p${i + 1}`, name, role: PRESETS[MODE][i], libero: false }));
  return {
    v: STORAGE_V, activeId: "t1", match: null, sets: [], games: [],
    teams: [{
      id: "t1", name: "測試隊", roster, court: roster.map((e) => e.id), mode: MODE, slotRot: 0,
      pri: {}, backMode: "def", tweaks: {}, liberoId: null, recvMode: "R5",
      anchors: JSON.parse(JSON.stringify(DEFAULT_ANCHORS)),
    }],
  };
};

const openMatch = async () => {
  const view = render(<RotationBoard />);
  await act(async () => { await vi.advanceTimersByTimeAsync(0); });
  press("比賽");
  return view;
};

const button = (name) => screen.getByRole("button", { name });
const press = (name) => fireEvent.click(button(name));
const pause = (ms) => act(() => { vi.advanceTimersByTime(ms); });
const startDraw = (serve, name = "練習賽") => {
  press("＋ 新增比賽");
  fireEvent.change(screen.getByLabelText(/比賽名稱/), { target: { value: name } });
  press("建立比賽");
  press("改設定或分工記");
  press("用畫的");
  press(serve === "先發球" ? "我們先發球" : "我們先接發");
  press("跟場上一樣，開始");
};
const settle = () => pause(420);
const undoButton = () => screen.getByRole("button", { name: /^← / });
const courts = () => [...document.querySelectorAll("svg")];
const status = () => {
  const info = screen.getByText(/R\d・(我方發球|對方發球)$/);
  return `${info.previousSibling.textContent} ${info.textContent.split("・").slice(-2).join(" ")}`;
};

const spotsOf = (svg) => Object.fromEntries([...svg.querySelectorAll("text")].map((t) => {
  const c = t.parentNode.querySelector("circle");
  return [t.textContent, [Number(c.getAttribute("cx")) / 100, (Number(c.getAttribute("cy")) - 30) / 100].map((n) => +n.toFixed(4))];
}));

const SHAPES = {
  circle: Array.from({ length: 17 }, (_, i) => [0.07 * Math.cos((i * Math.PI) / 8), 0.07 * Math.sin((i * Math.PI) / 8)]),
  slash: Array.from({ length: 8 }, (_, i) => [-0.07 + i * 0.02, -0.07 + i * 0.02]),
  tick: [[-0.07, 0], [-0.05, 0.02], [-0.03, 0.04], [-0.01, 0.06], [0.01, 0.03], [0.03, 0], [0.05, -0.03], [0.07, -0.06]],
};

const draw = (svg, shape, [x, y]) => {
  const pts = SHAPES[shape].map(([dx, dy]) => ({
    pointerId: 1, clientX: Math.round((x + dx) * VIEW_W), clientY: Math.round((y + dy) * 1000 + 300),
  }));
  fireEvent.pointerDown(svg, pts[0]);
  pts.slice(1).forEach((p) => fireEvent.pointerMove(svg, p));
  fireEvent.pointerUp(svg, pts[pts.length - 1]);
};

const drawOn = (name, shape, courtIdx = 0) => {
  const svg = courts()[courtIdx];
  draw(svg, shape, spotsOf(svg)[name]);
};

const markCount = (svg) => svg.querySelectorAll('g[stroke-width="1.8"]').length;
const cardOf = (title) => screen.getByText(title).parentElement;
const rowOf = (label) => within(cardOf("得分／失分怎麼來的")).getByText(label).parentElement;

beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date("2026-12-29T10:00:00+08:00"));
  window.localStorage.clear();
  window.localStorage.setItem(STORAGE_KEY, JSON.stringify(makeSave()));
  vi.spyOn(Element.prototype, "getBoundingClientRect").mockReturnValue({
    left: 0, top: 0, right: VIEW_W, bottom: VIEW_H, width: VIEW_W, height: VIEW_H, x: 0, y: 0,
  });
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  vi.useRealTimers();
});

describe("開始一場比賽", () => {
  it.each([["先發球", "發球", 0], ["先接發球", "接發", 5]])("%s：記錄畫面的站位和全圖一樣，先接發是退一格的那一輪", async (start, scene, round) => {
    await openMatch();
    press("陣容"); press("看六輪全圖");
    press(scene);
    const want = Object.fromEntries([...courts()[round].querySelectorAll("g[data-x]")].map((g) => [g.textContent, [Number(g.dataset.x), Number(g.dataset.y)].map((n) => +n.toFixed(4))]));
    expect(Object.keys(want).sort()).toEqual([...NAMES].sort());
    press("比賽");
    startDraw(start);
    expect(spotsOf(courts()[0])).toEqual(want);
  });
});

describe("用畫的換人", () => {
  it("換上來的人站原本那個位置，發球算換上來的人", async () => {
    const d = makeSave();
    d.teams[0].roster.push({ id: "p7", name: "庚", role: "", libero: false });
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(d));
    await openMatch();
    startDraw("先發球");
    const before = spotsOf(courts()[0]);
    press("換人");
    press("甲下去");
    press("庚上來");
    press("庚 換 甲");
    const after = spotsOf(courts()[0]);
    expect(after["庚"]).toEqual(before["甲"]);
    expect(after["甲"]).toBe(undefined);
    press("成功");
    expect(screen.queryByRole("button", { name: "換人" })).toBe(null);
    pause(900);
    expect(JSON.parse(window.localStorage.getItem(STORAGE_KEY)).match.serverId).toBe("p7");
  });
});

describe("上一步", () => {
  const recordFive = () => {
    const seen = [status()];
    const note = () => seen.push(status());
    press("對方發球失誤");
    note();
    press("失誤");
    note();
    press("對方發球失誤");
    note();
    press("失誤");
    note();
    drawOn("甲", "circle");
    settle();
    drawOn("乙", "tick");
    settle();
    note();
    return seen;
  };

  it("記 5 球再按上一步，比分、輪轉和發球權都退回第 4 球", async () => {
    await openMatch();
    startDraw("先接發球");
    expect(recordFive()).toEqual([
      "0:0 R1 對方發球", "1:0 R2 我方發球", "1:1 R2 對方發球",
      "2:1 R3 我方發球", "2:2 R3 對方發球", "3:2 R4 我方發球",
    ]);
    expect(undoButton().textContent).toBe("← 攻擊 ✓得分");
    fireEvent.click(undoButton());
    expect(status()).toBe("2:2 R3 對方發球");
    expect(screen.getByText("我方進攻，畫在該攻擊手身上")).toBeTruthy();
  });

  it("一直按上一步，每一球都照順序退，退到開頭就不能再按", async () => {
    await openMatch();
    startDraw("先接發球");
    const seen = recordFive();
    const back = [status()];
    while (!undoButton().disabled) {
      fireEvent.click(undoButton());
      if (back[back.length - 1] !== status()) back.push(status());
    }
    expect(back).toEqual([...seen].reverse());
    expect(undoButton().textContent).toBe("← 上一步");
  });

  it("退回以後改記別的結果，從退回的那一球接著算", async () => {
    await openMatch();
    startDraw("先接發球");
    recordFive();
    fireEvent.click(undoButton());
    drawOn("乙", "slash");
    settle();
    expect(status()).toBe("2:3 R3 對方發球");
    press("畫記分析 (1)");
    press("記錄中");
    expect(screen.getByText("共 5 球・2 得 3 失")).toBeTruthy();
  });

  it("只有正在記的一局，分析直接看得到；刪掉整局要按兩下", async () => {
    await openMatch();
    startDraw("先接發球");
    recordFive();
    press("畫記分析 (1)");
    expect(screen.getByText("共 5 球・3 得 2 失")).toBeTruthy();
    press("記分畫面");
    press("結束並存檔");
    press("還沒打完，確定結束");
    press("畫記分析 (1)");
    press("刪除");
    press("確定刪除");
    expect(screen.queryByRole("button", { name: "畫記分析 (1)" })).toBe(null);
  });
});

describe("在球場上畫記號", () => {
  const PAGE = {
    serve: "選這一球的發球結果",
    def: "對方進攻，在圖上畫記號",
    atk: "我方進攻，畫在該攻擊手身上",
    recv: "對方發球，在圖上畫記號",
  };
  const onPage = (k) => expect(screen.getByText(PAGE[k])).toBeTruthy();

  it("接發畫圈：先顯示接起，記號停一下才進到攻擊", async () => {
    await openMatch();
    startDraw("先接發球");
    drawOn("甲", "circle");
    expect(screen.getByText("○ 接起", { selector: "span" })).toBeTruthy();
    expect(markCount(courts()[0])).toBe(1);
    pause(419);
    onPage("recv");
    pause(1);
    onPage("atk");
    expect(status()).toBe("0:0 R1 對方發球");
  });

  it("接發畫斜線：對方得分，留在接發", async () => {
    await openMatch();
    startDraw("先接發球");
    drawOn("甲", "slash");
    expect(screen.getByText("✕ 失誤", { selector: "span" })).toBeTruthy();
    settle();
    onPage("recv");
    expect(status()).toBe("0:1 R1 對方發球");
  });

  it.each([
    ["circle", "def", "0:0 R1 對方發球"],
    ["tick", "serve", "1:0 R2 我方發球"],
    ["slash", "recv", "0:1 R1 對方發球"],
  ])("攻擊畫 %s：到 %s，比分輪轉是 %s", async (shape, page, want) => {
    await openMatch();
    startDraw("先接發球");
    drawOn("甲", "circle");
    settle();
    drawOn("乙", shape);
    settle();
    onPage(page);
    expect(status()).toBe(want);
  });

  it("攻擊的記號沒畫在球員身上：提醒，而且不記", async () => {
    await openMatch();
    startDraw("先接發球");
    drawOn("甲", "circle");
    settle();
    draw(courts()[0], "circle", [0.5, 0.9]);
    expect(screen.getByText("記號要畫在球員身上")).toBeTruthy();
    settle();
    onPage("atk");
    expect(undoButton().textContent).toBe("← 接發 ○接起");
  });

  it("接發頁打勾，看不出是什麼：可以按下面的按鈕指定", async () => {
    await openMatch();
    startDraw("先接發球");
    expect(button("○ 接起").disabled).toBe(true);
    drawOn("甲", "tick");
    expect(screen.getByText("看不出畫的是什麼，按下面的按鈕指定")).toBeTruthy();
    settle();
    onPage("recv");
    press("○ 接起");
    settle();
    onPage("atk");
  });

  it("防守碰到網子畫圈：算攔網 touch，留在防守", async () => {
    await openMatch();
    startDraw("先發球");
    press("成功");
    draw(courts()[1], "circle", [0.5, 0.05]);
    expect(screen.getByText("○ 攔網 touch")).toBeTruthy();
    settle();
    onPage("def");
    expect(screen.getByText("已攔到 1 次")).toBeTruthy();
    expect(status()).toBe("0:0 R1 我方發球");
  });

  it("防守碰到網子打勾：算攔網得分", async () => {
    await openMatch();
    startDraw("先發球");
    press("成功");
    draw(courts()[1], "tick", [0.5, 0.05]);
    expect(screen.getByText("✓ 攔網得分")).toBeTruthy();
    settle();
    onPage("serve");
    expect(status()).toBe("1:0 R1 我方發球");
  });
});

describe("看統計", () => {
  const recordSet = () => {
    startDraw("先接發球");
    drawOn("甲", "circle");
    settle();
    drawOn("乙", "tick");
    settle();
    press("成功");
    drawOn("丙", "slash", 0);
    settle();
    drawOn("丁", "slash");
    settle();
    press("對方發球失誤");
    press("失誤");
  };

  const openReport = async () => {
    await openMatch();
    recordSet();
    expect(status()).toBe("2:3 R3 對方發球");
    press("結束並存檔");
    press("還沒打完，確定結束");
    press("畫記分析 (1)");
  };

  it("結束並存檔以後，戰報的總數、得失分原因都跟記的一樣", async () => {
    await openReport();
    expect(screen.getByText("共 5 球・2 得 3 失")).toBeTruthy();
    const causes = Object.fromEntries(
      ["Ace", "對方失誤", "攻擊得分", "攔網得分", "發球失誤", "接發失誤", "防守失誤", "攻擊失誤"]
        .map((l) => [l, rowOf(l).textContent.replace(l, "")]),
    );
    expect(causes).toEqual({
      Ace: "0（0%）", 對方失誤: "1（50%）", 攻擊得分: "1（50%）", 攔網得分: "0（0%）",
      發球失誤: "1（33%）", 接發失誤: "1（33%）", 防守失誤: "1（33%）", 攻擊失誤: "0（0%）",
    });
  });

  it("每一輪的球數和贏球數，加起來等於總數", async () => {
    await openReport();
    const cells = [...cardOf("每一輪的表現").textContent.matchAll(/贏 (\d+) \/ (\d+) 球/g)];
    const sum = (i) => cells.reduce((a, m) => a + Number(m[i]), 0);
    expect([sum(1), sum(2)]).toEqual([2, 5]);
  });

  it("點原因看得到是誰，攻擊表現看得到每個人", async () => {
    await openReport();
    fireEvent.click(rowOf("接發失誤"));
    expect(rowOf("接發失誤").parentElement.textContent).toContain("丁");
    fireEvent.click(rowOf("防守失誤"));
    expect(rowOf("防守失誤").parentElement.textContent).toContain("丙");
    fireEvent.click(screen.getByText("攻擊表現"));
    expect(screen.getByText("得分率 100%")).toBeTruthy();
    expect(screen.getByText("乙", { selector: "span" }).parentElement.textContent).toContain("1/1");
  });

  it("對方攻擊方向和落點圖，記在畫的那一張圖", async () => {
    await openReport();
    expect(cardOf("對方攻擊方向").textContent).toBe("對方攻擊方向副攻接起 0/1中間接起 0/0大砲接起 0/0");
    expect(courts().map(markCount)).toEqual([1, 0, 0]);
    press("接發");
    expect(courts().map(markCount)).toEqual([2]);
    expect(screen.getByText("共 2 個記號")).toBeTruthy();
  });

  it("逐球回顧點一球，看得到那一球畫的記號", async () => {
    await openReport();
    const before = courts().length;
    const review = within(cardOf("逐球回顧"));
    fireEvent.click(review.getByText("2 記號"));
    const opened = courts().slice(before);
    expect(opened.map((s) => s.previousSibling.textContent)).toEqual(["接發", "攻擊"]);
    expect(opened.map(markCount)).toEqual([1, 1]);
    fireEvent.click(review.getByText("發球失誤"));
    expect(review.getByText("這一球沒有畫記號")).toBeTruthy();
  });

  it("重新打開，那一局的統計還在", async () => {
    await openReport();
    await act(async () => { await vi.advanceTimersByTimeAsync(900); });
    cleanup();
    await openMatch();
    press("畫記分析 (1)");
    expect(screen.getByText("共 5 球・2 得 3 失")).toBeTruthy();
    expect(button(/練習賽/)).toBeTruthy();
  });
});
