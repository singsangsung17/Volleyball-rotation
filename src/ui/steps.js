import { pubState, squadName, squadsOn } from "../domain/practice/squads.js";

const SETUP = ["加球員", "選陣形", "排六個人"];
export const setupStep = (team) => {
  const named = team.roster.filter((e) => e.name).length;
  const empty = team.court.filter((id) => !id).length;
  if (named < 6) return { names: SETUP, at: 0, go: "players", text: named ? `現在有 ${named} 個人，至少要 6 個。在「新增球員」加上其他人。` : "把全隊的名字一次貼上，按「一次新增」。背號和身高可以之後再補。", button: "去加球員" };
  if (!team.mode) return { names: SETUP, at: 1, go: "setup", text: "你們平常打哪一種陣形？在下面黃色那一塊點一個，之後可以改。", button: "去選陣形" };
  if (empty) return { names: SETUP, at: 2, go: "setup", text: `還有 ${empty} 格沒排人。點球場上的圓圈，再點名字。`, button: "去排人" };
  return { names: SETUP, at: 3, text: "陣容排好了，接下來要做什麼？" };
};

const PRACTICE = ["排練習日", "分隊", "排每一隊", "發布"];
export const practiceStep = (practice, roster, date) => {
  if (!date) return { names: PRACTICE, at: 0, text: "按「排練習日」，點你們每週固定練習的星期幾。" };
  const { teams } = squadsOn(practice, roster, date);
  if (!teams.length || teams.some((t) => !t.ids.length)) return { names: PRACTICE, at: 1, text: teams.length ? `${squadName(teams.findIndex((t) => !t.ids.length))}還沒有人。在「記錄」點名字，選要放進哪一隊。` : "先看誰會來，請假的點一下，再選要分成幾隊。", spot: teams.length ? "step-rest" : "step-squads", button: teams.length ? "去放人" : "去分隊" };
  const i = teams.findIndex((t) => t.lineup.court.some((id) => !id));
  const state = pubState(practice, roster, date);
  if (i >= 0 && state !== "same") {
    const empty = teams[i].lineup.court.filter((id) => !id).length;
    const few = teams[i].ids.length < 6;
    return { names: PRACTICE, at: 2, squad: i, text: few ? `${squadName(i)}只有 ${teams[i].ids.length} 個人，不夠 6 個。可以讓一個人放兩隊，或是先這樣發布。` : `${squadName(i)}還有 ${empty} 格沒排人。點球場上的圓圈，再點名字。`, button: few ? null : `去排${squadName(i)}` };
  }
  if (state !== "same") return { names: PRACTICE, at: 3, text: state === "none" ? "都排好了，按「發布給大家看」，學妹才看得到。" : "發布以後又改過，按「再發布一次」，學妹才看得到新的。", spot: "step-publish", button: "帶我去按" };
  return { names: PRACTICE, at: 4, text: "這次練習都排好了，大家看得到。有人臨時請假就回來改，改完再發布一次。" };
};

const MATCH = ["選比賽", "記一局", "看結果"];
export const matchStep = ({ game, sets, ready, member }) => {
  if (!game) return { names: MATCH, at: 0, text: "點下面的一場比賽。還沒有的話，按「＋ 新增比賽」。" };
  const done = sets.length;
  if (!done && !ready) return { names: MATCH, at: 1, text: "場上六個人還沒排滿，排滿才能記。按下面的「去排陣容」。" };
  if (!done) return { names: MATCH, at: 1, text: "往下選誰先發球，看場上六個人對不對，再按「跟場上一樣，開始」。" };
  return { names: MATCH, at: 2, text: `記好 ${done} 局了。結果在下面的「分數丟在哪」${member ? "" : "，最下面可以寫檢討"}。要記下一局，就選誰先發球。` };
};

export const GUIDE = [
  { title: "第一次用，只要做一次", lines: ["「球員」：把全隊的名字一次貼上", "「陣容」：先選陣形，再點圓圈排六個人", "右上角「⋯」→「大家一起更新」：把連結傳給學妹"], go: "players", button: "去球員" },
  { title: "每次練習前", lines: ["「練習」：看誰會來，選分成幾隊，點名字放進隊裡", "每一隊按「陣容和提醒」排人", "按「發布給大家看」，學妹就看得到自己在第幾隊"], go: "practice", button: "去練習" },
  { title: "記比賽", lines: ["「比賽」：新增一場，或點一場進去", "選誰先發球，按「跟場上一樣，開始」", "每一球結束，按怎麼得分或失分，再點名字", "打完對一下比分，按「一樣，存起來」"], go: "match", button: "去比賽" },
  { title: "打完以後", lines: ["「比賽」點那一場，看「分數丟在哪」", "往下寫檢討，按發布，學妹就看得到", "「球員」點名字，看每個人的進步"], go: "match", button: "去比賽" },
];
export const MEMBER_GUIDE = [
  { title: "練習前", lines: ["「練習」：看自己在第幾隊、從哪裡開始", "按「先發球、先接發怎麼走」，一球一球看自己站哪裡", "不能來的那天，在「我的請假」點一下"], go: "practice", button: "去練習" },
  { title: "幫忙記分", lines: ["「比賽」：點今天那一場", "選誰先發球，按「跟場上一樣，開始」", "每一球結束，按怎麼得分或失分，再點名字", "打完對一下比分，按「一樣，存起來」"], go: "match", button: "去比賽" },
  { title: "看自己的進步", lines: ["「我的」：跟之前的自己比，還有自己的好球"], go: "players", button: "去我的" },
];
