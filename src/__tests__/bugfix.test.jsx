import { describe, it, expect } from "vitest";
import { renderToStaticMarkup } from "react-dom/server";
import { C } from "../foundation/constants.js";
import { Court } from "../ui/components/Court.jsx";
import { CourtEditor } from "../ui/components/CourtEditor.jsx";
import RotationBoard from "../App.jsx";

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

describe("bug 2：位置錯誤警告要跟著微調即時更新", () => {
  it("issues 的計算沒有漏掉任何依賴（ESLint exhaustive-deps）", async () => {
    const { ESLint } = await import("eslint");
    const { readFileSync } = await import("node:fs");
    const file = "src/App.jsx";
    const lines = readFileSync(file, "utf8").split(/\r?\n/);
    const start = lines.findIndex((l) => l.includes("const issues ="));
    expect(start).toBeGreaterThanOrEqual(0);
    const end = lines.findIndex((l, i) => i > start && /^ {2}\}/.test(l));
    const [res] = await new ESLint().lintFiles([file]);
    const hits = res.messages.filter((m) => m.ruleId === "react-hooks/exhaustive-deps" && m.line >= start + 1 && m.line <= end + 1);
    expect(hits.map((m) => m.message)).toEqual([]);
  }, 60000);
});

describe("bug 3：選團隊畫面的說明文字", () => {
  it("說明定點是每隊一份，不再寫全部團隊共用", () => {
    const html = renderToStaticMarkup(<RotationBoard />);
    expect(html).toContain("第一次用：打上隊名，按「＋ 建立隊伍」。已經有隊伍的，按「進入」。點兩下隊伍名稱可改名。");
    expect(html).not.toContain("全部團隊共用");
  });
});

describe("bug 4：網頁圖示", () => {
  it("index.html 的 icon 指向 public 裡實際存在的 SVG 檔", async () => {
    const { readFileSync, existsSync } = await import("node:fs");
    const html = readFileSync("index.html", "utf8");
    const m = html.match(/<link[^>]*rel="icon"[^>]*href="\/([^"]+)"/);
    expect(m).not.toBeNull();
    const file = `public/${m[1]}`;
    expect(existsSync(file)).toBe(true);
    const svg = readFileSync(file, "utf8").trim();
    expect(svg.startsWith("<svg")).toBe(true);
    expect(svg.endsWith("</svg>")).toBe(true);
  });
});

describe("bug 5：lint", () => {
  it("整個專案沒有任何 lint error", async () => {
    const { ESLint } = await import("eslint");
    const results = await new ESLint().lintFiles(["."]);
    const errors = results.flatMap((r) => r.messages.filter((m) => m.severity === 2).map((m) => `${r.filePath}:${m.line} ${m.ruleId}`));
    expect(errors).toEqual([]);
  }, 60000);
});
