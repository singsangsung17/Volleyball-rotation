import { hashOf, teamToRows, teamFromRows, setToRows, setFromRows, gameToRow, gameFromRow } from "./mapping.js";

const CHUNK = 500;

const cell = (v) => (v !== null && typeof v === "object" ? JSON.stringify(v) : v);

const insertAll = async (cx, table, rows) => {
  if (!rows.length) return;
  const cols = Object.keys(rows[0]);
  for (let i = 0; i < rows.length; i += CHUNK) {
    const part = rows.slice(i, i + CHUNK).map((r) => cols.map((c) => cell(r[c])));
    await cx.query("INSERT INTO ?? (??) VALUES ?", [table, cols, part]);
  }
};

const groupBy = (rows, key) => rows.reduce((m, r) => {
  if (!m.has(r[key])) m.set(r[key], []);
  m.get(r[key]).push(r);
  return m;
}, new Map());

export class VersionConflict extends Error {}
export class AlreadySaved extends Error {}
export class RevisionConflict extends Error {}

export class SaveRepository {
  constructor(pool) {
    this.pool = pool;
  }

  async load() {
    const cx = await this.pool.getConnection();
    try {
      await cx.query("START TRANSACTION WITH CONSISTENT SNAPSHOT, READ ONLY");
      const [[state]] = await cx.query("SELECT * FROM app_state WHERE id = 1");
      if (!state) return null;
      const all = async (sql) => (await cx.query(sql))[0];
      const teams = await all("SELECT * FROM team ORDER BY seq");
      const players = groupBy(await all("SELECT * FROM player ORDER BY team_id, seq"), "team_id");
      const abilities = groupBy(await all("SELECT * FROM player_ability"), "team_id");
      const slots = groupBy(await all("SELECT * FROM lineup_slot ORDER BY team_id, zone"), "team_id");
      const anchors = groupBy(await all("SELECT * FROM anchor_point"), "team_id");
      const games = await all("SELECT *, DATE_FORMAT(game_date, '%Y-%m-%d') AS game_date FROM game ORDER BY seq");
      const sets = await all("SELECT * FROM game_set ORDER BY seq");
      const names = groupBy(await all("SELECT * FROM set_player"), "set_id");
      const rallies = groupBy(await all("SELECT * FROM rally ORDER BY set_id, seq"), "set_id");
      const marks = groupBy(await all("SELECT * FROM rally_mark ORDER BY set_id, rally_seq, seq"), "set_id");
      const build = (set) => setFromRows({
        set, names: names.get(set.id) || [], rallies: rallies.get(set.id) || [], marks: marks.get(set.id) || [],
      });
      const live = sets.find((s) => s.is_live);
      const data = {
        v: state.save_version,
        teams: teams.map((team) => teamFromRows({
          team, players: players.get(team.id) || [], abilities: abilities.get(team.id) || [], slots: slots.get(team.id) || [], anchors: anchors.get(team.id) || [],
        })),
        activeId: state.active_team_id,
        match: live ? build(live) : null,
        sets: sets.filter((s) => !s.is_live).map(build),
        games: games.map(gameFromRow),
      };
      return { data, revision: state.revision };
    } finally {
      await cx.query("ROLLBACK").catch(() => {});
      cx.release();
    }
  }

  async save(data, { onlyIfEmpty = false, ifRevision = null } = {}) {
    const cx = await this.pool.getConnection();
    try {
      await cx.query("SELECT GET_LOCK('volleyball_save', 10)");
      await cx.beginTransaction();
      const [[state]] = await cx.query("SELECT save_version, revision FROM app_state WHERE id = 1");
      if (state && onlyIfEmpty) throw new AlreadySaved();
      if (ifRevision !== null && String(state ? state.revision : "") !== ifRevision) throw new RevisionConflict();
      if (state && state.save_version > data.v) throw new VersionConflict();
      await this.saveTeams(cx, data.teams);
      await cx.query("DELETE FROM game");
      await insertAll(cx, "game", (data.games || []).map(gameToRow));
      await this.saveSets(cx, data.sets || [], data.match || null);
      await cx.query(
        "INSERT INTO app_state (id, save_version, active_team_id) VALUES (1, ?, ?) AS n "
        + "ON DUPLICATE KEY UPDATE save_version = n.save_version, active_team_id = n.active_team_id, revision = revision + 1, updated_at = CURRENT_TIMESTAMP",
        [data.v, data.activeId || null],
      );
      await cx.commit();
      return state ? state.revision + 1 : 1;
    } catch (err) {
      await cx.rollback().catch(() => {});
      throw err;
    } finally {
      await cx.query("DO RELEASE_LOCK('volleyball_save')").catch(() => {});
      cx.release();
    }
  }

  async saveTeams(cx, teams) {
    const [stored] = await cx.query("SELECT id, content_hash FROM team");
    const hashes = new Map(stored.map((r) => [r.id, r.content_hash]));
    const keep = new Set(teams.map((t) => t.id));
    const stale = stored.filter((r) => !keep.has(r.id)).map((r) => r.id);
    const changed = [];
    for (const [seq, t] of teams.entries()) {
      if (hashes.get(t.id) === hashOf(t)) await cx.query("UPDATE team SET seq = ? WHERE id = ?", [seq, t.id]);
      else {
        changed.push(teamToRows(t, seq));
        if (hashes.has(t.id)) stale.push(t.id);
      }
    }
    if (stale.length) await cx.query("DELETE FROM team WHERE id IN (?)", [stale]);
    await insertAll(cx, "team", changed.map((r) => r.team));
    await insertAll(cx, "player", changed.flatMap((r) => r.players));
    await insertAll(cx, "player_ability", changed.flatMap((r) => r.abilities));
    await insertAll(cx, "lineup_slot", changed.flatMap((r) => r.slots));
    await insertAll(cx, "anchor_point", changed.flatMap((r) => r.anchors));
  }

  async saveSets(cx, sets, match) {
    const [stored] = await cx.query("SELECT id, is_live, content_hash FROM game_set");
    const free = new Map();
    stored.forEach((r) => {
      const key = `${r.is_live ? 1 : 0}:${r.content_hash}`;
      free.set(key, [...(free.get(key) || []), r.id]);
    });
    const wanted = sets.map((s, i) => ({ data: s, seq: i, live: false }));
    if (match) wanted.push({ data: match, seq: sets.length, live: true });
    const kept = new Set();
    const fresh = [];
    for (const w of wanted) {
      const ids = free.get(`${w.live ? 1 : 0}:${hashOf(w.data)}`);
      if (ids && ids.length) {
        const id = ids.shift();
        kept.add(id);
        await cx.query("UPDATE game_set SET seq = ? WHERE id = ?", [w.seq, id]);
      } else fresh.push(w);
    }
    const stale = stored.filter((r) => !kept.has(r.id)).map((r) => r.id);
    if (stale.length) await cx.query("DELETE FROM game_set WHERE id IN (?)", [stale]);
    for (const w of fresh) {
      const rows = setToRows(w.data, w.seq, w.live);
      const cols = Object.keys(rows.set);
      const [res] = await cx.query("INSERT INTO game_set (??) VALUES (?)", [cols, cols.map((c) => cell(rows.set[c]))]);
      const own = (list) => list.map((r) => ({ set_id: res.insertId, ...r }));
      await insertAll(cx, "set_player", own(rows.names));
      await insertAll(cx, "rally", own(rows.rallies));
      await insertAll(cx, "rally_mark", own(rows.marks));
    }
  }
}
