import { MODE_TURN } from "../foundation/constants.js";
import { defAnchors } from "../domain/team/anchors.js";
import { recvZoneLabels } from "../domain/rotation/rotation.js";

const FROM = { L: "左邊", C: "中間", R: "右邊" };
const VARIANT = { M: "舉球在前排", B: "舉球在後排", A: "" };
export const SLOTS = { recv: ["1", "2", "3", "4", "5", "6"], def: ["FL", "FC", "FR", "BL", "BC", "BR"] };

// 前排三點的名稱隨防守套數而不同：
// 砲中 砲／中／舉・砲背 砲／舉／背・砲中背 砲／中／背
const defLabels = (mode, v) => (mode === MODE_TURN
  ? { FL: "左", FC: "舉", FR: "右", BL: "後左", BC: "後中", BR: "後右" }
  : { FL: "砲", FC: v === "A" ? "舉" : "中", FR: v === "M" ? "舉" : "背", BL: "左", BC: "中", BR: "右" });

export const sheetOf = (key, mode) => {
  const seg = key.split(".");
  if (seg[0] === "recv") {
    const pos = seg[2].slice(1);
    return {
      key, side: "recv", group: "", ball: null, name: `舉球在 ${pos} 號`, head: `舉球在 ${pos} 號位`,
      // 接發的點顯示位置（舉／砲／中／背）而不是號位數字，依定點頁選到的模式算
      labels: recvZoneLabels(mode, Number(pos)) || {}, get: (A) => (A.recv[seg[1]] || A.recv.R5)[seg[2]],
    };
  }
  const [, , v, d] = seg;
  return {
    key, side: "def", group: VARIANT[v] || "", ball: d, name: `${FROM[d]}打來`, head: `對方從${FROM[d]}打來`,
    labels: defLabels(mode, v), get: (A) => defAnchors(A, mode, v)[d],
  };
};
