import mysql from "mysql2/promise";

const RESERVED = ["", "sys", "test", "mysql", "information_schema", "performance_schema"];
const DEFAULT_DB = "volleyball";

export const settingsFrom = (env) => {
  const url = env.DATABASE_URL ? new URL(env.DATABASE_URL.trim()) : null;
  const name = url ? decodeURIComponent(url.pathname.slice(1)) : (env.TIDB_DATABASE || "");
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
