export const REACH = {
  fast: { key: "fastSteps", name: "快球", usual: 1, levels: [
    { value: 0, r: 0, name: "還不穩", say: "打在身上也不一定接得起來" },
    { value: 1, r: 8, name: "身邊", say: "身體旁邊的接得到" },
    { value: 2, r: 11, name: "一步", say: "跨一步接得到" },
    { value: 3, r: 16, name: "一大步", say: "跨一大步也接得到" },
  ] },
  slow: { key: "steps", name: "慢球", usual: 2, levels: [
    { value: 1, r: 11, name: "一步", say: "一步內接得到" },
    { value: 2, r: 22, name: "兩步", say: "跑兩步接得到" },
    { value: 3, r: 27, name: "三步", say: "跑三步也接得到" },
  ] },
};

export const paceOf = (scene) => (scene === "recv" ? "slow" : "fast");

export const reachLevel = (e, pace) => {
  const { key, usual, levels } = REACH[pace];
  return levels.find((x) => x.value === (e || {})[key]) || levels.find((x) => x.value === usual);
};

export const reachRadius = (e, pace, guess = true) => {
  if (!guess && !(e && Number.isInteger(e[REACH[pace].key]))) return 0;
  return reachLevel(e, pace).r;
};
