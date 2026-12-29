import mysql from "mysql2/promise";
import { createApp } from "./app.js";
import { SaveRepository } from "./repository.js";

const { API_PORT = "3000", DB_HOST = "localhost", DB_PORT = "3306", DB_NAME, DB_USER, DB_PASSWORD } = process.env;

const missing = Object.entries({ DB_NAME, DB_USER, DB_PASSWORD }).filter(([, v]) => !v).map(([k]) => k);
if (missing.length) {
  console.error(`缺少環境變數：${missing.join("、")}`);
  process.exit(1);
}

const pool = mysql.createPool({
  host: DB_HOST, port: Number(DB_PORT), database: DB_NAME, user: DB_USER, password: DB_PASSWORD,
  charset: "utf8mb4", connectionLimit: 5,
});

const app = createApp(new SaveRepository(pool), () => pool.query("SELECT 1"));
const server = app.listen(Number(API_PORT), (err) => {
  if (err) {
    console.error(err);
    process.exit(1);
  }
  console.log(`API 已啟動，port ${API_PORT}`);
});

const stop = () => server.close(() => pool.end().finally(() => process.exit(0)));
process.on("SIGTERM", stop);
process.on("SIGINT", stop);
