export const ABILITIES = [
  { k: "srv", name: "發球" },
  { k: "rcv", name: "接發球" },
  { k: "atk", name: "攻擊" },
  { k: "set", name: "舉球" },
  { k: "std", name: "比賽穩定度", short: "穩定" },
  { k: "dig", name: "防守" },
  { k: "iq", name: "觀念與跑位", short: "觀念" },
  { k: "fix", name: "處理球" },
  { k: "bck", name: "後排攻擊" },
  { k: "blk", name: "攔網" },
  { k: "ftw", name: "腳步" },
];
export const POSITIONS = {
  舉球: { need: ["set", "iq", "ftw"], body: ["height", "reach"], say: "舉球穩定、場上判斷、折返跑。" },
  大砲: { need: ["fix", "dig", "rcv", "atk"], body: ["height", "reach"], say: "打修正處理球、拼防守、接發。" },
  攔中: { need: ["blk", "ftw", "srv", "atk", "iq"], body: ["height", "reach"], say: "非常吃攔網跟腳步；只管發球、攻擊、場上判斷，防守只要會接小球就好。" },
  副攻: { need: ["blk", "set", "atk", "bck"], body: ["height", "reach"], say: "攔網、第二舉球；最好能攻擊，會後排攻擊更好；接球不用特別好。" },
  自由: { need: ["rcv", "dig"], body: ["flex", "sprint"], say: "接發、防守要突出；發球、攻擊可以不看。" },
};
export const POSITION_KEYS = Object.keys(POSITIONS);
const EVERYONE = ["srv", "iq", "std"];

export const abilityOf = (k) => ABILITIES.find((x) => x.k === k);

export const wishOf = (e, pos) =>
  (e.wish1 === pos ? "第一志願" : e.wish2 === pos ? "第二志願" : null);
export const whoNeeds = (k) =>
  (EVERYONE.includes(k) ? "每個位置都要看。" : `${POSITION_KEYS.filter((p) => POSITIONS[p].need.includes(k)).join("、")}要看。`);

const ORDER = [1, 0, 2, 3];
export const rankForPosition = (roster, pos, first, levelOf) => {
  const need = POSITIONS[pos].need;
  const cols = need.includes(first) ? [first, ...need.filter((k) => k !== first)] : need;
  const score = (e, k) => ORDER[levelOf(e.id, k)];
  return roster.filter((e) => wishOf(e, pos)).sort((a, b) => {
    const k = cols.find((c) => score(a, c) !== score(b, c));
    return k ? score(b, k) - score(a, k) : 0;
  });
};
