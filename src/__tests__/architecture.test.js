import { describe, it, expect } from "vitest";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join, dirname, resolve, relative } from "node:path";

const SRC = resolve("src");
const walk = (dir) => readdirSync(dir).flatMap((n) => {
  const p = join(dir, n);
  if (statSync(p).isDirectory()) return n === "__tests__" ? [] : walk(p);
  return /\.(js|jsx)$/.test(n) ? [p] : [];
});
const rel = (p) => relative(SRC, p).split("\\").join("/");
const FILES = walk(SRC).map(rel);

const importsOf = (file) => {
  const code = readFileSync(join(SRC, file), "utf8");
  const specs = [...code.matchAll(/(?:^|\n)\s*(?:import|export)\s[^;]*?from\s+["']([^"']+)["']|import\s*\(\s*["']([^"']+)["']\s*\)/g)]
    .map((m) => m[1] || m[2]);
  return specs.filter((s) => s.startsWith(".")).map((s) => rel(resolve(dirname(join(SRC, file)), s)));
};

const inside = (target, folder) => target.startsWith(folder);
const RULES = [
  { name: "domain/team/ 只能 import foundation/ 與 domain/team/", from: "domain/team/", allow: ["foundation/", "domain/team/"] },
  { name: "domain/rotation/ 只能 import foundation/、domain/team/ 與 domain/rotation/", from: "domain/rotation/", allow: ["foundation/", "domain/team/", "domain/rotation/"] },
  { name: "domain/match/ 只能 import foundation/、domain/team/ 與 domain/match/", from: "domain/match/", allow: ["foundation/", "domain/team/", "domain/match/"] },
  { name: "domain/practice/ 只能 import foundation/、domain/team/ 與 domain/practice/", from: "domain/practice/", allow: ["foundation/", "domain/team/", "domain/practice/"] },
  { name: "data/ 只能 import foundation/ 與 domain/", from: "data/", allow: ["foundation/", "domain/", "data/"] },
  { name: "foundation/ 不能 import 任何專案內的檔案", from: "foundation/", allow: ["foundation/"] },
];

describe("架構：依賴方向", () => {
  it("找得到各資料夾的檔案", () => {
    ["domain/team/", "domain/rotation/", "domain/match/", "data/", "foundation/", "ui/"].forEach((d) => {
      expect(FILES.some((f) => f.startsWith(d))).toBe(true);
    });
  });

  RULES.forEach(({ name, from, allow }) => {
    it(name, () => {
      const bad = FILES.filter((f) => f.startsWith(from))
        .flatMap((f) => importsOf(f).filter((t) => !allow.some((a) => inside(t, a))).map((t) => `${f} → ${t}`));
      expect(bad).toEqual([]);
    });
  });

  it("domain/ 與 data/ 都不能 import ui/ 或 App.jsx", () => {
    const bad = FILES.filter((f) => f.startsWith("domain/") || f.startsWith("data/"))
      .flatMap((f) => importsOf(f).filter((t) => inside(t, "ui/") || t === "App.jsx").map((t) => `${f} → ${t}`));
    expect(bad).toEqual([]);
  });

  it("import 解析器真的讀得到依賴", () => {
    expect(importsOf("domain/rotation/rotation.js")).toContain("domain/team/team.js");
    expect(importsOf("App.jsx")).toContain("ui/components/Court.jsx");
  });
});
