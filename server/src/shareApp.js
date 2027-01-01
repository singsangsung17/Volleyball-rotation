import express from "express";
import { ShareError } from "./share.js";
import { dbProblem } from "./shareDb.js";

export const shareRouter = (service) => {
  const router = express.Router();
  const token = (req) => (req.get("Authorization") || "").replace(/^Bearer /, "");
  const reply = (run) => async (req, res) => {
    res.set("Cache-Control", "no-store");
    try {
      res.json(await run(req));
    } catch (err) {
      if (err instanceof ShareError) return res.status(err.status).json({ error: err.message });
      throw err;
    }
  };
  const gate = (run) => reply((req) => {
    if (!service.ready) throw new ShareError(503, "還沒有設定好共用");
    return run(req);
  });
  const body = (req) => req.body || {};

  router.get("/status", reply(async () => ({ ready: service.ready && !service.problem, ...(service.problem ? { problem: service.problem } : {}) })));
  router.post("/start", gate((req) => service.start(body(req))));
  router.post("/teams", gate((req) => service.teams(body(req))));
  router.post("/recover", gate((req) => service.recover(body(req))));
  router.get("/me", gate((req) => service.hello(token(req))));
  router.post("/sync", gate((req) => service.sync(token(req), body(req))));
  router.post("/members", gate((req) => service.invite(token(req), body(req))));
  router.post("/members/:id/link", gate((req) => service.relink(token(req), req.params.id)));
  router.patch("/members/:id", gate((req) => service.setMember(token(req), req.params.id, body(req))));
  router.delete("/members/:id", gate((req) => service.revoke(token(req), req.params.id)));
  return router;
};

export const createShareApp = (service) => {
  const app = express();
  app.disable("x-powered-by");
  app.use(express.json({ limit: "4mb" }));
  app.use("/api/share", shareRouter(service));
  app.use((req, res) => res.status(404).json({ error: "沒有這個路徑" }));
  app.use((err, req, res, next) => {
    if (res.headersSent) return next(err);
    if (err.status && err.status < 500) return res.status(err.status).json({ error: "請求內容不對" });
    console.error(err.code || err.message);
    return res.status(500).json({ error: dbProblem(err) || "伺服器發生錯誤" });
  });
  return app;
};
