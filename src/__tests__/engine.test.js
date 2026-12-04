import { describe, it, expect } from "vitest";
import { formation, occupancy, backOrder, backConflicts, checkLegal } from "../domain/rotation/rotation.js";
import { PRESETS } from "../domain/team/team.js";
import { DEFAULT_ANCHORS } from "../domain/team/anchors.js";
import { applyAction } from "../domain/match/match.js";
import { recognize } from "../domain/match/gesture.js";
import { upgradeSave, STORAGE_V } from "../data/storage.js";

const MODES = Object.keys(PRESETS);
const SCENE_IDS = ["serve", "recv", "d1", "d2", "d3"];
const NAMES = ["甲", "乙", "丙", "丁", "戊", "己"];

const makeLineup = (mode, patch = {}) =>
  PRESETS[mode].map((role, i) => ({
    id: `p${i + 1}`,
    name: NAMES[i],
    role,
    libero: false,
    ...(patch[`p${i + 1}`] || {}),
  }));

const brief = (res) =>
  res.ok
    ? { ok: true, spots: res.spots.map((s) => ({ pos: s.pos, id: s.e && s.e.id, xy: s.xy, slot: s.slot, lib: s.lib })) }
    : res;

const run = (lineup, r, scene, mode, opts = {}) =>
  formation(
    lineup, r, scene, opts.A || DEFAULT_ANCHORS, opts.recvMode || "R5",
    opts.pri || {}, opts.backMode || "def", opts.weServe, opts.ovBack, mode,
  );

describe("a. 站位 formation", () => {
  MODES.forEach((mode) => {
    it(`${mode}：6 輪 × 5 情境（R5）`, () => {
      const lineup = makeLineup(mode);
      const out = {};
      for (let r = 0; r < 6; r++) {
        SCENE_IDS.forEach((sc) => { out[`r${r}.${sc}`] = brief(run(lineup, r, sc, mode)); });
      }
      expect(out).toMatchSnapshot();
    });

    ["R3", "R4"].forEach((rm) => {
      it(`${mode}：${rm} 接發 6 輪`, () => {
        const lineup = makeLineup(mode);
        const out = {};
        for (let r = 0; r < 6; r++) out[`r${r}`] = brief(run(lineup, r, "recv", mode, { recvMode: rm }));
        expect(out).toMatchSnapshot();
      });
    });
  });
});

describe("b. 後排模式 backOrder / backConflicts", () => {
  const mode = "砲中(雙)";
  const cases = {
    def: { patch: {}, pri: {} },
    none: { patch: {}, pri: {} },
    custom: { patch: { p1: { back: "L" }, p2: { back: "L" } }, pri: { "1:L": "p2" } },
  };
  Object.entries(cases).forEach(([backMode, { patch, pri }]) => {
    it(`backMode=${backMode}`, () => {
      const lineup = makeLineup(mode, patch);
      const order = {};
      for (let r = 0; r < 6; r++) {
        const occ = occupancy(lineup, r);
        order[`r${r}`] = backOrder(occ, r, pri, backMode, false, undefined, mode).map((b) => ({ pos: b.pos, id: b.e.id }));
      }
      const conflicts = backConflicts(lineup, backMode, mode).map((c) => ({ r: c.r, slot: c.slot, ids: c.players.map((e) => e.id) }));
      if (backMode === "custom") expect(conflicts.length).toBeGreaterThan(0);
      expect({ order, conflicts }).toMatchSnapshot();
    });
  });
});

describe("c. 自由球員", () => {
  const mode = "砲中(雙)";
  const lineup = makeLineup(mode, { p3: { libero: true } });
  const libOf = (res) => res.spots.find((s) => s.e.id === "p3");

  it("輪到後排（5、6號位）時 lib 為 true", () => {
    const at5 = libOf(run(lineup, 4, "d1", mode));
    const at6 = libOf(run(lineup, 3, "d1", mode));
    expect(at5.pos).toBe(5);
    expect(at5.lib).toBe(true);
    expect(at6.pos).toBe(6);
    expect(at6.lib).toBe(true);
  });

  it("接發時在 1號位會被替換", () => {
    const s = libOf(run(lineup, 2, "recv", mode));
    expect(s.pos).toBe(1);
    expect(s.lib).toBe(true);
  });

  it("站在 1號位發球時不會被替換", () => {
    const s = libOf(run(lineup, 2, "serve", mode));
    expect(s.pos).toBe(1);
    expect(s.lib).toBe(false);
  });

  it("在前排時 lib 為 false", () => {
    const s = libOf(run(lineup, 0, "d1", mode));
    expect(s.pos).toBe(3);
    expect(s.lib).toBeFalsy();
  });
});

describe("d. checkLegal", () => {
  const legalSpots = () => {
    const p = (pos, x, y) => ({ pos, e: { id: `p${pos}`, name: `${pos}號` }, xy: [x, y] });
    return [p(4, 0.2, 0.3), p(3, 0.5, 0.3), p(2, 0.8, 0.3), p(5, 0.2, 0.7), p(6, 0.5, 0.7), p(1, 0.8, 0.7)];
  };

  it("合法的接發站位回傳空陣列", () => {
    expect(checkLegal(legalSpots())).toEqual([]);
  });

  it("4號位站到 5號位後面，回傳一筆錯誤", () => {
    const spots = legalSpots().map((s) => (s.pos === 4 ? { ...s, xy: [0.2, 0.8] } : s));
    const bad = checkLegal(spots);
    expect(bad).toHaveLength(1);
    expect(bad).toMatchSnapshot();
  });

  it("預設定點的接發站位檢查結果", () => {
    const out = {};
    MODES.forEach((mode) => {
      const lineup = makeLineup(mode);
      for (let r = 0; r < 6; r++) {
        const res = run(lineup, r, "recv", mode);
        out[`${mode}.r${r}`] = res.ok ? checkLegal(res.spots) : res.reason;
      }
    });
    expect(out).toMatchSnapshot();
  });
});

