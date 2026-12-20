import test from "node:test";
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { mkdtemp, mkdir, writeFile } from "node:fs/promises";
import path from "node:path";
import { tmpdir } from "node:os";
import bcrypt from "bcryptjs";
import { spawnSync } from "node:child_process";
test("offline import rolls back on missing file, preserves marks and refuses a second import", async () => {
  const dir = await mkdtemp(path.join(tmpdir(), "ph-import-"));
  process.env.DATA_DIR = path.join(dir, "data");
  const env = {
    ...process.env,
    ADMIN_EMAIL: "admin@example.test",
    ADMIN_PASSWORD: randomBytes(16).toString("hex"),
  };
  const run = () =>
    spawnSync(process.execPath, ["backend/import.js", dir], { env }).status;
  const save = (key, data) =>
    writeFile(path.join(dir, key + ".json"), JSON.stringify(data));
  const createdAt = { $date: "2025-01-01T00:00:00Z" };
  const password = await bcrypt.hash(randomBytes(16).toString("hex"), 10);
  await save(
    "users",
    ["student", "teacher"].map((role) => ({
      _id: { $oid: role },
      role,
      email: role + "@example.test",
      name: role,
      createdAt,
      password,
    })),
  );
  await save("projects", [
    {
      _id: "p",
      student: "student",
      assignedTeacher: "teacher",
      title: "Pilot",
      description: "Report",
      createdAt,
      status: "approved",
      marks: 87,
      currentVersion: 1,
      versions: [
        {
          versionNumber: 1,
          filePath: "C:\\legacy\\doc.txt",
          fileName: "doc.txt",
          uploadedAt: createdAt,
        },
      ],
    },
  ]);
  await save("reviews", [
    {
      project: "p",
      versionReviewed: 1,
      teacher: "teacher",
      status: "approved",
      comment: "Good",
      marks: 87,
      createdAt,
    },
  ]);
  await mkdir(path.join(dir, "uploads"));
  assert.equal(run(), 1);
  await writeFile(path.join(dir, "uploads", "doc.txt"), "Report");
  assert.equal(run(), 0);
  assert.equal(run(), 1);
  const { one, db } = await import("../backend/db.js");
  try {
    assert.equal(+(await one(db, "SELECT total FROM reviews")).total, 87);
    assert.equal(
      (await one(db, "SELECT active FROM users WHERE role='faculty'")).active,
      false,
    );
  } finally {
    await db.close();
  }
});
