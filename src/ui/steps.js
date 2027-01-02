export const setupStep = (team) => {
  const named = team.roster.filter((e) => e.name).length;
  const empty = team.court.filter((id) => !id).length;
  return { empty, at: named < 6 ? 0 : !team.mode ? 1 : empty ? 2 : 3 };
};

export const GUIDE = [
  { title: "第一次用，只要做一次", lines: ["照畫面填隊名、名字、哪幾天練習", "「球員」：補背號和身高，之後再填也可以", "右上角「設定」→「大家的連結」：把連結傳給學妹"], go: "players", button: "去球員" },
  { title: "每次練習前", lines: ["「練習」：選哪一天，看還有幾件沒弄，按下面的藍色按鈕", "誰請假點一下，再寫練什麼、要注意什麼，按「發給大家」", "練到最後點「分隊和站位」，換好人再按「發給大家」"], go: "practice", button: "去練習" },
  { title: "練完以後", lines: ["「練習」點「記顆數」，填每個人發進幾顆、接到位幾顆", "「分析」看每個人的變化"], go: "practice", button: "去練習" },
  { title: "排比賽的陣容", lines: ["「陣容」：第一次先選陣形", "點「缺人」，再點名字，就排進去", "想換人，點兩個名字就對調；要從別人開始發球，按「輪轉一格」"], go: "lineup", button: "去陣容" },
  { title: "記比賽", lines: ["「比賽」：新增一場，或點一場進去", "選誰先發球，按「跟場上一樣，開始」", "每一球結束，按怎麼得分或失分，再點名字", "打完對一下比分，按「一樣，存起來」"], go: "match", button: "去比賽" },
  { title: "打完以後", lines: ["「比賽」點那一場，看「分數丟在哪」", "往下寫檢討，按發布，學妹就看得到", "「分析」看全隊的趨勢，「球員」點名字看一個人"], go: "match", button: "去比賽" },
];
export const MEMBER_GUIDE = [
  { title: "練習前", lines: ["「練習」：看自己在第幾隊、從哪裡開始", "按「先發球、先接發怎麼走」，一球一球看自己站哪裡", "不能來的那天，點那一天再按「請假」"], go: "practice", button: "去練習" },
  { title: "比賽前", lines: ["「比賽」點「正式陣容」，一球一球看自己站哪裡", "想試排別的，按「我要試排」，只有你看得到"], go: "match", button: "去比賽" },
  { title: "幫忙記分", lines: ["「比賽」：點今天那一場", "選誰先發球，按「跟場上一樣，開始」", "每一球結束，按怎麼得分或失分，再點名字", "打完對一下比分，按「一樣，存起來」"], go: "match", button: "去比賽" },
  { title: "看自己的進步", lines: ["「我的」：練習和比賽的變化，還有自己的好球"], go: "players", button: "去我的" },
];
