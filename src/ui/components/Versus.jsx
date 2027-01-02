import { C } from "../../foundation/constants.js";

export function Versus({ team }) {
  return <><span style={{ color: C.muted, fontWeight: 500, fontSize: "0.82em", marginRight: 3 }}>vs</span> {team}</>;
}
