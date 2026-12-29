import mysql from "mysql2/promise";

const RESERVED = ["", "sys", "test", "mysql", "information_schema", "performance_schema"];
const DEFAULT_DB = "volleyball";

const tidy = (v) => (v || "").trim().replace(/^['"]|['"]$/g, "").trim();

export const setupProblem = (raw, codeMin) => {
  const env = Object.fromEntries(Object.entries(raw).map(([k, v]) => [k, tidy(v)]));
  const names = [...(env.DATABASE_URL ? [] : ["TIDB_HOST", "TIDB_USER", "TIDB_PASSWORD"]), "SHARE_CODE"];
  const missing = names.filter((k) => !env[k]);
  if (missing.length === names.length) return null;
  if (missing.length) return `Vercel 還少填：${missing.join("、")}`;
  if (env.SHARE_CODE.length < codeMin) return `SHARE_CODE 太短，至少要 ${codeMin} 個字`;
  return null;
};

export const dbProblem = (err) => {
  const code = err && err.code;
  if (["ENOTFOUND", "EAI_AGAIN"].includes(code)) return "找不到資料庫，請檢查 Vercel 的 TIDB_HOST";
  if (code === "ER_ACCESS_DENIED_ERROR" || /user name prefix/i.test((err && err.message) || "")) return "資料庫的帳號或密碼不對，請檢查 Vercel 的 TIDB_USER 和 TIDB_PASSWORD";
  if (["ETIMEDOUT", "ECONNREFUSED"].includes(code)) return "資料庫沒有回應，請稍後再試";
  return null;
};

export const settingsFrom = (raw) => {
  const env = Object.fromEntries(["DATABASE_URL", "TIDB_HOST", "TIDB_PORT", "TIDB_USER", "TIDB_PASSWORD", "TIDB_DATABASE", "DB_TLS"].map((k) => [k, tidy(raw[k])]));
  const url = env.DATABASE_URL ? new URL(env.DATABASE_URL) : null;
  const name = url ? decodeURIComponent(url.pathname.slice(1)) : env.TIDB_DATABASE;
  const host = url ? url.hostname : env.TIDB_HOST;
  if (!host) return null;
  return {
    host,
    port: Number((url ? url.port : env.TIDB_PORT) || 4000),
    user: url ? decodeURIComponent(url.username) : env.TIDB_USER,
    password: url ? decodeURIComponent(url.password) : env.TIDB_PASSWORD,
    database: RESERVED.includes(name) ? DEFAULT_DB : name,
    charset: "utf8mb4",
    ...(env.DB_TLS === "off" ? { allowPublicKeyRetrieval: true } : { ssl: { minVersion: "TLSv1.2", rejectUnauthorized: true } }),
  };
};

export const openShareDb = (settings) => {
  const pool = mysql.createPool({ ...settings, connectionLimit: 3, maxIdle: 1, idleTimeout: 60000, connectTimeout: 10000 });
  const prepare = async (tables) => {
    const { database, ...rest } = settings;
    const cx = await mysql.createConnection(rest);
    try {
      await cx.query("CREATE DATABASE IF NOT EXISTS ?? CHARACTER SET utf8mb4", [database]);
      await cx.query("USE ??", [database]);
      for (const sql of tables) await cx.query(sql);
    } finally {
      await cx.end();
    }
  };
  return { pool, prepare };
};
