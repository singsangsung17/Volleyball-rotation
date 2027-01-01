// @vitest-environment happy-dom
import process from "node:process";
import { Buffer } from "node:buffer";
import http from "node:http";
import { describe, it, expect, beforeAll, afterAll } from "vitest";
import { createShare, freshLive } from "../data/share.js";
import { putTeams, putSets, putGames } from "../data/shareItems.js";
import { newTeam, newPlayer } from "../domain/team/team.js";
import { createShareApp } from "../../server/src/shareApp.js";
import { ShareService } from "../../server/src/share.js";
import { openShareDb, settingsFrom } from "../../server/src/shareDb.js";

const URL_DB = process.env.SHARE_TEST_URL;
const CODE = "test-code-0123456789";

const open = (port) => (path, { method, headers, body }) => new Promise((done, fail) => {
  const req = http.request({ host: "127.0.0.1", port, path, method, headers: { ...headers, ...(body ? { "Content-Length": Buffer.byteLength(body) } : {}) } }, (res) => {
    let text = "";
    res.setEncoding("utf8");
    res.on("data", (d) => { text += d; });
    res.on("end", () => done({ ok: res.statusCode < 300, status: res.statusCode, json: async () => JSON.parse(text) }));
  });
  req.on("error", fail);
  req.end(body);
});

const device = (net) => {
  const local = {};
  const storage = () => ({ getItem: (k) => local[k] ?? null, setItem: (k, v) => { local[k] = v; }, removeItem: (k) => { delete local[k]; } });
  const d = { state: { teams: [], activeId: null, match: null, sets: [], games: [] }, online: true };
  d.share = createShare({ storage, every: 1e8, soon: 1e8, fetcher: (...a) => (d.online ? net(...a) : Promise.reject(new Error("offline"))) });
  const host = {
    read: () => d.state,
    save: async () => d.state,
    put: (items, w) => {
      d.state = { ...d.state, teams: putTeams(d.state.teams, items, w), games: putGames(d.state.games, items, w), sets: putSets(d.state.sets, items, w) };
      d.share.note(d.state);
    },
  };
  d.share.connect(host);
  d.set = async (patch) => { d.state = { ...d.state, ...patch }; d.share.note(d.state); await d.share.go(); };
  d.set2 = (patch) => { d.state = { ...d.state, ...patch }; d.share.note(d.state); };
  d.local = local;
  return d;
};
const oneSet = (at, us) => ({ gameId: "g1", setNo: 1, startedAt: at, teamId: TEAM.id, us, them: 20, rallies: [{ won: true, at }], names: {} });
const TEAM = {
  ...newTeam("測試隊"), id: `t-${process.pid}-${Date.now()}`, court: ["p1", null, null, null, null, null],
  roster: [newPlayer({ id: "p1", name: "甲", height: 170, note: "秘密一" }), newPlayer({ id: "p2", name: "乙", height: 165, note: "秘密二" })],
};
const GAME = { id: "g1", teamId: TEAM.id, name: "系際盃", date: "2026-12-29", opponent: "", kind: "", bestOf: 3 };

