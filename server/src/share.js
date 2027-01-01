import { createHash, randomBytes, timingSafeEqual } from "node:crypto";
import { SHARE_TABLES } from "./shareSchema.js";
import { ROLES, KEPT, canSee, canWrite, cleanBody, isChange, isSplit, legacyDate, onlyStars, sameAsLegacy, sameBody } from "./shareRules.js";

export const CODE_MIN = 16;
const PAGE_ROWS = 200;
const PAGE_BYTES = 2 * 1024 * 1024;
const LOST = ["PROTOCOL_CONNECTION_LOST", "ECONNRESET", "EPIPE", "ER_LOCK_DEADLOCK", "ER_LOCK_WAIT_TIMEOUT", "ER_CLIENT_INTERACTION_TIMEOUT"];

export class ShareError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

const sha = (text) => createHash("sha256").update(text).digest("hex");
const newId = (p) => p + randomBytes(9).toString("hex");
const newToken = () => randomBytes(24).toString("base64url");
const parse = (v) => (typeof v === "string" ? JSON.parse(v) : v);
const isName = (v) => typeof v === "string" && v.trim().length > 0 && v.trim().length <= 64;
const isId = (v) => typeof v === "string" && v.length > 0 && v.length <= 64;

export class ShareService {
  constructor(pool, { code = "", prepare = async () => {}, problem = null, now = Date.now } = {}) {
    this.pool = pool;
    this.code = code;
    this.prepare = prepare;
    this.problem = problem;
    this.now = now;
  }

  get ready() {
    return this.code.length >= CODE_MIN;
  }

  async tx(run, again = true) {
    let cx;
    try {
      cx = await this.pool.getConnection();
      await cx.query("SET TRANSACTION ISOLATION LEVEL READ COMMITTED");
      await cx.beginTransaction();
      const out = await run(cx);
      await cx.commit();
      cx.release();
      return out;
    } catch (err) {
      if (cx) {
        if (err.fatal) cx.destroy();
        else { await cx.rollback().catch(() => {}); cx.release(); }
      }
      if (again && LOST.includes(err.code)) return this.tx(run, false);
      throw err;
    }
  }

  checkCode(code) {
    if (!this.ready) throw new ShareError(503, "還沒有設定好共用");
    const ok = typeof code === "string" && timingSafeEqual(Buffer.from(sha(code)), Buffer.from(sha(this.code)));
    if (!ok) throw new ShareError(403, "開通碼不對");
  }

  async memberOf(cx, token) {
    if (typeof token !== "string" || !token) throw new ShareError(401, "這條連結不能用");
    const [[row]] = await cx.query(
      "SELECT m.*, t.name AS team_name FROM shared_member m JOIN shared_team t ON t.id = m.team_id WHERE m.token_hash = ? AND m.revoked_at IS NULL", [sha(token)]);
    if (!row) throw new ShareError(401, "這條連結不能用");
    return { id: row.id, teamId: row.team_id, teamName: row.team_name, name: row.name, role: row.role, playerId: row.player_id, joinedAt: row.joined_at };
  }

  async captainOf(cx, token) {
    const me = await this.memberOf(cx, token);
    if (me.role !== "captain") throw new ShareError(403, "只有管理員可以做這件事");
    return me;
  }

  async addMember(cx, teamId, { name, role, playerId = null }, joined = null) {
    const token = newToken();
    const id = newId("mb");
    await cx.query("INSERT INTO shared_member SET ?", {
      id, team_id: teamId, name: name.trim(), role, player_id: playerId, token_hash: sha(token), created_at: this.now(), joined_at: joined,
    });
    return { id, token };
  }

  async start({ code, name, team }) {
    this.checkCode(code);
    if (!isName(name)) throw new ShareError(400, "請填你的名字");
    if (!team || !isId(team.id)) throw new ShareError(400, "沒有選隊伍");
    await this.prepare(SHARE_TABLES);
    return this.tx(async (cx) => {
      const [[had]] = await cx.query("SELECT id FROM shared_team WHERE id = ?", [team.id]);
      if (had) throw new ShareError(409, "這支隊伍已經開始共用了，請用「找回管理員身分」");
      await cx.query("INSERT INTO shared_team SET ?", { id: team.id, name: String(team.name || "").slice(0, 255), seq: 0, created_at: this.now() });
      return { token: (await this.addMember(cx, team.id, { name, role: "captain" }, this.now())).token };
    });
  }

