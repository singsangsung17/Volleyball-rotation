export const SYNC_ENABLED = import.meta.env.VITE_SYNC === "1";
const SAVE_URL = "/api/save";
const JSON_HEADERS = { "Content-Type": "application/json" };

export const createRemote = ({ fetcher = (...a) => fetch(...a), timeout = 3000 } = {}) => {
  let running = null;
  let waiting = null;

  const request = async (options) => {
    const ctl = new AbortController();
    const t = setTimeout(() => ctl.abort(), timeout);
    try {
      const res = await fetcher(SAVE_URL, { ...options, signal: ctl.signal });
      return { status: res.status, ok: res.ok, text: res.ok ? await res.text() : "" };
    } finally {
      clearTimeout(t);
    }
  };

  const send = async (value, headers) => {
    try {
      const res = await request({ method: "PUT", headers: { ...JSON_HEADERS, ...headers }, body: value });
      if (!res.ok && res.status !== 412) console.warn(`同步到資料庫失敗（${res.status}）`);
      return res.ok;
    } catch {
      console.warn("同步到資料庫失敗，資料仍存在這個瀏覽器");
      return false;
    }
  };

  const drain = async () => {
    let ok = true;
    while (waiting !== null) {
      const value = waiting;
      waiting = null;
      ok = await send(value);
    }
    running = null;
    return ok;
  };

  return {
    async pull() {
      try {
        const res = await request({ method: "GET" });
        if (!res.ok) return null;
        const d = JSON.parse(res.text);
        return d && Array.isArray(d.teams) ? res.text : null;
      } catch {
        return null;
      }
    },
    push(value) {
      waiting = value;
      if (!running) running = drain();
      return running;
    },
    seed: (value) => send(value, { "If-None-Match": "*" }),
  };
};
