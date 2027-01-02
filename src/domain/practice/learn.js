import { firstLineup, recvFor } from "./arrange.js";
import { clearMoves } from "../team/moved.js";
import { switchMode } from "../team/team.js";

export const learnTeam = (team, mode, ...rank) => {
  const seated = team.court.some(Boolean);
  if (mode === team.mode && seated) return team;
  const clean = { ...clearMoves(team, null), pri: {}, recvMode: recvFor(mode, team.recvMode) };
  return seated ? switchMode(clean, mode) : firstLineup(clean, mode, ...rank);
};
