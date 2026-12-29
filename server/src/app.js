import express from "express";
import { isSave } from "./mapping.js";
import { AlreadySaved, VersionConflict } from "./repository.js";

export const createApp = (repo, ping) => {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "20mb" }));

  app.get("/api/health", async (req, res) => {
    try {
      await ping();
      res.json({ ok: true });
    } catch {
      res.status(503).json({ ok: false, error: "資料庫連不上" });
    }
  });

  app.get("/api/save", async (req, res) => {
    const data = await repo.load();
    if (!data) return res.status(404).json({ error: "資料庫裡還沒有存檔" });
    return res.set("Cache-Control", "no-store").json(data);
  });

  app.put("/api/save", async (req, res) => {
    if (!isSave(req.body)) return res.status(400).json({ error: "存檔格式不對" });
    try {
      await repo.save(req.body, { onlyIfEmpty: req.get("If-None-Match") === "*" });
      return res.status(204).end();
    } catch (err) {
      if (err instanceof AlreadySaved) return res.status(412).json({ error: "資料庫裡已經有存檔" });
      if (err instanceof VersionConflict) return res.status(409).json({ error: "資料庫裡的存檔版本比較新" });
      throw err;
    }
  });

  app.use("/api", (req, res) => res.status(404).json({ error: "沒有這個路徑" }));

  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err.status && err.status < 500) return res.status(err.status).json({ error: "請求內容不對" });
    console.error(err);
    return res.status(500).json({ error: "伺服器發生錯誤" });
  });

  return app;
};
