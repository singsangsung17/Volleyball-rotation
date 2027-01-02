export const REACH = {
  fast: { key: "fastSteps", name: "快球", usual: 1, levels: [
    { value: 0, r: 0, name: "還不穩", say: "打到身上也不穩" },
    { value: 1, r: 8, name: "身邊", say: "身體旁邊的接得到" },
    { value: 2, r: 11, name: "一步", say: "跨一步接得到" },
    { value: 3, r: 16, name: "一大步", say: "跨大步接得到" },
  ] },
  slow: { key: "steps", name: "慢球", usual: 2, levels: [
    { value: 1, r: 11, name: "一步", say: "動作穩定" },
    { value: 2, r: 22, name: "兩步", say: "動作+腳步穩定" },
    { value: 3, r: 27, name: "三步", say: "動作+腳步穩定" },
    { value: 4, r: 33, name: "三步以上", say: "動作+腳步穩定" },
  ] },
};

export const paceOf = (scene) => (scene === "recv" ? "slow" : "fast");

export const reachLevel = (e, pace) => {
  const { key, usual, levels } = REACH[pace];
  return levels.find((x) => x.value === (e || {})[key]) || levels.find((x) => x.value === usual);
};

export const isSure = (e, pace) => REACH[pace].levels.some((x) => x.value === (e || {})[REACH[pace].key]);

export const reachArea = (e, pace, guess = true) => {
  const sure = isSure(e, pace);
  const { r } = reachLevel(e, pace);
  return r && (sure || guess) ? { r, sure } : null;
};
