import { createHash } from "node:crypto";

export const hashOf = (value) => createHash("sha256").update(JSON.stringify(value)).digest("hex");

const nn = (v) => (v === undefined ? null : v);
const bool = (v) => (v === null || v === undefined ? null : !!v);
const parse = (v) => (typeof v === "string" ? JSON.parse(v) : v);

const rest = (obj, known) => {
  const out = Object.fromEntries(Object.entries(obj).filter(([k, v]) => !known.includes(k) && v !== undefined));
  return Object.keys(out).length ? out : null;
};

const TEAM_KEYS = ["id", "name", "mode", "slotRot", "backMode", "recvMode", "liberoId", "pri", "tweaks", "roster", "court", "anchors"];
const PLAYER_KEYS = ["id", "name", "role", "libero", "back", "wish1", "wish2", "number", "height", "reach", "jump", "flex", "sprint", "hand", "steps", "note", "ability"];
const GAME_KEYS = ["id", "teamId", "name", "date", "opponent", "kind", "bestOf", "video"];
const SET_KEYS = ["gameId", "setNo", "target", "input", "video", "teamId", "teamName", "name", "us", "them", "rallies", "startedAt", "endedAt", "names"];
const LIVE_KEYS = ["gameId", "setNo", "target", "input", "video", "teamId", "name", "us", "them", "rallies", "startedAt"];
const RALLY_KEYS = ["rot", "serving", "serverId", "serveCount", "marks", "won", "end", "who", "first", "firstBy", "clip", "sec", "at", "touched", "blockBy", "atkSkip"];
const MARK_KEYS = ["src", "kind", "dir", "playerId", "x", "y"];

const anchorRows = (teamId, anchors) => {
  const rows = [];
  if (!anchors) return rows;
  const add = (scene, formation, variant, direction, points) =>
    Object.entries(points || {}).forEach(([slot, p]) => rows.push({
      team_id: teamId, scene, formation, variant, direction, slot, x: p[0], y: p[1],
    }));
  ["recv", "move"].forEach((scene) =>
    Object.entries(anchors[scene] || {}).forEach(([formation, byZone]) =>
      Object.entries(byZone).forEach(([variant, points]) => add(scene, formation, variant, "", points))));
  Object.entries(anchors.def || {}).forEach(([formation, byVariant]) =>
    Object.entries(byVariant).forEach(([variant, byDir]) =>
      Object.entries(byDir).forEach(([direction, points]) => add("def", formation, variant, direction, points))));
  return rows;
};

const anchorsFrom = (rows) => {
  if (!rows.length) return null;
  const out = {};
  rows.forEach((r) => {
    const path = [r.scene, r.formation, r.variant, ...(r.direction ? [r.direction] : [])];
    const leaf = path.reduce((o, k) => (o[k] = o[k] || {}), out);
    leaf[r.slot] = [r.x, r.y];
  });
  return out;
};

export const teamToRows = (t, seq) => {
  const roster = t.roster || [];
  const ids = new Set(roster.map((e) => e.id));
  return {
    team: {
      id: t.id, seq, name: t.name || "", mode: nn(t.mode), slot_rot: nn(t.slotRot),
      back_mode: nn(t.backMode), recv_mode: nn(t.recvMode), libero_player_id: nn(t.liberoId),
      pri: nn(t.pri), tweaks: nn(t.tweaks), extra: rest(t, TEAM_KEYS), content_hash: hashOf(t),
    },
    players: roster.map((e, i) => ({
      team_id: t.id, id: e.id, seq: i, name: e.name || "", role: e.role || "",
      is_libero: bool(e.libero), first_wish: nn(e.wish1), second_wish: nn(e.wish2), jersey_no: nn(e.number), height_cm: nn(e.height),
      reach_cm: nn(e.reach), jump_cm: nn(e.jump), flex_cm: nn(e.flex), sprint_sec: nn(e.sprint), hand: nn(e.hand), defend_steps: nn(e.steps), note: nn(e.note), back_position: nn(e.back), extra: rest(e, PLAYER_KEYS),
    })),
    abilities: roster.flatMap((e) => Object.entries(e.ability || {}).map(([item, level]) => ({
      team_id: t.id, player_id: e.id, item, level,
    }))),
    slots: (t.court || []).map((id, i) => ({
      team_id: t.id, zone: i + 1, player_id: ids.has(id) ? id : null,
    })),
    anchors: anchorRows(t.id, t.anchors),
  };
};

const defined = (o) => Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined));
const opt = (v) => (v === null || v === undefined ? undefined : v);
const flag = (v) => (v === null || v === undefined ? undefined : !!v);

const abilityFrom = (rows, id) => {
  const mine = rows.filter((r) => r.player_id === id);
  return mine.length ? Object.fromEntries(mine.map((r) => [r.item, r.level])) : undefined;
};

