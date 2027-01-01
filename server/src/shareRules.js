export const ROLES = ["captain", "coach", "member", "helper"];
export const PICKS = ["learn", "ball", "record", "rest", "job", ""];
const KINDS = ["roster", "body", "lineup", "game", "set", "live", "plan", "leave", "day", "pub", "wish", "able", "pick"];
const LASTING = ["plan", "leave", "day", "pub", "pick"];
export const KEPT = ["game", "set"];
const MAX_ITEM = 1024 * 1024;

const mineId = (me) => (me.role === "helper" ? me.id : me.playerId);
const isOwn = (me, item) => !!mineId(me) && item.id === mineId(me);
const isOwnPick = (me, item) => !!mineId(me) && item.id.slice(0, -11) === mineId(me) && item.id.at(-11) === "@";
const LOOKERS = ["member", "helper"];
export const canSee = (me, item) => {
  if (!LOOKERS.includes(me.role)) return true;
  if (item.kind === "day" || item.kind === "able") return false;
  return !["body", "leave", "wish"].includes(item.kind) || isOwn(me, item);
};

export const canWrite = (me, item, authorId) => {
  if (LASTING.includes(item.kind) && item.body === null) return false;
  if (item.kind === "live") return item.id === me.id;
  if (item.kind === "leave" && isOwn(me, item)) return true;
  if (item.kind === "wish" && item.body !== null && isOwn(me, item)) return true;
  if (item.kind === "pick" && (me.role === "helper" || isOwnPick(me, item))) return true;
  if (me.role === "captain") return true;
  return KEPT.includes(item.kind) && (!authorId || authorId === me.id);
};

const bare = (x) => ({ ...x, rallies: x.rallies.map((ra) => { const next = { ...ra }; delete next.star; return next; }) });
export const onlyStars = (kind, old, body) => kind === "set" && !!old && !!body && Array.isArray(old.rallies) && Array.isArray(body.rallies)
  && sameBody(bare(old), bare(body));

const text = (v, max) => (typeof v === "string" ? v.slice(0, max) : "");

export const cleanBody = (kind, body) => {
  if (kind === "roster") {
    return {
      list: (Array.isArray(body.list) ? body.list : []).filter((e) => e && typeof e.id === "string")
        .map((e) => ({ id: e.id, name: text(e.name, 64), number: Number.isInteger(e.number) ? e.number : null })),
    };
  }
  if (kind === "wish") return { wish1: text(body.wish1, 8), wish2: text(body.wish2, 8), at: Number(body.at) || 0 };
  if (kind === "pick") {
    return {
      do: PICKS.includes(body.do) ? body.do : "", at: Number(body.at) || 0,
      ...(Number.isInteger(body.slot) ? { slot: body.slot } : {}), ...(Number.isInteger(body.team) ? { team: body.team } : {}),
      ...(body.who ? { who: text(body.who, 64) } : {}), ...(body.name ? { name: text(body.name, 64) } : {}),
    };
  }
  if (kind === "able") return Object.fromEntries(Object.entries(body).filter(([k, v]) => k.length <= 8 && [0, 1, 2].includes(v)).slice(0, 8));
  return body;
};

export const legacyDate = (c) => (c.kind === "day" && c.id.includes("@") ? c.id.split("@")[1] : null);
export const isSplit = (c, oldBody) => c.kind === "day" && !c.id.includes("@") && !!oldBody && !oldBody.teams && /^\d{4}-\d\d-\d\d$/.test(c.id);
export const sameAsLegacy = (c, whole) => {
  if (c.kind !== "day" || !whole || !whole.teams || !c.body) return false;
  const [part, date] = c.id.split("@");
  if (!date) {
    const rest = { ...whole };
    ["teams", "drills", "ready"].forEach((k) => { delete rest[k]; });
    return sameBody(rest, c.body);
  }
  if (part === "drills") return sameBody({ list: whole.drills || [] }, c.body);
  const squad = /^squad\d$/.test(part) && whole.teams[Number(part.slice(5)) - 1];
  return !!squad && sameBody(squad, c.body);
};

export const isChange = (c) =>
  !!c && KINDS.includes(c.kind) && typeof c.id === "string" && c.id.length > 0 && c.id.length <= 120
  && (c.body === null || (typeof c.body === "object" && !Array.isArray(c.body) && JSON.stringify(c.body).length <= MAX_ITEM));

const sorted = (x) => {
  if (Array.isArray(x)) return x.map(sorted);
  if (!x || typeof x !== "object") return x;
  return Object.fromEntries(Object.keys(x).sort().map((k) => [k, sorted(x[k])]));
};
export const sameBody = (a, b) => JSON.stringify(sorted(a)) === JSON.stringify(sorted(b));
