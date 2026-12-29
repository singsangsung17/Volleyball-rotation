const keyOf = (gameId) => `review|${gameId}`;
const EMPTY = { balls: [], next: "" };
export const reviewOf = (practice, gameId) => ({ ...EMPTY, ...(practice.days[keyOf(gameId)] || {}) });
export const pubReview = (practice, gameId) => practice.pubs[keyOf(gameId)] || null;
export const patchReview = (practice, gameId, fn) => ({ ...practice, days: { ...practice.days, [keyOf(gameId)]: fn(reviewOf(practice, gameId)) } });

export const sameBall = (a, b) => a.set === b.set && a.at === b.at && a.ri === b.ri;
export const addBall = (r, ball) => (r.balls.some((b) => sameBall(b, ball)) ? r : { ...r, balls: [...r.balls, { ...ball, note: "", show: false }] });
export const patchBall = (r, i, patch) => ({ ...r, balls: r.balls.map((b, j) => (j === i ? { ...b, ...patch } : b)) });
export const dropBall = (r, i) => ({ ...r, balls: r.balls.filter((_, j) => j !== i) });

const open = (r) => ({ balls: r.balls.filter((b) => b.show).map(({ set, ri, at, note }) => ({ set, ri, ...(at ? { at } : {}), note })), next: r.next });
export const publishReview = (practice, gameId, at = Date.now()) => ({ ...practice, pubs: { ...practice.pubs, [keyOf(gameId)]: { ...open(reviewOf(practice, gameId)), at } } });
export const reviewState = (practice, gameId) => {
  const pub = pubReview(practice, gameId);
  if (!pub) return "none";
  const flat = (r) => JSON.stringify([r.next, r.balls.map((b) => [b.set, b.ri, b.at || 0, b.note])]);
  return flat(pub) === flat(open(reviewOf(practice, gameId))) ? "same" : "changed";
};
export const lastNext = (practice) => Object.entries(practice.pubs).filter(([k, x]) => k.startsWith("review|") && x.next)
  .sort(([, a], [, b]) => b.at - a.at).map(([, x]) => x.next)[0] || "";
