export const SYNC_ENABLED = import.meta.env.VITE_SYNC === "1";
export const SYNC_KEY = "volley-squad-sync";
const SAVE_URL = "/api/save";
const JSON_HEADERS = { "Content-Type": "application/json" };

const sorted = (x) => {
  if (Array.isArray(x)) return x.map(sorted);
  if (!x || typeof x !== "object") return x;
  return Object.fromEntries(Object.keys(x).sort().map((k) => [k, sorted(x[k])]));
};
export const sameSave = (a, b) => {
  if (a === b) return true;
  if (!a || !b) return false;
  const plain = (text) => JSON.stringify(sorted({ ...JSON.parse(text), activeId: null }));
  try { return plain(a) === plain(b); } catch { return false; }
};

export const createRemote = ({ fetcher = (...a) => fetch(...a), timeout = 3000, retry = 10000 } = {}) => {
  const listeners = new Set();
  let status = "ok";
  let running = null;
  let waiting = null;
  let current = null;
  let timer = null;

  const tell = (next) => {
    if (status === next) return;
    status = next;
    listeners.forEach((f) => f(next));
  };
  const memo = () => {
    try { return JSON.parse(window.localStorage.getItem(SYNC_KEY)) || {}; } catch { return {}; }
  };
  const note = (patch) => {
    const next = { ...memo(), ...patch };
    try {
      window.localStorage.setItem(SYNC_KEY, JSON.stringify(next));
    } catch {
      window.localStorage.setItem(SYNC_KEY, JSON.stringify({ rev: next.rev, dirty: next.dirty }));
    }
  };

  const request = async (options) => {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), timeout);
    try {
      const res = await fetcher(SAVE_URL, { ...options, signal: ctl.signal });
      const tag = res.headers ? res.headers.get("ETag") : null;
      return { status: res.status, ok: res.ok, rev: tag ? tag.replace(/^W\/|"/g, "") : null, text: res.ok ? await res.text() : "" };
    } finally {
      clearTimeout(t);
    }
  };

  const read = async () => {
    try {
      const res = await request({ method: "GET" });
      if (res.status === 404) return { empty: true };
      if (!res.ok) return null;
      const d = JSON.parse(res.text);
      return d && Array.isArray(d.teams) ? { text: res.text, rev: res.rev } : null;
    } catch {
      return null;
    }
  };

  const later = () => {
    clearTimeout(timer);
    timer = setTimeout(() => { if (status === "offline") api.check(); }, retry);
  };

  const send = async (value) => {
    const { rev, sent } = memo();
    note({ sent: value });
    let res;
    try {
      res = await request({ method: "PUT", headers: { ...JSON_HEADERS, ...(rev ? { "If-Match": `"${rev}"` } : { "If-None-Match": "*" }) }, body: value });
    } catch {
      res = null;
    }
    if (res && res.ok) {
      note({ rev: res.rev, dirty: value !== current, sent: null });
      tell("ok");
      return true;
    }
    if (res && res.status === 412) {
      const theirs = await read();
      if (theirs && theirs.text) {
        if (sameSave(theirs.text, value)) {
          note({ rev: theirs.rev, dirty: value !== current, sent: null });
          tell("ok");
          return true;
        }
        if (sent && sameSave(theirs.text, sent)) {
          note({ rev: theirs.rev });
          return send(value);
        }
        note({ sent: null });
        tell("conflict");
        return false;
      }
      if (theirs && theirs.empty) {
        note({ rev: null });
        return send(value);
      }
    }
    note({ sent: sent || value });
    console.warn(res ? `同步到資料庫失敗（${res.status}）` : "同步到資料庫失敗，資料仍存在這個瀏覽器");
    tell("offline");
    later();
    return false;
  };

  const drain = async () => {
    let ok = true;
    while (waiting !== null && status !== "conflict") {
      const value = waiting;
      waiting = null;
      ok = await send(value);
    }
    running = null;
    return ok;
  };
  const queue = (value) => {
    waiting = value;
    if (!running) running = drain();
    return running;
  };

  const api = {
    status: () => status,
    subscribe(f) {
      listeners.add(f);
      return () => listeners.delete(f);
    },
    async open(local) {
      current = local;
      const db = await read();
      if (!db) {
        tell("offline");
        later();
        return local;
      }
      if (db.empty) {
        note({ rev: null });
        if (local !== null) queue(local);
        return local;
      }
      const { rev, dirty } = memo();
      if (local === null || sameSave(local, db.text) || (rev && !dirty)) {
        const use = local !== null && sameSave(local, db.text) ? local : db.text;
        note({ rev: db.rev, dirty: false, sent: null });
        current = use;
        return use;
      }
      if (rev === db.rev) queue(local);
      else {
        note({ dirty: true });
        const { sent } = memo();
        if (sent && sameSave(sent, db.text)) { note({ rev: db.rev }); queue(local); } else tell("conflict");
      }
      return local;
    },
    push(value) {
      if (sameSave(value, current) && !memo().dirty && memo().rev) { current = value; return Promise.resolve(true); }
      current = value;
      note({ dirty: true });
      if (status === "conflict") return Promise.resolve(false);
      return queue(value);
    },
    async check() {
      if (running || status === "conflict") return;
      const db = await read();
      if (running || status === "conflict") return;
      if (!db) { tell("offline"); later(); return; }
      const { rev, dirty } = memo();
      if (db.text && db.rev !== rev && !dirty) tell("newer");
      else if (current !== null && (dirty || db.empty)) queue(current);
      else tell("ok");
    },
    async takeTheirs() {
      const db = await read();
      if (!db || !db.text) return null;
      note({ rev: db.rev, dirty: false, sent: null });
      return db.text;
    },
    async keepMine() {
      const db = await read();
      if (!db) return false;
      note({ rev: db.rev || null, sent: null });
      status = "resolving";
      return queue(current);
    },
  };
  return api;
};