  async teams({ code }) {
    this.checkCode(code);
    await this.prepare(SHARE_TABLES);
    const [rows] = await this.pool.query("SELECT id, name FROM shared_team ORDER BY created_at DESC");
    return { teams: rows };
  }

  async recover({ code, name, teamId }) {
    this.checkCode(code);
    if (!isName(name)) throw new ShareError(400, "請填你的名字");
    return this.tx(async (cx) => {
      const [[team]] = await cx.query("SELECT id FROM shared_team WHERE id = ?", [String(teamId)]);
      if (!team) throw new ShareError(404, "找不到這支隊伍");
      return { token: (await this.addMember(cx, team.id, { name, role: "captain" }, this.now())).token };
    });
  }

  async hello(token) {
    return this.tx(async (cx) => {
      const me = await this.memberOf(cx, token);
      return { me: { id: me.id, name: me.name, role: me.role, joined: !!me.joinedAt }, team: { id: me.teamId, name: me.teamName } };
    });
  }

  async invite(token, { name, role, playerId = null }) {
    if (!isName(name)) throw new ShareError(400, "請填名字");
    if (!ROLES.includes(role) || (playerId !== null && !isId(playerId))) throw new ShareError(400, "資料不對");
    return this.tx(async (cx) => {
      const me = await this.captainOf(cx, token);
      if (playerId) {
        const [[had]] = await cx.query("SELECT id FROM shared_member WHERE team_id = ? AND player_id = ? AND revoked_at IS NULL FOR UPDATE", [me.teamId, playerId]);
        if (had && !(role === "captain" && playerId === me.playerId)) throw new ShareError(409, "這個人已經有連結了");
      }
      return this.addMember(cx, me.teamId, { name, role, playerId });
    });
  }

  async setMember(token, id, { role, playerId }) {
    if (role === undefined ? !isId(playerId) : !["captain", "member"].includes(role)) throw new ShareError(400, "資料不對");
    return this.tx(async (cx) => {
      const me = await this.captainOf(cx, token);
      const [[one]] = await cx.query("SELECT id, role, player_id FROM shared_member WHERE id = ? AND team_id = ? AND revoked_at IS NULL FOR UPDATE", [id, me.teamId]);
      if (!one) throw new ShareError(404, "找不到這個人");
      if (role !== undefined) {
        if (id === me.id) throw new ShareError(400, "不能改自己的管理權");
        if (!one.player_id || one.role === "coach") throw new ShareError(400, "只有名單上的球員可以加管理權");
        await cx.query("UPDATE shared_member SET role = ? WHERE id = ?", [role, id]);
        return { id };
      }
      if (one.role !== "captain" || one.player_id) throw new ShareError(400, "這條連結不能改成別人");
      const [[had]] = await cx.query("SELECT id FROM shared_member WHERE team_id = ? AND player_id = ? AND revoked_at IS NULL FOR UPDATE", [me.teamId, playerId]);
      if (had) throw new ShareError(409, "這個人已經有連結了");
      await cx.query("UPDATE shared_member SET player_id = ? WHERE id = ?", [playerId, id]);
      return { id };
    });
  }

  async relink(token, id) {
    return this.tx(async (cx) => {
      const me = await this.captainOf(cx, token);
      const next = newToken();
      const [res] = await cx.query("UPDATE shared_member SET token_hash = ?, joined_at = NULL WHERE id = ? AND team_id = ? AND revoked_at IS NULL", [sha(next), id, me.teamId]);
      if (!res.affectedRows) throw new ShareError(404, "找不到這個人");
      return { id, token: next };
    });
  }

  async revoke(token, id) {
    return this.tx(async (cx) => {
      const me = await this.captainOf(cx, token);
      if (id === me.id) throw new ShareError(400, "不能作廢自己的連結");
      await cx.query("UPDATE shared_member SET revoked_at = ? WHERE id = ? AND team_id = ? AND revoked_at IS NULL", [this.now(), id, me.teamId]);
      return { ok: true };
    });
  }

