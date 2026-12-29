import { ROLE_LIST, BODY } from "../../foundation/constants.js";
import { ROSTER_LIMIT, newPlayer } from "./team.js";

export const IMPORT_FIELDS = [
  ["name", "名字"], ["number", "背號"], ["wish1", "第一志願"], ["wish2", "第二志願"], ["hand", "慣用手"],
  ...BODY.map(([k, label]) => [k, label]),
];
const LABEL = Object.fromEntries(IMPORT_FIELDS.map(([k, l]) => [k, l.split("（")[0]]));
const RANGE = { number: [0, 99], ...Object.fromEntries(BODY.map(([k, , lo, hi]) => [k, [lo, hi]])) };
const VALUE_KEYS = IMPORT_FIELDS.map(([k]) => k).filter((k) => k !== "name");

const half = (s) => String(s ?? "").normalize("NFKC").trim();

export const readTable = (text) => {
  const src = String(text || "").replace(/^\uFEFF/, "").replace(/\r\n?/g, "\n");
  const first = src.split("\n")[0];
  const cut = first.includes("\t") ? "\t" : first.includes(";") && !first.includes(",") ? ";" : ",";
  const rows = [];
  let row = [], cell = "", quoted = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (quoted) {
      if (ch !== '"') cell += ch;
      else if (src[i + 1] === '"') { cell += '"'; i++; }
      else quoted = false;
    } else if (ch === '"' && cell === "") quoted = true;
    else if (ch === cut) { row.push(cell); cell = ""; }
    else if (ch === "\n") { rows.push([...row, cell]); row = []; cell = ""; }
    else cell += ch;
  }
  rows.push([...row, cell]);
  return rows.map((r) => r.map((c) => c.trim())).filter((r) => r.some(Boolean));
};

const HEADS = [
  ["wish2", /第二|第2|志願2|次要|備選/],
  ["wish1", /第一|第1|志願|想打|想練|擅長|位置/],
  ["number", /背號|球衣|^號碼$/],
  ["hand", /慣用|左右手|右手|左手/],
  ["jump", /立定|跳遠/],
  ["reach", /摸高|指高|觸高/],
  ["height", /身高/],
  ["flex", /柔軟|前彎|體前/],
  ["sprint", /100(公尺|m|米)|百米|百公尺/i],
];
export const guessColumns = (head) => {
  const names = head.map((h) => half(h).replace(/\s+/g, ""));
  const col = {};
  const used = new Set();
  const take = (key, test) => {
    const i = names.findIndex((h, n) => !used.has(n) && test(h));
    if (i >= 0) { col[key] = i; used.add(i); }
  };
  take("name", (h) => /暱稱|綽號|稱呼|怎麼叫/.test(h));
  if (col.name === undefined) take("name", (h) => /姓名|名字|^name$/i.test(h) && !/隊名|緊急|家長|聯絡人/.test(h));
  HEADS.forEach(([key, re]) => take(key, (h) => re.test(h)));
  return Object.fromEntries(IMPORT_FIELDS.map(([k]) => [k, col[k] ?? null]));
};

const ROLE_WORDS = [
  ["自由", /自由|libero/i], ["舉球", /舉球|二傳|setter/i], ["攔中", /攔中|快攻|中間手/],
  ["副攻", /副攻|舉對|背飛/], ["大砲", /大砲|大炮|主攻/],
];
const rolesIn = (text) => ROLE_WORDS
  .map(([role, re]) => [role, half(text).search(re)])
  .filter(([role, at]) => at >= 0 && (role === "自由" || ROLE_LIST.includes(role)))
  .sort((a, b) => a[1] - b[1]).map(([role]) => role);

const readNumber = (key, text) => {
  const s = half(text);
  if (!s || /^(無|沒有|不知道|不確定|沒測過?|未測|[-—?？xX]+)$/.test(s)) return { value: null };
  const found = s.match(/-?\d+(\.\d+)?/);
  if (!found) return { bad: s };
  let n = Number(found[0]);
  if (["height", "reach", "jump"].includes(key) && n > 0 && n < 4 && /\.|m|公尺/i.test(s)) n = Math.round(n * 1000) / 10;
  const [lo, hi] = RANGE[key];
  if (n < lo || n > hi || (key === "number" && !Number.isInteger(n))) return { bad: s };
  return { value: n };
};