describe.skipIf(!URL_DB)("大家一起更新（真的資料庫）", () => {
  let server, db, net, cap, a, b;
  const links = {};
  beforeAll(async () => {
    db = openShareDb(settingsFrom({ DATABASE_URL: URL_DB, DB_TLS: "off" }));
    server = http.createServer(createShareApp(new ShareService(db.pool, { code: CODE, prepare: db.prepare })));
    await new Promise((r) => server.listen(0, "127.0.0.1", r));
    net = open(server.address().port);
    cap = device(net);
    a = device(net);
    b = device(net);
    cap.state = { ...cap.state, teams: [TEAM], games: [GAME], sets: [oneSet(1, 25)] };
  }, 60000);
  afterAll(async () => { server?.close(); await db?.pool.end(); });

  it("開通碼不對就不能開始；對了才建立", async () => {
    expect((await cap.share.start({ code: "wrong-code-0123456", name: "管理員", team: TEAM })).status).toBe(403);
    expect((await cap.share.start({ code: CODE, name: "管理員", team: { id: TEAM.id, name: TEAM.name } })).ok).toBe(true);
    expect(cap.share.get().me.role).toBe("captain");
    expect((await a.share.start({ code: CODE, name: "別人", team: { id: TEAM.id, name: "x" } })).status).toBe(409);
  }, 60000);

  it("隊友用連結加入，看得到名單和比賽，看不到別人的身體數值", async () => {
    links.a = (await cap.share.invite({ name: "甲", role: "member", playerId: "p1" })).data;
    links.b = (await cap.share.invite({ name: "乙", role: "member", playerId: "p2" })).data;
    links.c = (await cap.share.invite({ name: "教練", role: "coach" })).data;
    expect((await cap.share.invite({ name: "甲", role: "member", playerId: "p1" })).status).toBe(409);
    expect((await a.share.who(links.a.token)).data.me.joined).toBe(false);
    expect((await a.share.join(links.a.token)).ok).toBe(true);
    expect((await a.share.who(links.a.token)).data.me.joined).toBe(true);
    await b.share.join(links.b.token);
    const coach = device(net);
    await coach.share.join(links.c.token);
    expect(a.state.teams[0].roster).toMatchObject([{ name: "甲", height: 170, note: "秘密一" }, { name: "乙" }]);
    expect(JSON.stringify(a.state) + JSON.stringify(a.local)).not.toContain("秘密二");
    expect(JSON.stringify(b.state)).not.toContain("秘密一");
    expect(JSON.stringify(coach.state)).toContain("秘密一");
    expect(a.state.sets).toHaveLength(1);
    expect(a.state.teams[0].court[0]).toBe("p1");
    expect(a.share.get().own).toBe(false);
  });

  it("請假：自己填的管理員看得到，同學收不到；草稿只有管理員和教練收得到", async () => {
    const team = (d) => d.state.teams.find((t) => t.id === TEAM.id);
    const put = (d, practice) => d.set({ teams: d.state.teams.map((t) => (t.id === TEAM.id ? { ...t, practice } : t)) });
    await put(cap, { plan: { week: [2], extra: [], off: [] }, days: { "2027-01-05": { note: "草稿" } } });
    await a.share.go();
    expect(team(a).practice).toEqual({ plan: { week: [2], extra: [], off: [] } });
    await put(a, { ...team(a).practice, leaves: { p1: { dates: { "2027-01-05": { name: "甲" } } }, p2: { dates: { "2027-01-05": { name: "冒充" } } } } });
    await cap.share.go();
    await b.share.go();
    expect(team(cap).practice.leaves).toEqual({ p1: { dates: { "2027-01-05": { name: "甲" } } } });
    expect(team(cap).practice.days["2027-01-05"].note).toBe("草稿");
    expect(JSON.stringify(b.state) + JSON.stringify(b.local)).not.toContain("2027-01-05");
  });

  it("兩個管理員同時改同一天的不同項目，兩邊都留著，各自署名；以前整份存的也搬得過來", async () => {
    const D = "2027-01-07";
    const sq = (...ids) => ({ ids, lineup: { court: ids }, note: "" });
    const team = (d) => d.state.teams.find((t) => t.id === TEAM.id);
    const day = (d) => team(d).practice.days[D];
    const edit = (d, fn) => d.set2({ teams: d.state.teams.map((t) => (t.id === TEAM.id ? { ...t, practice: { ...t.practice, days: { ...t.practice.days, [D]: fn(t.practice.days[D]) } } } : t)) });
    const old = (body) => net("/api/share/sync", { method: "POST", headers: { Authorization: `Bearer ${JSON.parse(cap.local["volley-squad-share"]).token}`, "Content-Type": "application/json" }, body: JSON.stringify({ v: 2, seq: 0, changes: [{ kind: "day", id: D, body }] }) }).then((r) => r.json());
    await old({ teams: [sq("p1"), sq("p2")], record: {}, drills: [{ name: "對牆", note: "" }] });
    const link = (await cap.share.invite({ name: "小琪", role: "captain" })).data;
    const two = device(net);
    await two.share.join(link.token);
    await two.share.go();
    await cap.share.go();
    expect(day(cap).teams.map((t) => t.ids)).toEqual([["p1"], ["p2"]]);
    const name = (k) => { const { meta, people } = cap.share.get(); return people.find((p) => p.id === meta[`day:${k}@${D}`].editor).name; };
    expect(["squad1", "squad2", "drills"].map(name)).toEqual(["管理員", "管理員", "管理員"]);
    edit(cap, (x) => ({ ...x, teams: [sq("p1", "p2"), x.teams[1]] }));
    edit(two, (x) => ({ ...x, teams: [x.teams[0], sq("p2", "p1")], drills: [...x.drills, { name: "發球", note: "" }] }));
    await Promise.all([cap.share.go(), two.share.go()]);
    await Promise.all([cap.share.go(), two.share.go()]);
    [cap, two].forEach((d) => {
      expect(day(d).teams.map((t) => t.ids)).toEqual([["p1", "p2"], ["p2", "p1"]]);
      expect(day(d).drills.map((x) => x.name)).toEqual(["對牆", "發球"]);
    });
    expect(["squad1", "squad2", "drills"].map(name)).toEqual(["管理員", "小琪", "小琪"]);
    const res = await old({ teams: [], record: {} });
    expect(res.rejected.map((x) => x.id)).toEqual([D]);
    await cap.share.go();
    expect(day(cap).teams).toHaveLength(2);
    await cap.share.revoke(link.id);
  });

  it("兩個人記同一局，兩份都留，各自署名", async () => {
    a.set2({ sets: [...a.state.sets, oneSet(100, 21)] });
    b.set2({ sets: [...b.state.sets, oneSet(200, 22)] });
    await Promise.all([a.share.go(), b.share.go()]);
    await Promise.all([a.share.go(), b.share.go(), cap.share.go()]);
    [cap, a, b].forEach((d) => expect(d.state.sets.map((x) => x.us).sort()).toEqual([21, 22, 25]));
    const { meta, people } = cap.share.get();
    const by = (k) => people.find((p) => p.id === meta[k].by).name;
    expect([by("set:g1|1"), by("set:g1|100"), by("set:g1|200")]).toEqual(["管理員", "甲", "乙"]);
  });

  it("隊員可以幫別人記的球標星星，大家都看得到，署名不變", async () => {
    const mark = (d, on) => d.set2({ sets: d.state.sets.map((x) => (x.us === 25 ? { ...x, rallies: x.rallies.map((ra, i) => { const next = { ...ra, star: true }; if (i || !on) delete next.star; return next; }) } : x)) });
    const star = (d) => !!d.state.sets.find((x) => x.us === 25).rallies[0].star;
    const sign = () => { const { by, editor, at } = cap.share.get().meta["set:g1|1"]; return { by, editor, at }; };
    const before = sign();
    mark(a, true);
    await a.share.go();
    await Promise.all([cap.share.go(), b.share.go()]);
    expect([a, b, cap].map(star)).toEqual([true, true, true]);
    expect(sign()).toEqual(before);
    mark(a, false);
    await a.share.go();
    await Promise.all([cap.share.go(), b.share.go()]);
    expect([a, b, cap].map(star)).toEqual([false, false, false]);
  });

  it("隊員改不了別人記的，會變回原本的；管理員可以改，舊的留一份", async () => {
    expect(b.share.mayEdit("set", "g1|100")).toBe(false);
    await b.set({ sets: b.state.sets.map((x) => (x.startedAt === 100 ? { ...x, us: 99 } : x)) });
    expect(b.state.sets.find((x) => x.startedAt === 100).us).toBe(21);
    await b.set({ sets: b.state.sets.filter((x) => x.startedAt !== 1) });
    expect(b.state.sets).toHaveLength(3);
    await cap.set({ sets: cap.state.sets.map((x) => (x.startedAt === 100 ? { ...x, us: 23 } : x)) });
    await a.share.go();
    expect(a.state.sets.find((x) => x.startedAt === 100).us).toBe(23);
    const m = a.share.get().meta["set:g1|100"];
    expect(m.by).not.toBe(m.editor);
    const [rows] = await db.pool.query("SELECT body FROM shared_history WHERE team_id = ? AND item_id = 'g1|100'", [TEAM.id]);
    expect(rows).toHaveLength(1);
  });

  it("斷線時照樣記，連上補存；重送不會變兩份", async () => {
    a.online = false;
    await a.set({ sets: [...a.state.sets, oneSet(300, 26)] });
    expect(a.share.get().status).toBe("offline");
    a.online = true;
    await a.share.go();
    await a.share.go();
    await b.share.go();
    expect(b.state.sets.filter((x) => x.startedAt === 300)).toHaveLength(1);
  });

  it("隊員自己排的不影響別人，管理員改了也不會蓋掉，可以換回來", async () => {
    const mine = { ...a.state.teams[0], court: ["p2", "p1", null, null, null, null] };
    await a.set({ teams: [mine] });
    expect(a.share.get().own).toBe(true);
    await cap.set({ teams: [{ ...cap.state.teams[0], court: [null, "p2", null, null, null, null] }] });
    await Promise.all([a.share.go(), b.share.go()]);
    expect(a.state.teams[0].court[0]).toBe("p2");
    expect(b.state.teams[0].court[1]).toBe("p2");
    a.share.useOfficial();
    expect(a.state.teams[0].court).toEqual([null, "p2", null, null, null, null]);
    expect(a.share.get().own).toBe(false);
  });

  it("看得到誰正在記；記完就不顯示", async () => {
    await a.set({ match: { gameId: "g1", setNo: 2, name: "系際盃", teamId: TEAM.id, startedAt: 400, us: 3, them: 2, rallies: [] } });
    await b.share.go();
    expect(freshLive(b.share.get())).toMatchObject([{ who: "甲", us: 3, setNo: 2 }]);
    await a.set({ match: null });
    await b.share.go();
    expect(freshLive(b.share.get())).toEqual([]);
  });

  it("記到一半交給別人記：對方接得下去，存好署名是接的人；還沒人接可以拿回來", async () => {
    const m = { gameId: "g1", setNo: 3, name: "系際盃", teamId: TEAM.id, startedAt: 700, us: 1, them: 0, court: ["p1"], subs: [{ at: 1, slot: 0, in: "p2" }], libs: [0], rallies: [{ won: true, at: 1 }] };
    await a.set({ match: m });
    expect(await a.share.hand(m)).toBe(true);
    await a.set({ match: null });
    await b.share.go();
    expect(freshLive(b.share.get())).toMatchObject([{ who: "甲", us: 1, setNo: 3 }]);
    const back = a.share.takeBack();
    expect(back).toEqual(m);
    await a.set({ match: back });
    const id = a.share.get().me.id;
    expect(await b.share.grab(id)).toBe(null);
    expect(await a.share.hand(m)).toBe(true);
    await a.set({ match: null });
    const got = await b.share.grab(id);
    expect(got).toEqual(m);
    await b.set({ match: got });
    await a.share.go();
    expect(a.share.get().hand).toBe(null);
    await a.share.go();
    await b.share.go();
    expect(freshLive(a.share.get())).toMatchObject([{ who: "乙", us: 1 }]);
    expect(freshLive(b.share.get())).toEqual([]);
    await b.set({ match: null, sets: [...b.state.sets, { ...got, us: 2 }] });
    await a.share.go();
    expect(a.state.sets.filter((x) => x.startedAt === 700)).toMatchObject([{ us: 2, subs: m.subs, libs: [0] }]);
    const { meta, people } = a.share.get();
    expect(people.find((p) => p.id === meta["set:g1|700"].by).name).toBe("乙");
    a.online = false;
    expect(await a.share.hand({ ...m, startedAt: 800 })).toBe(false);
    expect(a.share.get().hand).toBe(null);
    a.online = true;
    await a.share.go();
    await cap.share.go();
    await cap.set({ sets: cap.state.sets.filter((x) => x.startedAt !== 700) });
    await Promise.all([a.share.go(), b.share.go()]);
  });

  it("匯入舊備份或重新加入，不會刪掉大家的資料", async () => {
    cap.share.reset();
    await cap.set({ sets: [] });
    expect(cap.state.sets).toHaveLength(4);
    await b.share.go();
    expect(b.state.sets).toHaveLength(4);
  });

  it("隊員不能管連結；作廢後就看不到新的", async () => {
    expect((await a.share.invite({ name: "壞人", role: "captain" })).status).toBe(403);
    expect((await a.share.revoke(links.b.id)).status).toBe(403);
    const old = links.b.token;
    const next = await cap.share.relink(links.b.id);
    expect((await b.share.who(old)).status).toBe(401);
    expect((await b.share.who(next.data.token)).data.me.joined).toBe(false);
    expect((await b.share.join(next.data.token)).ok).toBe(true);
    await cap.share.revoke(links.b.id);
    await cap.set({ sets: [...cap.state.sets, oneSet(500, 27)] });
    await b.share.go();
    expect(b.share.get().status).toBe("revoked");
    expect(b.state.sets.some((x) => x.startedAt === 500)).toBe(false);
  });

  it("球員的連結加管理權：看得到大家的、改得了名單，原本的資料不會被洗掉；拿掉以後又是隊員", async () => {
    const bodies = () => db.pool.query("SELECT item_id, body FROM shared_item WHERE team_id = ? AND kind = 'body' ORDER BY item_id", [TEAM.id]).then(([r]) => JSON.stringify(r));
    const before = await bodies();
    expect((await a.share.setMember(links.a.id, { role: "captain" })).status).toBe(403);
    expect(JSON.stringify(a.state)).not.toContain("秘密二");
    expect((await cap.share.setMember(links.a.id, { role: "captain" })).ok).toBe(true);
    const old = await net("/api/share/sync", { method: "POST", headers: { "Content-Type": "application/json", Authorization: `Bearer ${links.a.token}` }, body: JSON.stringify({ seq: 0, changes: [] }) });
    expect((await old.json()).me.role).toBe("member");
    await a.share.go();
    expect(a.share.get().me).toMatchObject({ role: "captain", playerId: "p1" });
    expect(JSON.stringify(a.state)).toContain("秘密二");
    await a.share.go();
    expect(await bodies()).toBe(before);
    await a.set({ teams: a.state.teams.map((t) => ({ ...t, roster: t.roster.map((e) => (e.id === "p2" ? { ...e, name: "乙乙" } : e)) })) });
    await cap.share.go();
    expect(cap.state.teams[0].roster.find((e) => e.id === "p2").name).toBe("乙乙");
    expect((await a.share.setMember(links.a.id, { role: "member" })).status).toBe(400);
    expect((await cap.share.setMember(cap.share.get().me.id, { playerId: "p1" })).status).toBe(409);
    expect((await cap.share.setMember(cap.share.get().me.id, { playerId: "p2" })).ok).toBe(true);
    expect(cap.share.get().me).toMatchObject({ role: "captain", playerId: "p2" });
    await cap.share.setMember(links.a.id, { role: "member" });
    await a.share.go();
    expect(a.share.get().me.role).toBe("member");
    await a.set({ teams: a.state.teams.map((t) => ({ ...t, roster: t.roster.map((e) => (e.id === "p2" ? { ...e, name: "亂改" } : e)) })) });
    await cap.share.go();
    expect(cap.state.teams[0].roster.find((e) => e.id === "p2").name).toBe("乙乙");
    expect(await bodies()).toBe(before);
  });

  it("場邊的人：自己選的大家看得到，改不了別人的；球經可以分配，看不到別人的請假", async () => {
    const D = "2027-02-02";
    const team = (d) => d.state.teams.find((t) => t.id === TEAM.id);
    const put = (d, fn) => d.set({ teams: d.state.teams.map((t) => (t.id === TEAM.id ? { ...t, practice: fn(t.practice || {}) } : t)) });
    const pick = (id, x) => (p) => ({ ...p, picks: { ...p.picks, [`${id}@${D}`]: x } });
    const h = device(net);
    const one = device(net);
    const person = (await cap.share.invite({ name: "丙", role: "member", playerId: "p9" })).data;
    const link = (await cap.share.invite({ name: "小青", role: "helper" })).data;
    await one.share.join(person.token);
    await h.share.join(link.token);
    expect(h.share.get().me.role).toBe("helper");
    await put(one, pick("p9", { do: "record", slot: 0, at: 1 }));
    await put(one, pick("p1", { do: "record", slot: 1, at: 1 }));
    await put(one, (p) => ({ ...p, leaves: { p9: { dates: { [D]: { name: "丙" } } } } }));
    await h.share.go();
    expect(Object.keys(team(h).practice.picks)).toEqual([`p9@${D}`]);
    expect(team(h).practice.leaves).toBe(undefined);
    await put(h, pick("p1", { do: "record", slot: 1, at: 2 }));
    await put(h, (p) => ({ ...p, leaves: { [link.id]: { dates: { [D]: { name: "小青" } } } } }));
    await cap.share.go();
    await one.share.go();
    expect(team(cap).practice.picks[`p1@${D}`]).toEqual({ do: "record", slot: 1, at: 2 });
    expect(team(cap).practice.leaves[link.id].dates[D].name).toBe("小青");
    expect(team(one).practice.leaves[link.id]).toBe(undefined);
  });

  it("管理員換手機，用開通碼找回來", async () => {
    const phone = device(net);
    expect((await phone.share.teams("nope-nope-nope-nope")).ok).toBe(false);
    const { data } = await phone.share.teams(CODE);
    expect(data.teams.some((t) => t.id === TEAM.id)).toBe(true);
    await phone.share.recover({ code: CODE, name: "管理員", teamId: TEAM.id });
    expect(phone.state.sets).toHaveLength(5);
    expect(JSON.stringify(phone.state)).toContain("秘密二");
    const rows = await db.pool.query("SELECT token_hash FROM shared_member WHERE team_id = ?", [TEAM.id]);
    expect(JSON.stringify(rows[0])).not.toContain(links.a.token);
  });
});