export const teamFromRows = ({ team, players, abilities, slots, anchors }) => defined({
  ...(parse(team.extra) || {}),
  id: team.id,
  name: team.name,
  mode: team.mode,
  liberoId: opt(team.libero_player_id),
  slotRot: opt(team.slot_rot),
  backMode: opt(team.back_mode),
  recvMode: opt(team.recv_mode),
  pri: opt(parse(team.pri)),
  tweaks: opt(parse(team.tweaks)),
  roster: players.map((p) => defined({
    ...(parse(p.extra) || {}), id: p.id, name: p.name, role: p.role, libero: flag(p.is_libero), back: opt(p.back_position),
    wish1: opt(p.first_wish), wish2: opt(p.second_wish), number: opt(p.jersey_no), height: opt(p.height_cm),
    reach: opt(p.reach_cm), jump: opt(p.jump_cm), flex: opt(p.flex_cm), sprint: opt(p.sprint_sec), hand: opt(p.hand), steps: opt(p.defend_steps), note: opt(p.note), ability: abilityFrom(abilities, p.id),
  })),
  court: slots.map((s) => s.player_id),
  anchors: anchorsFrom(anchors),
});

export const gameToRow = (g, seq) => ({
  id: g.id, seq, team_id: nn(g.teamId), name: g.name || "", game_date: g.date, opponent: g.opponent || "",
  kind: g.kind || "", best_of: g.bestOf || 1, video_url: nn(g.video), extra: rest(g, GAME_KEYS),
});

export const gameFromRow = (r) => defined({
  ...(parse(r.extra) || {}), id: r.id, teamId: r.team_id, name: r.name, date: r.game_date, opponent: r.opponent, kind: r.kind, bestOf: r.best_of, video: opt(r.video_url),
});

export const setToRows = (s, seq, live = false) => ({
  set: {
    seq, is_live: live, game_id: nn(s.gameId), set_no: nn(s.setNo), target_score: nn(s.target), input_mode: nn(s.input), video_url: nn(s.video),
    team_id: nn(s.teamId), team_name: live ? null : nn(s.teamName),
    name: nn(s.name), our_score: s.us || 0, their_score: s.them || 0,
    started_at: nn(s.startedAt), ended_at: live ? null : nn(s.endedAt),
    live_state: live ? rest(s, LIVE_KEYS) : null, extra: live ? null : rest(s, SET_KEYS), content_hash: hashOf(s),
  },
  names: live ? [] : Object.entries(s.names || {}).map(([player_id, name]) => ({ player_id, name: name || "" })),
  rallies: (s.rallies || []).map((ra, i) => ({
    seq: i, rotation: ra.rot || 0, we_serve: !!ra.serving, server_player_id: nn(ra.serverId), serve_count: nn(ra.serveCount),
    we_won: !!ra.won, end_reason: nn(ra.end), key_player_id: nn(ra.who), key_player_asked: ra.who !== undefined, first_ball: nn(ra.first), first_player_id: nn(ra.firstBy), video_id: nn(ra.clip), video_sec: nn(ra.sec), ended_at: nn(ra.at), block_touches: nn(ra.touched),
    block_player_id: nn(ra.blockBy), attack_skips: nn(ra.atkSkip), extra: rest(ra, RALLY_KEYS),
  })),
  marks: (s.rallies || []).flatMap((ra, i) => (ra.marks || []).map((mk, j) => ({
    rally_seq: i, seq: j, phase: nn(mk.src), kind: mk.kind || "", direction: nn(mk.dir),
    player_id: nn(mk.playerId), x: nn(mk.x), y: nn(mk.y), extra: rest(mk, MARK_KEYS),
  }))),
});

export const setFromRows = ({ set, names, rallies, marks }) => {
  const byRally = {};
  marks.forEach((m) => (byRally[m.rally_seq] = byRally[m.rally_seq] || []).push(defined({
    ...(parse(m.extra) || {}), kind: m.kind, x: opt(m.x), y: opt(m.y), dir: m.direction, src: m.phase, playerId: m.player_id,
  })));
  const common = {
    gameId: opt(set.game_id), setNo: opt(set.set_no), target: opt(set.target_score), input: opt(set.input_mode), video: opt(set.video_url),
    name: set.name, us: set.our_score, them: set.their_score, startedAt: set.started_at,
    rallies: rallies.map((r) => defined({
      ...(parse(r.extra) || {}), rot: r.rotation, serving: !!r.we_serve, serverId: r.server_player_id,
      serveCount: opt(r.serve_count), marks: byRally[r.seq] || [], won: !!r.we_won, end: r.end_reason, who: r.key_player_asked ? r.key_player_id : undefined, first: opt(r.first_ball), firstBy: opt(r.first_player_id), clip: opt(r.video_id), sec: opt(r.video_sec), at: r.ended_at,
      touched: opt(r.block_touches), blockBy: r.block_player_id, atkSkip: opt(r.attack_skips),
    })),
  };
  if (set.is_live) return defined({ ...(parse(set.live_state) || {}), ...common, teamId: opt(set.team_id) });
  return defined({
    ...(parse(set.extra) || {}), ...common, teamId: set.team_id, teamName: set.team_name, endedAt: set.ended_at,
    names: Object.fromEntries(names.map((n) => [n.player_id, n.name])),
  });
};

export const isSave = (d) =>
  !!d && typeof d === "object" && Number.isInteger(d.v) && Array.isArray(d.teams)
  && d.teams.every((t) => t && typeof t.id === "string")
  && (d.sets === undefined || d.sets === null || (Array.isArray(d.sets) && d.sets.every((s) => s && typeof s === "object")))
  && (d.games === undefined || (Array.isArray(d.games)
    && d.games.every((g) => g && typeof g.id === "string" && /^\d{4}-\d{2}-\d{2}$/.test(g.date))));
