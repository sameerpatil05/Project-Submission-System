import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { randomBytes } from "node:crypto";
import { mkdtemp, mkdir } from "node:fs/promises";
import { tmpdir } from "node:os";
import path from "node:path";
import assert from "node:assert/strict";
const env = {
  ...process.env,
  DATA_DIR: await mkdtemp(path.join(tmpdir(), "ph-ui-")),
  PORT: "15880",
  DEMO_PASSWORD: randomBytes(12).toString("hex"),
  COOKIE_SECURE: "false",
};
const run = (name) =>
  spawn(process.execPath, ["backend/" + name + ".js"], {
    stdio: ["ignore", "pipe", "inherit"],
    env,
  });
assert.equal((await once(run("seed"), "exit"))[0], 0);
const server = run("server");
let browser;
try {
  await once(server.stdout, "data");
  browser = await chromium.launch({ channel: "chrome", headless: true });
  const errors = [];
  await mkdir("screenshots", { recursive: true });
  for (const alias of ["student", "faculty", "admin"]) {
    const page = await browser.newPage({
      viewport: { width: 1440, height: 945 },
    });
    page.setDefaultTimeout(6000);
    page.on("console", (m) => {
      if (["error", "warning"].includes(m.type())) errors.push(m.text());
    });
    page.on("pageerror", (e) => {
      console.error(e.message);
      errors.push(e.message);
    });
    page.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
    });
    await page.goto("http://127.0.0.1:15880");
    const shot = async (name) => {
      await page.evaluate(() => document.fonts.ready);
      await page.screenshot({
        path: "screenshots/" + name + ".png",
        fullPage: true,
      });
    };
    if (alias === "student") await shot("login");
    await page.fill("[name=email]", alias + "@hub.test");
    await page.fill("[name=password]", env.DEMO_PASSWORD);
    await page.click("form button");
    await page.waitForSelector(".stats");
    await page.waitForSelector("#toast:empty", { state: "attached" });
    await shot(alias);
    await page.click(".project");
    await page.waitForSelector(".version");
    if (alias === "admin") {
      await page.click('[href="#settings"]');
      await page.waitForSelector("#criteria");
      await page.fill("[name=days]", "8");
      await page.click("form button:not([type])");
      await page.getByText("Saved successfully").waitFor();
      await page.click('[href="#people"]');
      await page.click("[data-action=account]");
      await page.waitForSelector("dialog [name=email]");
    }
    if (alias === "faculty") {
      await page.click('nav [href="#projects"]');
      await page.getByText("Solar microgrid simulator").click();
      await page.click("[data-action=review]");
      for (let i = 0; i < 5; i++)
        await page.fill("[name=points" + i + "]", "10");
      await page.fill("[name=feedback]", "Add peak output measurements.");
      page.once("dialog", (dialog) => dialog.accept());
      await page.click("dialog form button");
      await page.waitForSelector(".feedback");
    }
    if (alias === "student") {
      await page.setViewportSize({ width: 390, height: 844 });
      await shot("mobile");
      assert.equal(
        await page.evaluate(() => document.documentElement.scrollWidth),
        390,
      );
      await page.click("[data-action=menu]");
      await page.click('[href="#projects"]');
      await page.fill("#search", "shuttle");
      assert.equal(await page.locator(".project").count(), 1);
      await page.click("[data-action=new]");
      await page.fill("[name=title]", "Pilot");
      await page.fill("[name=category]", "Research");
      await page.fill("[name=description]", "Protocol");
      await page.fill("[name=deadline]", "2030-04-15");
      await page.click("dialog form button");
      await page.waitForSelector("[name=projectFile]");
      await page.fill("[name=versionNotes]", "First report");
      await page.setInputFiles("[name=projectFile]", {
        name: "test.txt",
        mimeType: "text/plain",
        buffer: Buffer.from("test content"),
      });
      await page.click('form[data-path$="/version"] button');
      await page.waitForSelector(".version");
    }
    console.log(alias, "UI complete");
    await page.close();
  }
  assert.deepEqual(errors, []);
  console.log("Clean browser run");
} finally {
  await browser?.close();
  server.kill();
}
