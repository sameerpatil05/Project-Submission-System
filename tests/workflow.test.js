import { test } from "node:test";
import assert from "node:assert/strict";
import { spawn } from "node:child_process";
import { mkdtemp } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import { randomBytes } from "node:crypto";
import { once } from "node:events";
const password = randomBytes(16).toString("hex");
const env = {
  ...process.env,
  DATA_DIR: await mkdtemp(path.join(tmpdir(), "ph-")),
  DEMO_PASSWORD: password,
  PORT: "15879",
  COOKIE_SECURE: "false",
};
const run = (name) =>
  spawn(process.execPath, ["backend/" + name + ".js"], {
    env,
    stdio: ["ignore", "pipe", "inherit"],
  });
const start = async () => {
  const child = run("server");
  await Promise.race([
    once(child.stdout, "data"),
    once(child, "exit").then(() => {
      throw Error("startup failed");
    }),
  ]);
  return child;
};
function client() {
  let cookie = "";
  return async (route, body, status = 200) => {
    const form = body instanceof FormData;
    const res = await fetch("http://127.0.0.1:" + env.PORT + "/api/" + route, {
      headers: {
        cookie,
        "X-ProjectHub": "1",
        ...(form ? {} : { "Content-Type": "application/json" }),
      },
      method: body ? "POST" : "GET",
      body: form ? body : JSON.stringify(body),
    });
    if (res.headers.has("set-cookie"))
      cookie = res.headers.get("set-cookie").split(";")[0];
    const text = await res.text();
    assert.equal(res.status, status, route + " " + text.slice(0, 120));
    return res.headers.get("content-type").includes("json")
      ? JSON.parse(text)
      : text;
  };
}
test("role boundaries, team, evaluation and durable resubmission", async (t) => {
  assert.equal((await once(run("seed"), "exit"))[0], 0);
  let server = await start();
  t.after(() => server.kill());
  const [s, f, a, other, member] = Array.from({ length: 5 }, client);
  const email = "new@hub.test";
  await s(
    "auth/register",
    { name: "Sam", email, password, department: 1, role: "admin" },
    201,
  );
  assert.equal((await s("state")).user.role, "student");
  await s("auth/logout", {});
  await s("auth/login", { email, password });
  for (const [c, alias] of [
    [f, "faculty"],
    [a, "admin"],
    [other, "aisha"],
    [member, "dev"],
  ])
    await c("auth/login", { email: alias + "@hub.test", password });
  const deadline = "2030-10-02";
  const { id } = await s("projects", {
    title: "Sensor",
    description: "Monitoring",
    category: "IoT",
    deadline,
  });
  const base = "projects/" + id + "/";
  await s(base + "member", { email: "dev@hub.test" });
  assert.ok((await member("state")).projects.some((p) => p.id === id));
  const guide = (await f("state")).user.id;
  await s(base + "assign", { guide, deadline }, 403);
  await s("admin/settings", {}, 403);
  await f(base + "review", {}, 404);
  await a(base + "assign", { guide, deadline });
  await s(base + "extension", {
    extension: "2030-10-10",
    reason: "Lab closed",
  });
  await f(base + "resolve", { choice: "Grant" });
  const upload = (n, ext = "txt") => {
    const fd = new FormData();
    fd.append("projectFile", new Blob(["Proposal " + n]), "report." + ext);
    fd.append("versionNotes", "Version " + n);
    return fd;
  };
  await s(base + "version", upload(1, "pdf"), 400);
  await s(base + "version", upload(1));
  await other(base + "files/1", undefined, 404);
  assert.equal(await f(base + "files/1"), "Proposal 1");
  const review = {
    feedback: "Clarify methodology",
    decision: "Revision",
    number: 1,
    scores: [16, 25, 10, 10, 10].map((points) => ({ points })),
  };
  await s(base + "review", review, 403);
  await f(base + "review", review, 400);
  review.scores[0].points = 14;
  await f(base + "review", review);
  await member(base + "version", upload(2));
  await f(base + "review", review, 409);
  await f(base + "review", {
    ...review,
    number: 2,
    decision: "Approved",
    feedback: "Accepted",
  });
  await s(base + "version", upload(3), 409);
  server.kill();
  await once(server, "exit");
  server = await start();
  const p = (await s("state")).projects.find((p) => p.id === id);
  assert.equal(p.status, "Approved");
  assert.equal(p.reviews.length, 2);
  assert.equal(+p.reviews[0].total, 69);
  assert.equal(p.versions[1].status, "Revision");
  assert.equal(await s(base + "files/2"), "Proposal 2");
});
