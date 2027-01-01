import { describe, it, expect } from "vitest";
import { MODE_ORDER, recvChoices, recvOf, recvLabel } from "../foundation/constants.js";
import { DEFAULT_ANCHORS } from "../domain/team/anchors.js";
import { MODE_RECV_POS, recvZoneLabels } from "../domain/rotation/rotation.js";

const receivers = (mode, key, sp) => {
  const who = recvZoneLabels(mode, sp);
  return Object.entries(DEFAULT_ANCHORS.recv[key][`P${sp}`]).filter(([z, [, y]]) => {
    if (y < 0.3) return false;
    if (recvChoices(mode).R5) return true;
    return !(who[z] === "舉" || (key === "R3" && who[z] === "背"));
  }).length;
};

describe("接發人數寫的是真的幾個人接", () => {
  it("每種陣形、每一輪都跟站位對得上", () => {
    MODE_ORDER.forEach((mode) => Object.entries(recvChoices(mode)).forEach(([key, n]) => {
      MODE_RECV_POS[mode].forEach((sp) => expect([mode, key, sp, receivers(mode, key, sp)]).toEqual([mode, key, sp, Number(n)]));
    }));
  });
  it("單舉和 6-2 沒有 5 人接發，以前存的會換成選得到的", () => {
    expect(recvOf("單舉", "R5")).toBe("R3");
    expect(recvOf("單舉", "R4")).toBe("R4");
    expect(recvOf("砲中背(雙)", undefined)).toBe("R4");
    expect(recvOf("砲中(雙)", undefined)).toBe("R5");
    expect(recvOf(null, "R3")).toBe("R3");
    expect(recvLabel("單舉", "R5")).toBe("3人");
    expect(recvLabel("砲中(雙)", "R3")).toBe("4人・壓左");
  });
});
