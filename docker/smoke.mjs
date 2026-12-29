import assert from "node:assert/strict";
import { DEFAULT_TEAMS } from "../src/domain/team/team.js";

const base = `http://127.0.0.1:${process.env.WEB_PORT || 8080}`;
const url = `${base}/api/save`;
const put = (body, headers = {}) =>
  fetch(url, { method: "PUT", headers: { "Content-Type": "application/json", ...headers }, body: JSON.stringify(body) });

const rally = (i) => ({
  rot: i % 6, serving: true, serverId: "g1", serveCount: 1, won: true, end: "usKill", who: i % 2 ? "d1" : null, ...(i % 3 ? { first: "good", firstBy: "d2" } : {}), clip: "abcdefghijk", sec: 12.3 + i, at: 1000 + i,
  touched: 1, touchers: [null], blockBy: null, atkSkip: 0,
  marks: [{ kind: "v", x: 0.123, y: 0.456, dir: "L", src: "atk", playerId: "g2", dist: 0.05 }],
});
const set = (n) => ({
  at: n, gameId: "gm1", setNo: n, input: "quick", video: "https://youtu.be/abcdefghijk", target: 25, teamId: "t-demo", teamName: "示範隊", name: `第 ${n} 局`, us: 25, them: 0,
  rallies: Array.from({ length: 25 }, (_, i) => rally(i)), startedAt: n, endedAt: n + 1, names: { g1: "甲" },
  court: ["g1", "g2", "d1", "d2", "g3", "g4"], libs: [2, 5], liberoId: "g5", subs: [{ at: 3, slot: 0, in: "g6" }],
});
const game = { id: "gm1", teamId: "t-demo", name: "系際盃", date: "2026-12-29", opponent: "", kind: "", bestOf: 3, video: "https://youtu.be/abcdefghijk" };
const save = { v: 19, teams: [{ ...DEFAULT_TEAMS[0], pickLimit: 15, roster: DEFAULT_TEAMS[0].roster.map((e, i) => (i ? e : { ...e, number: 7, height: 170.5, reach: 265, jump: 190, flex: -3.5, sprint: 15.2, steps: 2, note: "最近發球變穩了", ability: { rcv: 3, iq: 1 } })) }], activeId: "t-demo", match: null, sets: [set(1), set(2)], games: [game] };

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
  games: [{ ...game, name: "改名" }, { ...game, id: "gm2", opponent: "資管系" }],
  match: { gameId: "gm2", setNo: 1, input: "quick", video: "https://youtu.be/abcdefghijk", target: 25, teamId: "t-demo", name: "記錄中", startedAt: 5, us: 1, them: 0, rallies: [rally(0)], rot: 0, serving: true, marks: [], court: [] },
};
const tag = first.headers.get("ETag");
assert.equal((await fetch(url)).headers.get("ETag"), tag);
const second = await put(next, { "If-Match": tag });
assert.equal(second.status, 204);
assert.notEqual(second.headers.get("ETag"), tag);
assert.equal((await put(save, { "If-Match": tag })).status, 412);
assert.deepEqual(await (await fetch(url)).json(), JSON.parse(JSON.stringify(next)));

assert.equal((await put({ ...save, v: 18 })).status, 409);
assert.equal((await put({ hello: 1 })).status, 400);
assert.equal((await fetch(url, { method: "PUT", headers: { "Content-Type": "application/json" }, body: "{" })).status, 400);
assert.deepEqual(await (await fetch(url)).json(), JSON.parse(JSON.stringify(next)));

console.log("前端、後端、MySQL 都正常，存進去和讀出來的內容一樣");
