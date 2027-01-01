import { FRONT } from "../../foundation/constants.js";
import { liberoSlot } from "./court.js";

const TARGET = 25;
const SIZE = TARGET + 8;
const HALF = 0.5;
const RECEIVES = { 舉球: 2, 大砲: 5, 自由: 7 };
const within = (x) => Math.min(0.95, Math.max(0.05, x));

const roundsOf = ({ court, roles, libs, liberoId, backSets }, rateOf, odds) => [0, 1, 2, 3, 4, 5].map((rot) => {
  const front = FRONT.map((p) => (p - 1 + rot) % 6);
  const setters = [0, 1, 2, 3, 4, 5].filter((z) => roles[z] === "舉球");
  const setter = setters.find((z) => front.includes(z) !== !!backSets);
  const side = (serving) => {
    const out = liberoId ? liberoSlot({ libs }, rot, serving) : -1;
    const on = court.map((id, z) => (z === out ? { id: liberoId, role: "自由" } : { id, role: roles[z] }));
    const lift = HALF * (front.reduce((n, z) => n + rateOf(court[z]).attack, 0) - on.reduce((n, x) => n + rateOf(x.id).gift, 0))
      + (setter === undefined ? 0 : rateOf(court[setter]).setting);
    return { on, lift };
  };
  const [s, r] = [side(true), side(false)];
  const { ace, err, brk } = rateOf(court[rot]);
  const serve = ace + (1 - ace - err) * (brk * within(odds.broke + s.lift) + (1 - brk) * within(odds.plain + s.lift));
  const all = r.on.reduce((n, x) => n + (RECEIVES[x.role] || 0), 0);
  const take = r.on.reduce((n, x) => {
    const { good, miss } = rateOf(x.id);
    return n + (RECEIVES[x.role] || 0) * (good * within(odds.neat + r.lift) + Math.max(0, 1 - good - miss) * within(odds.rough + r.lift));
  }, 0);
  return { serve, receive: all ? take / all : odds.rough };
});

export const winSet = (rounds) => {
  const memo = new Float64Array(SIZE * SIZE * 12);
  const at = (us, them, k) => (us * SIZE + them) * 12 + k;
  for (let us = SIZE - 1; us >= 0; us -= 1) for (let them = SIZE - 1; them >= 0; them -= 1) for (let k = 0; k < 12; k += 1) {
    const [rot, serving] = [k % 6, k < 6];
    let v = 0.5;
    if (us >= TARGET && us - them >= 2) v = 1;
    else if (them >= TARGET && them - us >= 2) v = 0;
    else if (us < SIZE - 1 && them < SIZE - 1) {
      const p = serving ? rounds[rot].serve : rounds[rot].receive;
      v = p * memo[at(us + 1, them, serving ? rot : (rot + 1) % 6)] + (1 - p) * memo[at(us, them + 1, 6 + rot)];
    }
    memo[at(us, them, k)] = v;
  }
  return { serveFirst: memo[at(0, 0, 0)], receiveFirst: memo[at(0, 0, 11)] };
};

export const chanceOf = (seats, rateOf, odds) => {
  const { serveFirst, receiveFirst } = winSet(roundsOf(seats, rateOf, odds));
  return (serveFirst + receiveFirst) / 2;
};
