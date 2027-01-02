import { readdirSync, readFileSync } from "node:fs";
import { expect, it } from "vitest";
import { WHATS, whatText } from "../domain/practice/jobs.js";

const OLD = ["每一球都記", "記每一球", "全部都記", "只記接發", "只記發球", "只記攻擊", "只記攔網", "記得分", "只記${"];
const files = readdirSync("src", { recursive: true }).map(String).filter((f) => /\.jsx?$/.test(f) && !f.includes("__tests__"));

it("記錄的名稱只有一種叫法", () => {
  expect([...WHATS.map(([k]) => k), "serve"].map(whatText)).toEqual(["記分", "只記比分", "記接發", "記攻擊", "記攔網", "記發球"]);
  expect(files.length).toBeGreaterThan(50);
  expect(files.flatMap((f) => OLD.filter((w) => readFileSync(`src/${f}`, "utf8").includes(w)).map((w) => `${f}：${w}`))).toEqual([]);
});
