const { chromium } = require("playwright-core");
const assert = require("node:assert/strict");
const fs = require("node:fs");

(async () => {
  const browser = await chromium.launch({
    ...(process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : { channel: "msedge" }),
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    const page = await browser.newPage({ viewport: { width: 1152, height: 648 } });
    const errors = [];
    page.on("pageerror", err => errors.push(err.message));
    page.on("console", msg => { if (msg.type() === "error") errors.push(msg.text()); });
    // Serve only the document. Any dependency on the HTTP asset tree fails.
    await page.route("**/*", route => {
      if (route.request().url() === "http://localhost/portable/") {
        return route.fulfill({contentType:"text/html", body:fs.readFileSync("dist/Siren-Rush.html")});
      }
      errors.push(route.request().url().slice(0, 100));
      return route.abort();
    });
    await page.goto("http://localhost/portable/", {timeout:120000});
    assert.equal(await page.evaluate(() => Object.keys(window.rescueAssets).length), 111);
    await page.evaluate(() => {
      document.querySelector("main .gold").click();
      document.querySelector("section .gold").click();
      document.querySelector(".corridor").click();
    });
    await page.waitForFunction(() => document.querySelector(".corridor")?.disabled, null, {timeout:90000});
    await page.screenshot({path:"portable.jpg",quality:94,timeout:90000});
    assert.deepEqual(errors, []);
    console.log("Portable rescue started, siren active, no external requests");
  } finally {
    await browser.close();
  }
})();
