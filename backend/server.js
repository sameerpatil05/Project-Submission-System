import express from "express";
import multer from "multer";
import { rateLimit } from "express-rate-limit";
import path from "node:path";
import { db, one } from "./db.js";
import { register, login, session, current, token } from "./auth.js";
import { check, int } from "./validation.js";
import { accessible, change, create } from "./projects.js";
import { administer } from "./admin.js";
import { state, departments } from "./state.js";
const app = express();
const host = process.env.HOST || "127.0.0.1";
if (process.env.RENDER_EXTERNAL_URL) app.set("trust proxy", 1);
app.disable("x-powered-by");
app.use((req, res, next) => {
  res.set({
    "X-Content-Type-Options": "nosniff",
    "Content-Security-Policy":
      "default-src 'self'; frame-ancestors 'none'; object-src 'none'; form-action 'self'; base-uri 'none'",
    "Cache-Control": "no-store",
  });
  if (req.method === "POST")
    check(
      req.get("X-ProjectHub") === "1" &&
        (!req.get("Origin") ||
          req.get("Origin") ===
            (process.env.RENDER_EXTERNAL_URL ||
              req.protocol + "://" + req.get("host"))),
      "Same-origin request required",
      403,
    );
  next();
});
app.use(express.static("frontend"));
app.get("/icons.js", (req, res) =>
  res.sendFile(path.resolve("node_modules/lucide/dist/umd/lucide.min.js")),
);
app.get("/inter.woff2", (req, res) =>
  res.sendFile(
    path.resolve(
      "node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
    ),
  ),
);
app.use(express.json({ limit: "64kb" }));
const api = express.Router();
app.use("/api", api);
api.get("/health", async (req, res) =>
  res.json(await one(db, "SELECT 'OK' AS status")),
);
api.get("/state", async (req, res) =>
  res.json(
    await db.transaction(async (tx) => {
      const user = await current(tx, req);
      return user ? state(tx, user) : { departments: await departments(tx) };
    }),
  ),
);
const cookie = {
  httpOnly: true,
  sameSite: "strict",
  secure: process.env.COOKIE_SECURE === "true",
  path: "/",
};
api.post(
  ["/auth/login", "/auth/register"],
  rateLimit({
    windowMs: 600000,
    limit: 30,
    message: { message: "Try again in ten minutes" },
  }),
  async (req, res) => {
    const signup = req.path.endsWith("register");
    const key = await db.transaction(async (tx) => {
      const u = await (signup ? register : login)(tx, req.body || {});
      return session(tx, u.id);
    });
    res
      .cookie("ph", key, { ...cookie, maxAge: 28800000 })
      .status(signup ? 201 : 200)
      .json({ ok: true });
  },
);
api.post("/auth/logout", async (req, res) => {
  await one(db, "DELETE FROM sessions WHERE token=$1", token(req));
  res.clearCookie("ph", cookie).json({ ok: true });
});
const protect = (handler) => async (req, res) => {
  const result = await db.transaction(async (tx) => {
    const user = await current(tx, req);
    check(user, "Sign in again", 401);
    return handler(tx, user, req.params, req.body || {}, req.file);
  });
  if (result?.bytes)
    return res
      .attachment(result.filename)
      .type("application/octet-stream")
      .send(Buffer.from(result.bytes));
  res.json(result || { ok: true });
};
api.post(
  "/admin/:action",
  protect((tx, u, { action }, b) => administer(tx, u, action, b)),
);
api.post(
  "/projects",
  protect((tx, u, params, b) => create(tx, u, b)),
);
api.post(
  "/read",
  protect(async (tx, u) => {
    const { notices } = await state(tx, u);
    await one(
      tx,
      "INSERT INTO receipts(person,key) SELECT $1,unnest($2::text[]) ON CONFLICT DO NOTHING",
      u.id,
      notices.map((n) => n.key),
    );
  }),
);
api.get(
  "/projects/:id/files/:number",
  protect(async (tx, u, { id, number }) => {
    await accessible(tx, u, id);
    const file = await one(
      tx,
      "SELECT filename,bytes FROM versions WHERE project=$1 AND number=$2",
      id,
      int(number),
    );
    check(file, "File unavailable", 404);
    return file;
  }),
);
const upload = multer({
  limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 3, fieldSize: 6000 },
}).single("projectFile");
api.post(
  "/projects/:id/version",
  rateLimit({
    windowMs: 60000,
    limit: 12,
    message: { message: "Upload limit reached" },
  }),
  async (req, res, next) => {
    const u = await current(db, req);
    check(u?.role === "student", "Student access required", 403);
    await accessible(db, u, req.params.id);
    upload(req, res, next);
  },
);
api.post(
  "/projects/:id/:action",
  protect(async (tx, u, { id, action }, b, f) =>
    change(tx, u, await accessible(tx, u, id), action, b, f),
  ),
);
app.use((req, res) => res.status(404).json({ message: "Route not found" }));
app.use((e, req, res, next) => {
  if (e.publicStatus)
    return res.status(e.publicStatus).json({ message: e.message });
  if (e.code === "23505")
    return res.status(409).json({ message: "Already registered or added" });
  if (e.code === "LIMIT_FILE_SIZE" || e.status === 413)
    return res.status(413).json({ message: "Upload too large" });
  if (
    e instanceof multer.MulterError ||
    e.code === "23503" ||
    e.status === 400 ||
    (req.is("multipart/form-data") && !e.code)
  )
    return res.status(400).json({ message: "Invalid request or file" });
  console.error(req.method, req.path, e.code || e.name);
  res.status(500).json({ message: "Could not complete request" });
});
const port = int(process.env.PORT || 5000, 65535);
const server = app.listen(port, host, () =>
  console.log(
    "Open " +
      (process.env.RENDER_EXTERNAL_URL || "http://" + host + ":" + port),
  ),
);
server.on("error", async (e) => {
  console.error("Cannot start", e.code, "Check PORT in .env");
  await db.close();
  process.exitCode = 1;
});
for (const signal of ["SIGINT", "SIGTERM"])
  process.once(signal, () =>
    server.close(async () => {
      await db.close();
    }),
  );