  async sync(token, { seq = 0, changes = [], v = 1 }) {
    if (!Number.isInteger(seq) || seq < 0 || !Array.isArray(changes) || changes.length > 200 || !changes.every(isChange)) throw new ShareError(400, "資料不對");
    return this.tx(async (cx) => {
      const who = await this.memberOf(cx, token);
      const me = who.role === "captain" && who.playerId && v < 2 ? { ...who, role: "member" } : who;
      const now = this.now();
      if (!me.joinedAt) await cx.query("UPDATE shared_member SET joined_at = ? WHERE id = ?", [now, me.id]);
      const rejected = changes.length ? await this.write(cx, me, changes, now, v) : [];
      const page = await this.read(cx, me, seq);
      const forced = [];
      for (const { kind, id } of rejected) {
        const [[row]] = await cx.query("SELECT * FROM shared_item WHERE team_id = ? AND kind = ? AND item_id = ?", [me.teamId, kind, id]);
        if (row && canSee(me, { kind, id })) forced.push(this.item(row));
      }
      const [people] = await cx.query("SELECT id, name, role, player_id, joined_at, revoked_at FROM shared_member WHERE team_id = ? ORDER BY created_at, id", [me.teamId]);
      return {
        ...page, rejected: forced, now,
        me: { id: me.id, name: me.name, role: me.role, playerId: me.playerId },
        team: { id: me.teamId, name: me.teamName },
        people: people.map((p) => ({ id: p.id, name: p.name, role: p.role, playerId: p.player_id, joined: !!p.joined_at, revoked: !!p.revoked_at })),
      };
    });
  }

  item(row) {
    return { kind: row.kind, id: row.item_id, body: parse(row.body), by: row.author_id, editor: row.editor_id, at: Number(row.updated_at) };
  }

  async read(cx, me, from) {
    const [rows] = await cx.query("SELECT * FROM shared_item WHERE team_id = ? AND seq > ? ORDER BY seq LIMIT ?", [me.teamId, from, PAGE_ROWS]);
    const items = [];
    let seq = from;
    let size = 0;
    let more = rows.length === PAGE_ROWS;
    for (const row of rows) {
      const it = this.item(row);
      const visible = canSee(me, it);
      const add = visible ? JSON.stringify(it).length : 0;
      if (items.length && size + add > PAGE_BYTES) { more = true; break; }
      if (visible) items.push(it);
      size += add;
      seq = Number(row.seq);
    }
    return { items, seq, more };
  }

  async write(cx, me, changes, now, v) {
    const [[team]] = await cx.query("SELECT seq FROM shared_team WHERE id = ? FOR UPDATE", [me.teamId]);
    let seq = Number(team.seq);
    const rejected = [];
    for (const c of changes) {
      const [[old]] = await cx.query("SELECT * FROM shared_item WHERE team_id = ? AND kind = ? AND item_id = ?", [me.teamId, c.kind, c.id]);
      const starred = !!old && onlyStars(c.kind, parse(old.body), c.body);
      if (!starred && !canWrite(me, c, old && old.author_id)) { rejected.push(c); continue; }
      if (v < 3 && old && isSplit(c, parse(old.body))) { rejected.push(c); continue; }
      const body = c.body === null ? null : cleanBody(c.kind, c.body);
      if (old ? sameBody(parse(old.body), body) : body === null) continue;
      seq += 1;
      const value = body === null ? null : JSON.stringify(body);
      const date = legacyDate(c);
      let whole = old;
      if (date && !old) [[whole]] = await cx.query("SELECT * FROM shared_item WHERE team_id = ? AND kind = ? AND item_id = ?", [me.teamId, c.kind, date]);
      const moved = starred || (!!whole && sameAsLegacy(c, parse(whole.body))) ? whole : null;
      const editor = moved ? moved.editor_id : me.id;
      const at = moved ? moved.updated_at : now;
      if (old && old.body !== null && KEPT.includes(c.kind)) {
        await cx.query("INSERT INTO shared_history SET ?", {
          team_id: me.teamId, kind: c.kind, item_id: c.id, seq: old.seq, body: JSON.stringify(parse(old.body)), editor_id: old.editor_id, updated_at: old.updated_at,
        });
      }
      if (old) {
        await cx.query("UPDATE shared_item SET body = ?, seq = ?, editor_id = ?, updated_at = ? WHERE team_id = ? AND kind = ? AND item_id = ?", [value, seq, editor, at, me.teamId, c.kind, c.id]);
      } else {
        await cx.query("INSERT INTO shared_item SET ?", {
          team_id: me.teamId, kind: c.kind, item_id: c.id, body: value, seq, author_id: me.id, editor_id: editor, updated_at: at,
        });
      }
      if (c.kind === "lineup" && body && typeof body.name === "string") await cx.query("UPDATE shared_team SET name = ? WHERE id = ?", [body.name.slice(0, 255), me.teamId]);
    }
    await cx.query("UPDATE shared_team SET seq = ? WHERE id = ?", [seq, me.teamId]);
    return rejected;
  }
}
