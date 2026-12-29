export const ABILITIES = [
  { k: "rcv", name: "接發球", levels: ["常常送到舉球頭上", "大多能起球，但常常不到位", "常常噴掉"] },
  { k: "dig", name: "防守", levels: ["常常能防起來、還能組織", "碰得到，但起得不穩", "反應不過來"] },
  { k: "atk", name: "攻擊", levels: ["能打出線路、會找空檔", "能過網，但線路單一", "常常打不過網"] },
  { k: "fix", name: "處理球", levels: ["球舉得不好，還是打得出威脅", "球舉得不好，至少打得過去", "球舉得不好，就常常掛網或出界"] },
  { k: "bck", name: "後排攻擊", levels: ["打得出來、有威脅", "打得過去", "還不會"] },
  { k: "blk", name: "攔網", levels: ["能判斷、跟隊友併攏", "跳得起來，但常常漏", "時機和手型都還不對"] },
  { k: "ftw", name: "腳步", levels: ["都來得及", "有時候慢半拍", "常常來不及"] },
  { k: "srv", name: "發球", levels: ["穩定又有威脅", "大多發得過", "常常失誤"] },
  { k: "set", name: "舉球", levels: ["能分配、能舉快攻", "能推到大砲", "還不會"] },
  { k: "iq", name: "觀念與跑位", short: "觀念", levels: ["自己知道、還會叫別人", "提醒了會跑", "常常站錯、不知道去哪"] },
  { k: "std", name: "比賽穩定度", short: "穩定", levels: ["關鍵分也穩", "有時會亂", "一上場就亂"] },
];
export const LEVELS = [[3, "強"], [2, "普通"], [1, "弱"], [0, "不確定"]];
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
export const levelOf = (e, k) => (e.ability && e.ability[k]) || 0;
export const withLevel = (e, k, v) => {
  const ability = { ...(e.ability || {}) };
  if (v) ability[k] = v; else delete ability[k];
  return { ability };
};

export const wishOf = (e, pos) =>
  (e.wish1 === pos ? "第一志願" : e.wish2 === pos ? "第二志願" : (e.can || []).includes(pos) ? "你覺得能打" : null);
export const positionsOf = (e) => POSITION_KEYS.filter((p) => wishOf(e, p));

export const needsAbility = (e, k) => {
  const mine = positionsOf(e);
  if (mine.some((p) => POSITIONS[p].need.includes(k))) return true;
  return EVERYONE.includes(k) && !(k === "srv" && mine.length === 1 && mine[0] === "自由");
};
export const whoNeeds = (k) =>
  (EVERYONE.includes(k) ? "每個位置都要看。" : `${POSITION_KEYS.filter((p) => POSITIONS[p].need.includes(k)).join("、")}要看。`);

const score = (e, k) => [1, 0, 2, 3][levelOf(e, k)];
export const rankForPosition = (roster, pos, first) => {
  const need = POSITIONS[pos].need;
  const cols = need.includes(first) ? [first, ...need.filter((k) => k !== first)] : need;
  return roster.filter((e) => wishOf(e, pos)).sort((a, b) => {
    const k = cols.find((c) => score(a, c) !== score(b, c));
    return k ? score(b, k) - score(a, k) : 0;
  });
};
export const orderForAbility = (roster, k) =>
  [...roster].sort((a, b) => (levelOf(a, k) ? 1 : 0) - (levelOf(b, k) ? 1 : 0) || levelOf(b, k) - levelOf(a, k)).map((e) => e.id);
