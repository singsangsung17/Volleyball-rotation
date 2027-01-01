import { MODE_TURN, ROLE_LIST } from "../../foundation/constants.js";
import { syncCourtRoles, PRESETS, slotRoleAt } from "./team.js";

export const guardRole = (mode) => ((PRESETS[mode] || []).includes("攔中") ? "攔中" : "副攻");

const reseat = (t, court, liberoId, flagged) => {
  const moved = (id) => t.court.includes(id) || court.includes(id);
  const guarded = court.filter((id, z) => id && flagged.includes(z));
  return syncCourtRoles({
    ...t, court, liberoId: liberoId || null,
    roster: t.roster.map((e) => (moved(e.id) && !!e.libero !== guarded.includes(e.id) ? { ...e, libero: guarded.includes(e.id) } : e)),
  });
};
const flaggedIn = (t) => t.court.map((id, z) => ((t.roster.find((e) => e.id === id) || {}).libero ? z : -1)).filter((z) => z >= 0);
const midsIn = (t) => (PRESETS[t.mode] ? t.court.map((_, z) => z).filter((z) => slotRoleAt(PRESETS[t.mode], z, t.slotRot) === guardRole(t.mode)) : []);

export const swapSeats = (t, a, b) => {
  const flip = (id) => (id === a ? b : id === b ? a : id);
  return reseat(t, t.court.map(flip), flip(t.liberoId), flaggedIn(t));
};
export const putSeat = (t, id, z) => {
  const libero = z === "libero";
  const flagged = flaggedIn(t);
  return reseat(t, t.court.map((x, k) => (k === z ? id : x === id ? null : x)),
    libero ? id : t.liberoId === id ? null : t.liberoId, libero && !flagged.length ? midsIn(t) : flagged);
};
export const wearSeats = (t, mode, court, liberoId, slotRot = 0) => {
  const next = { ...t, mode, slotRot };
  return reseat(next, court, liberoId, liberoId ? midsIn(next) : []);
};

export const roleOfSeat = ({ mode, slotRot }, z) => (PRESETS[mode] && mode !== MODE_TURN ? slotRoleAt(PRESETS[mode], z, slotRot) : "");
export const samePairs = (t) => {
  const by = {};
  t.court.forEach((id, z) => { const role = roleOfSeat(t, z); if (id && role) (by[role] = by[role] || []).push(id); });
  return ROLE_LIST.filter((role) => (by[role] || []).length === 2).map((role) => ({ role, ids: by[role] }));
};
