import {
  mkdtemp,
  mkdir,
  readFile,
  writeFile,
  copyFile,
} from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomUUID } from "node:crypto";
import { execFileSync } from "node:child_process";

// Always use a new synthetic database. Never read the developer's data directory.
process.env.DATA_DIR = await mkdtemp(
  path.join(tmpdir(), "projecthub-preview-"),
);
execFileSync(process.execPath, ["backend/seed.js"], {
  env: { ...process.env, DEMO_PASSWORD: randomUUID() },
});
const { db, one } = await import("../backend/db.js");
const { state } = await import("../backend/state.js");
await mkdir("docs", { recursive: true });
try {
  const snapshot = {};
  for (const role of ["student", "admin", "faculty"]) {
    const user = await one(
      db,
      "SELECT id,name,email,role,department FROM users WHERE email=$1",
      role + "@hub.test",
    );
    snapshot[role] = await state(db, user);
  }
  await writeFile("docs/sample.json", JSON.stringify(snapshot));
} finally {
  await db.close();
}
for (const file of ["components.js", "dashboard.js", "pages.js", "mark.svg"])
  await copyFile("frontend/" + file, "docs/" + file);
for (const [src, dest] of [
  ["lucide/dist/umd/lucide.min.js", "icons.js"],
  ["lucide/LICENSE", "lucide-license.txt"],
  [
    "@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
    "inter.woff2",
  ],
  ["@fontsource-variable/inter/LICENSE", "inter-license.txt"],
])
  await copyFile("node_modules/" + src, "docs/" + dest);
const source = (name) => readFile("frontend/" + name, "utf8");
await writeFile(
  "docs/index.html",
  (await source("index.html"))
    .replace("/mark.svg", "mark.svg")
    .replace("/icons.js", "icons.js")
    .replace("app.js", "preview.js")
    .replace(
      "<body>",
      '<body><div class="demo">Read-only demo <select aria-label="View as" id="role"><option value="student">Student</option><option value="faculty">Faculty</option><option value="admin">Administrator</option></select></div>',
    ),
);
await writeFile(
  "docs/style.css",
  (await source("style.css")).replace("/inter.woff2", "inter.woff2") +
    "\n.demo{position:sticky;top:0;z-index:5;display:flex;align-items:center;justify-content:center;gap:12px;background:#d5f4ed;color:#10584c;height:52px;font-weight:600}.demo select{width:auto;padding:6px}aside{top:52px}",
);
const app = await source("app.js");
const ui = app
  .slice(
    app.indexOf("import { auth"),
    app.indexOf('document.addEventListener("click"'),
  )
  .replace(
    'const d = await request("state");',
    "const d = snapshot[role.value];",
  )
  .replace("    icons();", "    readOnly(); icons();");
await writeFile(
  "docs/preview.js",
  ui + (await readFile("preview/controls.js", "utf8")),
);
