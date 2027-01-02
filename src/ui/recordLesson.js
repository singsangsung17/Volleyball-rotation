import { QUICK } from "../domain/match/quick.js";

export const MEANS = {
  usKill: "我們打過去，對方接不起來",
  oppMiss: "對方自己失誤，例如發球掛網",
  themKill: "對方打得好，我們接不起來",
  usGift: "我們自己失誤，例如發球出界",
};
export const nameOfEnd = (k) => QUICK[k].label;

export const LESSON = [
  { ball: "我們扣球，球落在對方場內。", end: "usKill", why: "我們打過去，對方接不起來。接著點是誰打下的。" },
  { ball: "對方發球，球掛在網子上。", end: "oppMiss", why: "對方自己失誤，我們沒有打下那一球。這一種不用點是誰。" },
  { ball: "對方扣得很重，我們碰到了，球還是飛出去。", end: "themKill", why: "對方打得好，我們接不起來。接著點是在誰那裡丟的。" },
  { ball: "我們發球，球飛出場外。", end: "usGift", why: "我們自己失誤。會再問怎麼失誤的，這一球按「發球」。" },
  { ball: "球輕輕掉在兩個人中間，兩個人互看，都沒有喊。", end: "usGift", why: "這是我們自己可以改的。會再問怎麼失誤的，這一球按「沒喊到」。" },
];
