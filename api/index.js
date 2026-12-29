import { createShareApp } from "../server/src/shareApp.js";
import { CODE_MIN, ShareService } from "../server/src/share.js";
import { openShareDb, settingsFrom, setupProblem } from "../server/src/shareDb.js";

const readSettings = () => {
  try {
    return settingsFrom(process.env);
  } catch {
    console.error("DATABASE_URL 的格式不對");
    return null;
  }
};
const settings = readSettings();
const { pool, prepare } = settings ? openShareDb(settings) : { pool: null, prepare: null };

export default createShareApp(new ShareService(pool, { code: settings ? (process.env.SHARE_CODE || "").trim().replace(/^["']|["']$/g, "") : "", prepare: prepare || undefined, problem: setupProblem(process.env, CODE_MIN) }));
