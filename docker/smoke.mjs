import assert from "node:assert/strict";
import { DEFAULT_TEAMS } from "../src/domain/team/team.js";

const base = `http://127.0.0.1:${process.env.WEB_PORT || 8080}`;
const url = `${base}/api/save`;
const put = (body, headers = {}) =>
  fetch(url, { method: "PUT", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });

const rally = (i) => ({
  rot: i % 6, serving: true, serverId: "g1", serveCount: 1, won: true, end: "atkPoint", at: 1000 + i,
  touched: 1, touchers: [null], blockBy: null, atkSkip: 0,
  marks: [{ kind: "v", x: 0.123, y: 0.456, dir: "L", src: "atk", playerId: "g2", dist: 0.05 }],
});
const set = (n) => ({
  at: n, teamId: "t-giants", teamName: "示範隊", name: `第 ${n} 局`, us: 25, them: 0,
  rallies: Array.from({ length: 25 }, (_, i) => rally(i)), startedAt: n, endedAt: n + 1, names: { g1: "甲" },
});
const save = { v: 18, teams: DEFAULT_TEAMS, activeId: "t-giants", match: null, sets: [set(1), set(2)] };

const page = await fetch(base);
assert.equal(page.status, 200);
assert.match(await page.text(), /<div id="root">/);

const first = await put(save, { "If-None-Match": "*" });
assert.notEqual(first.status, 412, "資料庫裡已經有存檔，為了不蓋掉資料，不執行這個測試");
assert.equal(first.status, 204);
assert.deepEqual(await (await fetch(url)).json(), JSON.parse(JSON.stringify(save)));

const next = {
  ...save,
  teams: [{ ...save.teams[0], name: "改名" }],
  sets: [set(2), set(3)],
  match: { name: "記錄中", startedAt: 5, us: 1, them: 0, rallies: [rally(0)], rot: 0, serving: true, marks: [], court: [] },
};
assert.equal((await put(next)).status, 204);
assert.deepEqual(await (await fetch(url)).json(), JSON.parse(JSON.stringify(next)));

assert.equal((await put({ ...save, v: 17 })).status, 409);
assert.equal((await put({ hello: 1 })).status, 400);
assert.equal((await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: "{" })).status, 400);
assert.deepEqual(await (await fetch(url)).json(), JSON.parse(JSON.stringify(next)));

console.log("前端、後端、MySQL 都正常，存進去和讀出來的內容一樣");
