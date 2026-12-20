import { PGlite } from "@electric-sql/pglite";
import { readFile, mkdir } from "node:fs/promises";
import path from "node:path";
const dir = path.resolve(process.env.DATA_DIR || "data");
if (dir.startsWith(path.resolve("frontend")))
  throw Error("Keep DATA_DIR outside frontend");
await mkdir(dir, { recursive: true });
export const db = new PGlite(dir);
export const rows = async (c, sql, ...params) =>
  (await c.query(sql, params)).rows;
export const one = async (...args) => (await rows(...args))[0];
await db.transaction(async (tx) => {
  await tx.exec(
    "CREATE TABLE IF NOT EXISTS migrations(version int PRIMARY KEY)",
  );
  if (!(await one(tx, "SELECT 1 FROM migrations WHERE version=1"))) {
    await tx.exec(
      await readFile(new URL("./001.sql", import.meta.url), "utf8"),
    );
    await tx.exec("INSERT INTO migrations VALUES(1)");
  }
});
