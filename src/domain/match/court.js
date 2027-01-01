import { BACK } from "../../foundation/constants.js";
import { replay } from "./match.js";

export const MAX_SUBS = 6;
export const stepBackOne = (list) => [list[5], ...list.slice(0, 5)];
export const turnOne = (list) => [...list.slice(1), list[0]];
export const startAt = (x, planned, weServe) => {
  const want = weServe ? planned : stepBackOne(planned);
  const was = weServe ? stepBackOne(planned) : planned;
  if ((x.subs || []).length || !x.setters || x.court.join() !== was.join()) return x;
  const move = weServe ? turnOne : stepBackOne;
  const flags = move(x.court.map((_, i) => (x.libs || []).includes(i)));
  return {
    ...x, court: want, setters: move(x.setters), ...(x.libs ? { libs: flags.flatMap((on, i) => (on ? [i] : [])) } : {}),
    rallies: x.rallies.map((ra) => ({ ...ra, serverId: null })),
  };
};

export const courtAt = (x, i = Infinity) => {
  const now = [...(x.court || [])];
  (x.subs || []).forEach((s) => { if (s.at <= i) now[s.slot] = s.in; });
  return now;
};

export const idsOf = (x) => [...new Set([...(x.court || []), ...(x.subs || []).map((s) => s.in)])];

export const settersAt = (x, i) => {
  if (!x.setters) return null;
  const now = courtAt(x, i);
  return x.setters.map((id) => (id ? now[x.court.indexOf(id)] || id : null));
};

export const sameTeam = (a, b) => (a.court || []).length === 6 && (b.court || []).length === 6 && (a.mode || "") === (b.mode || "")
  && [0, 1, 2, 3, 4, 5].some((k) => a.court.every((id, i) => id === b.court[(i + k) % 6]));

export const sameRounds = (sets) => {
  const known = sets.filter((x) => (x.court || []).length === 6 && (x.rallies || []).length);
  const serving = known.filter((x) => x.rallies[0].serving);
  const main = (serving.length ? serving : known).slice(-1)[0];
  const aheadOf = (x) => (main && known.includes(x) ? Math.max(0, [0, 1, 2, 3, 4, 5].find((k) => x.court.every((id, i) => id === main.court[(i + k) % 6])) || 0) : 0);
  return sets.map((x) => {
    const ahead = aheadOf(x);
    return (x.rallies || []).map((ra) => (ahead ? { ...ra, rot: (ra.rot + ahead) % 6 } : ra));
  });
};

export const liberoSlot = (x, rot, serving) => {
  if (!x.libs) return -1;
  const pos = BACK.find((p) => x.libs.includes((p - 1 + rot) % 6) && !(serving && p === 1));
  return pos ? (pos - 1 + rot) % 6 : -1;
};

export const playingAt = (x, i) => {
  const ra = x.rallies[i];
  const out = liberoSlot(x, ra.rot, ra.serving);
  return courtAt(x, i).filter((_, slot) => slot !== out);
};

export const entriesAt = (x, i, byId) => {
  const now = courtAt(x, i);
  return now.map((id, slot) => {
    const e = byId[id];
    const first = byId[x.court[slot]];
    if (!e) return undefined;
    const placed = first && first.id !== e.id ? { ...e, role: first.role, back: first.back, libero: first.libero } : e;
    return x.libs ? { ...placed, libero: x.libs.includes(slot) } : placed;
  });
};

export const subRows = (x) => (x.subs || []).map((s, k) => ({ ...s, k, out: courtAt({ ...x, subs: x.subs.slice(0, k) })[s.slot] }));

export const subWarning = (m, slot, id) => {
  const rows = subRows(m);
  const now = courtAt(m)[slot];
  const starter = m.court[slot];
  const warn = [];
  if (rows.length >= MAX_SUBS) warn.push(`這一局已經換了 ${rows.length} 次，國際規則一局最多 ${MAX_SUBS} 次`);
  if (now !== starter && id !== starter) warn.push("換上來的人，國際規則只能跟原本先發的那一位換回來");
  else if (now === starter && rows.some((s) => s.out === starter)) warn.push("先發的人換回來以後，國際規則不能再換下去");
  else if (now === starter && idsOf(m).includes(id)) warn.push("這個人這一局上過場了，國際規則不能再換到別的位置");
  return warn.join("；");
};

export const addSub = (m, slot, id) => ({ ...m, subs: [...(m.subs || []), { at: m.rallies.length, slot, in: id }] });

export const serverOn = (rot, i, x) => courtAt(x, i)[rot % 6] || null;

export const dropSub = (m, k) => {
  const at = m.subs[k].at;
  const next = { ...m, subs: m.subs.filter((_, i) => i !== k) };
  const clash = [next.court, ...next.subs.map((_, i) => courtAt({ ...next, subs: next.subs.slice(0, i + 1) }))]
    .some((ids) => new Set(ids).size !== ids.length);
  if (clash) return null;
  return replay(next, next.rallies.map((ra, i) => (i >= at ? { ...ra, serverId: null } : ra)), serverOn);
};

export const shiftSubs = (m, from, by) => (m.subs && m.subs.length
  ? { ...m, subs: m.subs.map((s) => (s.at > from ? { ...s, at: s.at + by } : s)) } : m);

export const serveRun = (m, id) => {
  let n = 0;
  for (let i = m.rallies.length - 1; i >= 0 && m.rallies[i].serving && m.rallies[i].won && m.rallies[i].serverId === id; i -= 1) n += 1;
  return n + 1;
};
