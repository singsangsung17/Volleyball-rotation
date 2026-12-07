import { describe, it, expect } from "vitest";
import { switchMode, clearCourt } from "../domain/team/team.js";
import { formation } from "../domain/rotation/rotation.js";
import { DEFAULT_ANCHORS } from "../domain/team/anchors.js";

const NAMES = ["安", "佾", "羊", "蓁", "宋", "妙"];
const ABBR = { 舉球: "舉", 大砲: "砲", 攔中: "中", 副攻: "背" };

const makeTeam = (mode) => {
  const seq = {
    "砲中(雙)": ["舉球", "大砲", "攔中", "舉球", "大砲", "攔中"],
    單舉: ["舉球", "大砲", "攔中", "副攻", "大砲", "攔中"],
  }[mode];
  return {
    id: "t1", name: "測試", mode, slotRot: 0, pri: {}, backMode: "def", tweaks: {}, liberoId: null, recvMode: "R5",
    anchors: DEFAULT_ANCHORS,
    roster: NAMES.map((n, i) => ({ id: n, name: n, role: seq[i], libero: i === 4, back: i === 1 ? "L" : null })),
    court: [...NAMES],
  };
};

const view = (t) => t.court.map((id, z) => {
  if (!id) return `${z + 1} 空`;
  const e = t.roster.find((x) => x.id === id);
  return `${z + 1} ${e.name}${ABBR[e.role]}`;
});

describe("switchMode：切換模式時人跟著位置走", () => {
  it("砲中(雙) → 砲背(雙)", () => {
    const t = switchMode(makeTeam("砲中(雙)"), "砲背(雙)");
    expect(view(t)).toEqual(["1 安舉", "2 羊背", "3 佾砲", "4 蓁舉", "5 妙背", "6 宋砲"]);
    expect(t.mode).toBe("砲背(雙)");
    expect(t.slotRot).toBe(0);
  });

  it("再換回 砲中(雙) 回到原本的排法", () => {
    const orig = makeTeam("砲中(雙)");
    const back = switchMode(switchMode(orig, "砲背(雙)"), "砲中(雙)");
    expect(back.court).toEqual(orig.court);
    expect(back.roster).toEqual(orig.roster);
  });

  it("砲中(雙) → 單舉：號位不變，只有 4 蓁 變成背", () => {
    const t = switchMode(makeTeam("砲中(雙)"), "單舉");
    expect(view(t)).toEqual(["1 安舉", "2 佾砲", "3 羊中", "4 蓁背", "5 宋砲", "6 妙中"]);
  });

  it("單舉 → 砲中(雙)：4 蓁 變回舉", () => {
    const t = switchMode(makeTeam("單舉"), "砲中(雙)");
    expect(view(t)).toEqual(["1 安舉", "2 佾砲", "3 羊中", "4 蓁舉", "5 宋砲", "6 妙中"]);
  });

  it("砲中(雙) ↔ 砲中背(雙)：完全不變", () => {
    const orig = makeTeam("砲中(雙)");
    const b2 = switchMode(orig, "砲中背(雙)");
    expect(b2.court).toEqual(orig.court);
    expect(b2.roster).toEqual(orig.roster);
    const again = switchMode(b2, "砲中(雙)");
    expect(again.court).toEqual(orig.court);
    expect(again.roster).toEqual(orig.roster);
  });

  it("輪轉一格（slotRot = 1）再切到 砲背(雙)：舉球組不動，6 輪都排得出站位", () => {
    const o = makeTeam("砲中(雙)");
    const rotated = { ...o, court: [...o.court.slice(1), o.court[0]], slotRot: 1 };
    const t = switchMode(rotated, "砲背(雙)");
    expect(t.slotRot).toBe(1);
    expect(t.court[5]).toBe("安");
    expect(t.court[2]).toBe("蓁");
    expect(view(t)).toEqual(["1 羊背", "2 佾砲", "3 蓁舉", "4 妙背", "5 宋砲", "6 安舉"]);
    const lineup = t.court.map((id) => t.roster.find((e) => e.id === id));
    for (let r = 0; r < 6; r++) {
      expect(formation(lineup, r, "recv", DEFAULT_ANCHORS, "R5", {}, "def", undefined, undefined, "砲背(雙)").ok).toBe(true);
    }
  });

  it("有空格時，空格跟著所屬的組一起搬", () => {
    const o = makeTeam("砲中(雙)");
    const t = switchMode({ ...o, court: ["安", null, "羊", "蓁", "宋", null] }, "砲背(雙)");
    expect(t.court).toEqual(["安", "羊", null, "蓁", null, "宋"]);
  });

  it("每位球員的 back、libero 設定不變", () => {
    const o = makeTeam("砲中(雙)");
    const t = switchMode(o, "砲背(雙)");
    t.roster.forEach((e, i) => {
      expect(e.back).toBe(o.roster[i].back);
      expect(e.libero).toBe(o.roster[i].libero);
    });
  });

  it("砲中(雙) → 中砲(雙)：攔中和大砲對調，角色不變；切回去復原", () => {
    const ids = ["p1", "p2", "p3", "p4", "p5", "p6"];
    const roles = ["舉球", "大砲", "攔中", "舉球", "大砲", "攔中"];
    const o = { ...makeTeam("砲中(雙)"), roster: ids.map((id, i) => ({ id, name: id, role: roles[i] })), court: [...ids] };
    const t = switchMode(o, "中砲(雙)");
    expect(t.court).toEqual(["p1", "p3", "p2", "p4", "p6", "p5"]);
    expect(t.roster.map((e) => e.role)).toEqual(roles);
    const back = switchMode(t, "砲中(雙)");
    expect(back.court).toEqual(ids);
    expect(back.roster.map((e) => e.role)).toEqual(roles);
  });

  it("換成相同模式：team 完全不變", () => {
    const o = makeTeam("砲中(雙)");
    expect(switchMode(o, "砲中(雙)")).toBe(o);
  });

  it("目前沒有模式時：人留在原號位，只依新模式同步位置", () => {
    const o = { ...makeTeam("砲中(雙)"), mode: null };
    const t = switchMode(o, "砲背(雙)");
    expect(t.court).toEqual(o.court);
    expect(view(t)).toEqual(["1 安舉", "2 佾背", "3 羊砲", "4 蓁舉", "5 宋背", "6 妙砲"]);
  });
});

describe("clearCourt：清除場上", () => {
  it("court 全為 null、slotRot 為 0，roster 和 mode 不變", () => {
    const o = { ...makeTeam("砲中(雙)"), slotRot: 3 };
    const t = clearCourt(o);
    expect(t.court).toEqual([null, null, null, null, null, null]);
    expect(t.slotRot).toBe(0);
    expect(t.roster).toBe(o.roster);
    expect(t.mode).toBe(o.mode);
  });
});
