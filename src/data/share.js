import { hashOf, keyOf, splitKey, toItems, LINEUP, isPracticeKind, isHeld, setId, handBody, ownId } from "./shareItems.js";

export const SHARE_KEY = "volley-squad-share";
const URL_BASE = "/api/share";
const BATCH = 40;
const EVERY = 10000;
const SOON = 1200;
const LIVE_MS = 10 * 60 * 1000;
const REV = 4;
const EMPTY = { rev: REV, token: null, team: null, me: null, seq: 0, pulled: false, base: {}, meta: {}, live: {}, people: [], official: null, hand: null };

export const createShare = ({ fetcher = (...a) => fetch(...a), every = EVERY, soon = SOON, timeout = 15000, storage = () => window.localStorage } = {}) => {
  const listeners = new Set();
  let memo = { ...EMPTY };
  let view = null;
  let status = "off";
  let own = false;
  let skew = 0;
  let host = null;
  let running = null;
  let again = false;
  let timer = null;
  let unsaved = false;
  let saved = null;

  const read = () => {
    try {
      const had = { ...EMPTY, rev: 1, ...JSON.parse(storage().getItem(SHARE_KEY)) };
      return had.rev === REV ? had : { ...had, rev: REV, seq: 0, pulled: false, base: Object.fromEntries(Object.entries(had.base).filter(([k]) => (had.rev === 3 ? splitKey(k).kind !== "pick" : had.rev === 2 ? !["day", "pick"].includes(splitKey(k).kind) : !isPracticeKind(splitKey(k).kind)))) };
    } catch { return { ...EMPTY }; }
  };
  const persist = () => {
    unsaved = false;
    if (memo.token) storage().setItem(SHARE_KEY, JSON.stringify(memo));
    else storage().removeItem(SHARE_KEY);
  };
  const tell = () => {
    const { token, team, me, meta, live, people, hand } = memo;
    view = { on: !!token, status, team, me, meta, live, people, own, skew, hand };
    listeners.forEach((f) => f());
  };

  const call = async (path, { method = "POST", body, token = memo.token } = {}) => {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), timeout);
    try {
      const res = await fetcher(URL_BASE + path, {
        method, signal: ctl.signal,
        headers: { ...(body ? { "Content-Type": "application/json" } : {}), ...(token ? { Authorization: `Bearer ${token}` } : {}) },
        ...(body ? { body: JSON.stringify(body) } : {}),
      });
      let data = null;
      try { data = await res.json(); } catch { data = null; }
      if (!data) return { ok: false, status: res.ok ? 0 : res.status, error: "連不到共用的資料庫，請再試一次" };
      return res.ok ? { ok: true, data } : { ok: false, status: res.status, error: data.error || "連不到共用的資料庫，請再試一次" };
    } catch {
      return { ok: false, status: 0, error: "連不到共用的資料庫，請再試一次" };
    } finally {
      clearTimeout(t);
    }
  };

  const later = (ms) => {
    clearTimeout(timer);
    if (memo.token && host && status !== "revoked") timer = setTimeout(() => { api.go(); }, ms);
  };

  const itemsOf = (state) => {
    const out = toItems(state, memo.team.id, memo.me);
    if (out && memo.hand) out[keyOf("live", memo.me.id)] = handBody(memo.hand);
    return out;
  };
  const dropTaken = () => {
    if (!memo.hand) return;
    const id = setId(memo.hand);
    const taken = !!memo.meta[keyOf("set", id)] || Object.entries(memo.live).some(([k, x]) => k !== memo.me.id && x.set === id && !x.hand);
    if (taken) memo = { ...memo, hand: null };
  };

  const mayPush = (kind, id) => memo.me.role === "captain" || ["game", "set", "live"].includes(kind) || (["leave", "wish"].includes(kind) && !!ownId(memo.me) && id === ownId(memo.me))
    || (kind === "pick" && (memo.me.role === "helper" || (!!ownId(memo.me) && id.slice(0, -11) === ownId(memo.me))));
  const changesOf = (local) => {
    const out = [];
    Object.entries(local).forEach(([key, body]) => {
      if (splitKey(key).kind === "day" && body.off && !memo.base[key]) return;
      if (mayPush(splitKey(key).kind, splitKey(key).id) && memo.base[key] !== hashOf(body)) out.push({ key, body });
    });
    Object.keys(memo.base).forEach((key) => {
      const { kind, id } = splitKey(key);
      if (key in local || !mayPush(kind, id) || isPracticeKind(kind) || (kind === "wish" && memo.me.role !== "captain") || kind === "lineup" || kind === "roster" || (kind === "set" && isHeld(saved.match, id))) return;
      if (kind === "live" && id !== memo.me.id) return;
      out.push({ key, body: null });
    });
    return out;
  };

  const take = (res, sent, state) => {
    if (memo.pulled && (res.me.role !== memo.me.role || (res.me.playerId || null) !== (memo.me.playerId || null))) {
      memo = { ...memo, me: res.me, team: res.team, people: res.people, seq: 0, pulled: false, base: {} };
      persist();
      return;
    }
    const base = { ...memo.base };
    const meta = { ...memo.meta };
    const live = { ...memo.live };
    let official = memo.official;
    const now = toItems(state, memo.team.id, res.me) || {};
    const put = [];
    const each = (it, forced) => {
      const key = keyOf(it.kind, it.id);
      const h = it.body ? hashOf(it.body) : null;
      const known = base[key];
      if (h) base[key] = h; else delete base[key];
      if (it.kind === "live") {
        if (it.body) live[it.id] = { ...it.body, at: it.at }; else delete live[it.id];
        return;
      }
      if (it.body) meta[key] = { by: it.by, editor: it.editor, at: it.at }; else delete meta[key];
      if (it.kind === "lineup") official = it.body;
      if (it.kind === "set" && isHeld(state.match, it.id)) return;
      if (["roster", "body", "plan", "day", "pub"].includes(it.kind) && res.me.role !== "captain") { put.push({ key, body: it.body }); return; }
      const cur = key in now ? hashOf(now[key]) : null;
      if (cur === h) return;
      if (!forced && (sent.has(key) || (known && cur !== known))) return;
      put.push({ key, body: it.body });
    };
    res.items.forEach((it) => each(it, false));
    res.rejected.forEach((it) => each(it, true));
    memo = { ...memo, me: res.me, team: res.team, people: res.people, seq: res.seq, pulled: memo.pulled || !res.more, base, meta, live, official };
    dropTaken();
    skew = res.now - Date.now();
    unsaved = put.length > 0 || unsaved;
    if (put.length || !state.teams.some((t) => t.id === res.team.id)) {
      unsaved = true;
      host.put(put, { teamId: res.team.id, teamName: res.team.name });
    }
    if (!unsaved) persist();
  };

  const isOwn = (local) => !!local && !!memo.official && memo.me.role !== "captain" && hashOf(local[LINEUP]) !== hashOf(memo.official);

  const round = async () => {
    if (!host.read()) return "wait";
    if (!saved && !unsaved) saved = await host.save();
    const state = host && host.read();
    if (!state) return "wait";
    if (memo.pulled && !state.teams.some((t) => t.id === memo.team.id)) memo = { ...memo, seq: 0, pulled: false, base: {} };
    const local = memo.pulled && !unsaved && saved ? itemsOf(saved) : null;
    const all = local ? changesOf(local) : [];
    const part = all.slice(0, BATCH);
    const token = memo.token;
    const res = await call("/sync", { body: { v: 3, seq: memo.seq, changes: part.map(({ key, body }) => ({ ...splitKey(key), body })) } });
    const latest = host && host.read();
    if (token !== memo.token || !latest) return "wait";
    if (!res.ok) {
      status = res.status === 401 ? "revoked" : "offline";
      return "wait";
    }
    const fresh = !memo.pulled;
    take(res.data, new Set(part.map((x) => x.key)), latest);
    own = isOwn(toItems(host.read(), memo.team.id, memo.me));
    status = "ok";
    return res.data.more || fresh || !memo.pulled || all.length > part.length ? "more" : "wait";
  };

  const loop = async () => {
    let turns = 0;
    let next = "more";
    while (memo.token && host && status !== "revoked" && turns < 50 && (next === "more" || again)) {
      again = false;
      turns += 1;
      next = await round();
      tell();
      if (next === "more") await new Promise((r) => setTimeout(r, 0));
      if (status === "offline") break;
    }
  };

  const enter = async (token) => {
    const res = await call("/me", { method: "GET", token });
    if (!res.ok) return res;
    memo = memo.me && memo.me.id === res.data.me.id
      ? { ...memo, token }
      : { ...EMPTY, token, me: { ...res.data.me, playerId: null }, team: res.data.team };
    status = "ok";
    persist();
    tell();
    await api.go();
    return { ok: true };
  };

  const api = {
    get: () => view,
    subscribe(f) {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    connect(next) {
      host = next;
      memo = read();
      saved = null;
      unsaved = false;
      status = memo.token ? "ok" : "off";
      tell();
      if (memo.token) later(0);
      const wake = () => { if (document.visibilityState === "visible") later(0); else clearTimeout(timer); };
      document.addEventListener("visibilitychange", wake);
      window.addEventListener("online", wake);
      return () => {
        clearTimeout(timer);
        host = null;
        document.removeEventListener("visibilitychange", wake);
        window.removeEventListener("online", wake);
      };
    },
    note(state) {
      saved = state;
      if (!memo.token) return;
      if (unsaved) persist();
      if (!memo.pulled || status === "revoked") return;
      const local = itemsOf(state);
      const mine = isOwn(local);
      if (mine !== own) { own = mine; tell(); }
      if (local && changesOf(local).length) later(soon);
    },
    go() {
      clearTimeout(timer);
      if (!memo.token || !host) return Promise.resolve();
      if (running) { again = true; return running; }
      running = loop().finally(() => {
        running = null;
        if (document.visibilityState !== "hidden") later(every);
      });
      return running;
    },
    async ready() {
      const res = await call("/status", { method: "GET", token: null });
      return res.ok ? { ready: res.data.ready === true, problem: res.data.problem || null } : { ready: false, problem: null };
    },
    async start(form) {
      const res = await call("/start", { body: form, token: null });
      return res.ok ? enter(res.data.token) : res;
    },
    teams: (code) => call("/teams", { body: { code }, token: null }),
    async recover(form) {
      const res = await call("/recover", { body: form, token: null });
      return res.ok ? enter(res.data.token) : res;
    },
    who: (token) => call("/me", { method: "GET", token }),
    join: enter,
    async invite(form) {
      const res = await call("/members", { body: form });
      if (res.ok) api.go();
      return res;
    },
    async setMember(id, form) {
      const res = await call(`/members/${id}`, { method: "PATCH", body: form });
      if (res.ok) await api.go();
      return res;
    },
    relink: (id) => call(`/members/${id}/link`),
    async revoke(id) {
      const res = await call(`/members/${id}`, { method: "DELETE" });
      if (res.ok) api.go();
      return res;
    },
    async hand(match) {
      if (!memo.token || status !== "ok") return false;
      memo = { ...memo, hand: match };
      persist();
      await api.go();
      if (!memo.hand) return true;
      const sent = memo.token && status === "ok" && memo.base[keyOf("live", memo.me.id)] === hashOf(handBody(match));
      if (!sent) { memo = { ...memo, hand: null }; persist(); }
      tell();
      return !!sent;
    },
    takeBack() {
      const match = memo.hand;
      memo = { ...memo, hand: null };
      persist();
      tell();
      return match;
    },
    async grab(id) {
      await api.go();
      const x = memo.live[id];
      return status === "ok" && x && x.hand ? x.hand : null;
    },
    reset() {
      if (!memo.token) return;
      memo = { ...memo, seq: 0, pulled: false, base: {} };
      persist();
      later(soon);
    },
    leave() {
      if (!memo.token) return;
      clearTimeout(timer);
      memo = { ...EMPTY };
      status = "off";
      own = false;
      persist();
      tell();
    },
    useOfficial() {
      if (!memo.official) return;
      own = false;
      host.put([{ key: LINEUP, body: memo.official }], { teamId: memo.team.id, teamName: memo.team.name });
      tell();
    },
    mayEdit(kind, id) {
      if (!memo.token) return true;
      if (memo.me.role === "captain") return true;
      const m = memo.meta[keyOf(kind, id)];
      return !m || m.by === memo.me.id;
    },
  };
  tell();
  return api;
};

export const freshLive = (view) => Object.entries(view.live)
  .filter(([id, x]) => view.me && id !== view.me.id && (x.hand || Date.now() + view.skew - x.at < LIVE_MS))
  .filter(([, x], _, all) => !x.hand || !(view.meta[keyOf("set", x.set)] || all.some(([, y]) => y.set === x.set && !y.hand)))
  .map(([id, x]) => ({ id, ...x, who: (view.people.find((p) => p.id === id) || {}).name || "隊友" }));

export const share = createShare();
