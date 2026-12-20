import path from "node:path";
import { readFile, realpath } from "node:fs/promises";
import { db, one } from "./db.js";
import { register } from "./auth.js";
import { check } from "./validation.js";
import { event } from "./projects.js";
const root = process.argv[2];
const key = (v) => v?.$oid || v;
const time = (v) => new Date(v?.$date || v);
const read = async (name) =>
  JSON.parse(await readFile(path.join(root, name + ".json"), "utf8"));
const statuses = {
  pending: "Pending",
  under_review: "Pending",
  resubmit: "Revision",
  rejected: "Rejected",
  reviewed: "Reviewed",
  approved: "Approved",
};
async function migrate(tx) {
  check(
    root && process.env.ADMIN_EMAIL && process.env.ADMIN_PASSWORD,
    "Supply export directory, ADMIN_EMAIL and ADMIN_PASSWORD",
  );
  check(
    !(await one(tx, "SELECT id FROM users LIMIT 1")),
    "Target must be empty",
  );
  const users = new Map(),
    projects = new Map();
  for (const u of await read("users")) {
    check(
      ["teacher", "student"].includes(u.role) &&
        /^\$2[aby]\$\d\d\$.{53}$/.test(u.password),
      "Expected existing bcrypt hashes and known roles",
    );
    const dep = await one(
      tx,
      "INSERT INTO departments(name) VALUES($1) ON CONFLICT(name) DO UPDATE SET name=excluded.name RETURNING id",
      u.department?.trim() || "Unspecified",
    );
    const row = await one(
      tx,
      "INSERT INTO users(name,email,password,role,department,enrollment,created,active) VALUES($1,$2,$3,$4,$5,$6,$7,$8) RETURNING id",
      u.name,
      u.email.toLowerCase(),
      u.password,
      u.role === "teacher" ? "faculty" : "student",
      dep.id,
      u.enrollmentId || null,
      time(u.createdAt),
      u.role === "student",
    );
    users.set(key(u._id), row.id);
  }
  const admin = await register(
    tx,
    {
      name: "Administrator",
      email: process.env.ADMIN_EMAIL,
      password: process.env.ADMIN_PASSWORD,
      department: 1,
    },
    "admin",
  );
  const directory = await realpath(path.join(root, "uploads"));
  for (const p of await read("projects")) {
    const owner = users.get(key(p.student));
    const guide = users.get(key(p.assignedTeacher));
    check(
      owner &&
        (!p.assignedTeacher || guide) &&
        p.versions.length &&
        p.currentVersion ===
          Math.max(...p.versions.map((v) => v.versionNumber)),
      "Invalid project references or current version",
    );
    const row = await one(
      tx,
      "INSERT INTO projects(title,description,category,owner,guide,deadline,created) VALUES($1,$2,$3,$4,$5,$6,$7) RETURNING id",
      p.title,
      p.description,
      p.category || "General",
      owner,
      guide || null,
      time(p.deadline || p.createdAt)
        .toISOString()
        .slice(0, 10),
      time(p.createdAt),
    );
    projects.set(key(p._id), row.id);
    for (const v of p.versions) {
      const target = await realpath(
        path.join(directory, path.win32.basename(v.filePath)),
      );
      check(path.dirname(target) === directory, "Invalid source file path");
      const bytes = await readFile(target);
      check(!v.fileSize || v.fileSize === bytes.length, "File size mismatch");
      const uploaded = time(v.uploadedAt);
      await one(
        tx,
        "INSERT INTO versions(project,number,author,created,due,filename,bytes,notes,rubric,status) SELECT $1,$2,$3,$4,$5,$6,$7,$8,rubric,$9 FROM settings",
        row.id,
        v.versionNumber,
        owner,
        uploaded,
        new Date(+uploaded + 7 * 86400000),
        path.win32.basename(v.fileName),
        bytes,
        v.notes || "Imported",
        p.currentVersion === v.versionNumber ? statuses[p.status] : "Reviewed",
      );
    }
    await one(
      tx,
      "INSERT INTO members(project,person) VALUES($1,$2)",
      row.id,
      owner,
    );
    await event(
      tx,
      row.id,
      admin.id,
      "Imported " +
        key(p._id) +
        " • original status " +
        p.status +
        " • original project marks " +
        (p.marks ?? "ungraded") +
        (p.deadline ? "" : " • missing deadline, using creation date"),
    );
  }
  for (const r of await read("reviews")) {
    await one(
      tx,
      "INSERT INTO reviews(project,number,reviewer,created,decision,feedback,scores,total,maximum) VALUES($1,$2,$3,$4,$5,$6,'[]',$7,100)",
      projects.get(key(r.project)),
      r.versionReviewed,
      users.get(key(r.teacher)),
      time(r.createdAt),
      r.status,
      [r.comment, r.feedback].filter(Boolean).join("\n"),
      r.marks ?? null,
    );
  }
}
try {
  await db.transaction(migrate);
  console.log(
    "Import committed. Verify faculty identities before enabling accounts.",
  );
} catch (e) {
  console.error(
    "Import rolled back.",
    e.publicStatus ? e.message : e.code || e.name,
  );
  process.exitCode = 1;
} finally {
  await db.close();
}
