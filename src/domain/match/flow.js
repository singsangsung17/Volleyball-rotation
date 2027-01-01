import { recordQuick } from "./quick.js";

export const beginFlow = (weServe) => ({ us: 0, them: 0, rot: weServe ? 0 : 5, serving: weServe, serveCount: 0, marks: [], rallies: [], winner: null, page: "quick", input: "quick", target: 999 });
export const stepFlow = (m, won) => {
  const next = recordQuick(m, won ? "usUnsure" : "themUnsure", null, 0);
  return { ...next, rallies: next.rallies.slice(-1) };
};
export const zoneAt = (slot, rot) => ((slot - rot + 6) % 6) + 1;
