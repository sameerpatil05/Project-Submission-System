import { chromium } from "playwright";
import express from "express";
import assert from "node:assert/strict";
const server = express()
  .use("/ProjectHub", express.static("docs"))
  .listen(15971, "127.0.0.1");
const browser = await chromium.launch({ channel: "chrome" });
try {
  const page = await browser.newPage();
  page.setDefaultTimeout(5000);
  const errors = [];
  page.on("pageerror", (e) => {
    console.log(e.message);
    errors.push(e.message);
  });
  page.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  await page.goto("http://127.0.0.1:15971/ProjectHub/");
  for (const role of ["student", "faculty", "admin"]) {
    await page.selectOption("#role", role);
    await page.waitForSelector(".stats");
    console.log(role, await page.locator("h1").innerText());
    await page.click('nav a[href="#projects"]');
    await page.fill("#search", "shuttle");
    await page.click(".project");
    await page.waitForSelector(".version");
    assert.equal(await page.locator("form").count(), 0);
    assert.equal(await page.locator('a[href^="/api"]').count(), 0);
    if (role === "admin") {
      await page.click('nav a[href="#settings"]');
      await page.waitForSelector("#criteria");
    }
  }
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
  server.close();
}