describe("e. applyAction", () => {
  const base = (over = {}) => ({
    us: 0, them: 0, rot: 0, serving: false, serveCount: 0,
    serverId: null, page: "recv", marks: [], rallies: [], winner: null, ...over,
  });

  it("我方接發時得分：rot 加 1、serving 變 true", () => {
    const n = applyAction(base({ page: "atk" }), { page: "atk", mark: { kind: "v", playerId: "p2" } });
    expect(n.rot).toBe(1);
    expect(n.serving).toBe(true);
    expect(n.us).toBe(1);
    expect(n.page).toBe("serve");
  });

  it("我方發球時得分：rot 不變", () => {
    const n = applyAction(base({ serving: true, rot: 3, page: "atk" }), { page: "atk", mark: { kind: "v", playerId: "p2" } });
    expect(n.rot).toBe(3);
    expect(n.serving).toBe(true);
    expect(n.us).toBe(1);
  });

  it("24:24 後再得一分不會結束，領先 2 分才結束", () => {
    const win = { kind: "oppmiss", page: "def" };
    const a = applyAction(base({ us: 24, them: 24, serving: true, page: "def" }), win);
    expect(a.us).toBe(25);
    expect(a.winner).toBe(null);
    expect(a.page).not.toBe("done");
    const b = applyAction(a, win);
    expect(b.us).toBe(26);
    expect(b.winner).toBe("us");
    expect(b.page).toBe("done");
  });

  it("發球失誤", () => {
    const n = applyAction(base({ serving: true, page: "serve" }), { page: "serve", kind: "miss", serverId: "p1" });
    expect(n.them).toBe(1);
    expect(n.serving).toBe(false);
    expect(n.page).toBe("recv");
    expect(n.rallies[0].end).toBe("serveMiss");
    expect(n.rallies[0].serverId).toBe("p1");
    expect(n).toMatchSnapshot();
  });

  it("攻擊得分", () => {
    const n = applyAction(base({ serving: true, page: "atk" }), { page: "atk", mark: { kind: "v", playerId: "p2" } });
    expect(n.rallies[0].end).toBe("atkPoint");
    expect(n.rallies[0].won).toBe(true);
    expect(n).toMatchSnapshot();
  });

  it("對方失誤", () => {
    const n = applyAction(base({ page: "recv" }), { page: "recv", kind: "oppmiss" });
    expect(n.us).toBe(1);
    expect(n.rot).toBe(1);
    expect(n.rallies[0].end).toBe("oppMiss");
    expect(n).toMatchSnapshot();
  });

  it("攔網得分", () => {
    const n = applyAction(base({ serving: true, page: "def" }), { page: "def", kind: "blockPoint", by: "p3" });
    expect(n.us).toBe(1);
    expect(n.rallies[0].end).toBe("blockPoint");
    expect(n.rallies[0].blockBy).toBe("p3");
    expect(n).toMatchSnapshot();
  });
});

describe("f. recognize", () => {
  const seg = (a, b, n) => Array.from({ length: n }, (_, i) => [a[0] + ((b[0] - a[0]) * i) / (n - 1), a[1] + ((b[1] - a[1]) * i) / (n - 1)]);

  it("圓 → o", () => {
    const pts = Array.from({ length: 25 }, (_, i) => {
      const t = (i / 24) * 2 * Math.PI;
      return [0.5 + 0.2 * Math.cos(t), 0.5 + 0.2 * Math.sin(t)];
    });
    expect(recognize(pts)).toBe("o");
  });

  it("勾（先往下再往右上）→ v", () => {
    const pts = [...seg([0.3, 0.4], [0.4, 0.6], 5), ...seg([0.4, 0.6], [0.7, 0.2], 6).slice(1)];
    expect(recognize(pts)).toBe("v");
  });

  it("斜線 → x", () => {
    expect(recognize(seg([0.2, 0.2], [0.8, 0.8], 10))).toBe("x");
  });

  it("只有 2 個點 → null", () => {
    expect(recognize([[0.1, 0.1], [0.9, 0.9]])).toBe(null);
  });
});

describe("g. upgradeSave", () => {
  it("沒有 v 的舊存檔升級到 STORAGE_V，且至少有一隊", () => {
    const legacy = {
      roster: [
        { id: "a", name: "安", role: "舉球" },
        { id: "b", name: "佾", role: "大砲" },
      ],
      court: ["a", "b", null, null, null, null],
      anchors: JSON.parse(JSON.stringify(DEFAULT_ANCHORS)),
    };
    const d = upgradeSave(JSON.stringify(legacy));
    expect(d.v).toBe(STORAGE_V);
    expect(d.teams.length).toBeGreaterThanOrEqual(1);
    expect(d).toMatchSnapshot();
  });

  it("v 比 STORAGE_V 大的存檔回傳 null", () => {
    expect(upgradeSave(JSON.stringify({ v: STORAGE_V + 1, teams: [] }))).toBe(null);
  });
});