const readRow = (row, col) => {
  const at = (k) => (col[k] === null || col[k] === undefined ? "" : row[col[k]] || "");
  const fields = {};
  const skipped = [];
  const first = rolesIn(at("wish1"));
  const second = rolesIn(at("wish2"));
  if (at("wish1") && !first.length) skipped.push(`${LABEL.wish1}「${at("wish1")}」`);
  if (at("wish2") && !second.length) skipped.push(`${LABEL.wish2}「${at("wish2")}」`);
  if (first[0]) fields.wish1 = first[0];
  const next = [...second, ...first.slice(1)].find((r) => r !== fields.wish1);
  if (next) fields.wish2 = next;
  const hand = half(at("hand"));
  if (/左/.test(hand) !== /右/.test(hand)) fields.hand = /左/.test(hand) ? "左手" : "右手";
  else if (hand) skipped.push(`${LABEL.hand}「${hand}」`);
  Object.keys(RANGE).forEach((k) => {
    const got = readNumber(k, at(k));
    if (got.bad) skipped.push(`${LABEL[k]}「${got.bad}」`);
    else if (got.value !== null) fields[k] = got.value;
  });
  return { name: half(at("name")).replace(/\s+/g, " "), fields, skipped };
};

const sameAs = (name, roster) => {
  const exact = roster.find((e) => e.name === name);
  if (exact) return exact;
  const near = roster.filter((e) => e.name && e.name.length >= 2 && name.length === e.name.length + 1 && name.endsWith(e.name));
  return near.length === 1 ? near[0] : null;
};

export const readAnswers = (rows, col, roster) => {
  if (col.name === null || col.name === undefined) return [];
  const list = rows.map((r) => readRow(r, col)).filter((r) => r.name);
  return list.map((r, i) => {
    const old = sameAs(r.name, roster);
    const key = (x) => { const e = sameAs(x.name, roster); return e ? e.id : x.name; };
    const later = list.slice(i + 1).some((x) => key(x) === key(r));
    return { ...r, later, to: later ? "skip" : old ? old.id : "new" };
  });
};

export const planImport = (list, roster, overwrite) => {
  const next = roster.map((e) => ({ ...e }));
  const notes = list.map(() => []);
  const errors = list.map(() => null);
  let added = 0, updated = 0;
  const targets = new Set();
  list.forEach((r, i) => {
    if (r.to === "skip") return;
    let e = next.find((x) => x.id === r.to);
    if (r.to === "new") {
      if (next.some((x) => x.name === r.name)) { errors[i] = `已經有「${r.name}」了`; return; }
      if (next.length >= ROSTER_LIMIT) { errors[i] = `一隊最多 ${ROSTER_LIMIT} 人，加不進去`; return; }
      e = newPlayer({ name: r.name });
      next.push(e);
      added++;
    } else {
      if (!e) { errors[i] = "名單上找不到這個人"; return; }
      if (targets.has(e.id)) { errors[i] = `「${e.name}」已經有另一份答案了`; return; }
      targets.add(e.id);
    }
    let touched = 0;
    VALUE_KEYS.forEach((k) => {
      const v = r.fields[k];
      const was = e[k];
      const empty = was === null || was === undefined || was === "";
      if (v === undefined || v === was) return;
      if (!empty && !overwrite) { notes[i].push(`${LABEL[k]}留著原本的 ${was}`); return; }
      if (k === "number") {
        const taken = next.find((x) => x !== e && x.number === v);
        if (taken) { notes[i].push(`背號 ${v} 已經是「${taken.name}」的，沒有放`); return; }
      }
      if ((k === "wish1" && v === e.wish2) || (k === "wish2" && v === e.wish1)) {
        notes[i].push(`${LABEL[k]}和另一個志願一樣，沒有放`);
        return;
      }
      e[k] = v;
      touched++;
    });
    if (r.to !== "new" && touched) updated++;
  });
  return { roster: next, added, updated, notes, errors };
};

export const answerText = (fields) => VALUE_KEYS.filter((k) => fields[k] !== undefined).map((k) => `${LABEL[k]} ${fields[k]}`).join("・");
