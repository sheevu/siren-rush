const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict"),
  url = require("url").pathToFileURL(
    require("path").resolve("index.html"),
  ).href;
(async () => {
  let browser = await chromium.launch({
    ...process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : { channel: "msedge" },
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    for (let mobile of [false, true]) {
      let errors = [],
        p = await browser.newPage({
          viewport: mobile
            ? { width: 390, height: 844 }
            : { width: 1280, height: 720 },
          hasTouch: mobile,
        });
      p.setDefaultTimeout(45000);
      p.on("pageerror", (e) => {
        console.log(e.message);
        errors.push(e.message);
      });
      p.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      await p.goto(process.env.GAME_URL || url);
      let click = async (sel) => p.locator(sel)[mobile ? "tap" : "click"](),
        shot = async (n) => {
          await p.waitForTimeout(320);
          await p.screenshot({
            path: (mobile ? "m" : "") + n + ".jpg",
            quality: 93,
          });
        };
      await click('button:has-text("Garage")');
      await shot("van");
      await click(".archive");
      for (let n=1;n<=5;n++) {
        await click(".studioTabs button:nth-child("+n+")");
        await click(".slots button:last-child");
        assert(await p.locator(".collection .specs h3").isVisible());
        if(n===3) await shot("collection");
      }
      await click(".collection .gold");
      assert.equal(await p.locator(".specs h3").textContent(),"108 Voxel Van");
      await click(".rosterList button:nth-child(2)");
      assert(await p.locator(".specs .gold").isDisabled());
      await p.evaluate(() => {
        let c = JSON.parse(localStorage.sirenRush1 || "{}");
        c.cash = 1200;
        localStorage.sirenRush1 = JSON.stringify(c);
      });
      await p.reload();
      await click('button:has-text("Driver Studio")');
      await shot("driver");
      let results = await p.evaluate(async () => {
        let q = (s) => document.querySelector(s),
          all = (s) => Array.from(document.querySelectorAll(s)),
          frame = () =>
            new Promise((r) =>
              requestAnimationFrame(() => requestAnimationFrame(r)),
            ),
          out = [];
        for (let k = 0; k < 2; k++) {
          all(".switch button")[k].click();
          for (let j = 0; j < (k ? 2 : 4); j++) {
            all(".studioTabs button")[j].click();
            let n = all(".rosterList button").length;
            for (let i = 0; i < n; i++) {
              all(".rosterList button")[i].click();
              await frame();
              let spec = q(".specs"),
                b = q(".specs .gold"),
                a = q(".rosterList .current");
              out.push([
                q(".specs h3").innerText,
                all(".meterRow").length,
                !!q(".ability").innerText,
                spec.scrollWidth - spec.clientWidth,
                b.getBoundingClientRect().bottom - innerHeight,
                a.scrollWidth - a.clientWidth,
                !!b.innerText,
              ]);
            }
          }
        }
        return out;
      });
      console.log(
        mobile ? "mobile" : "desktop",
        results.length,
        results.filter(
          ([name, n, ab, w, y, over, btn]) =>
            w > 1 || y > 1 || over > 1 || !ab || !btn || n < 5,
        ),
      );
      assert.equal(new Set(results.map((r) => r[0])).size, 27);

      assert.equal(
        await p.locator(".specs h3").textContent(),
        "Bike Ambulance",
      );
      await click(".specs .gold");
      await shot("bike");
      if (mobile) {
        let session = await p.context().newCDPSession(p);
        let box = await p.locator(".viewport").boundingBox();
        let swipe = async (type, dx) =>
          session.send("Input.dispatchTouchEvent", {
            type,
            touchPoints:
              type === "touchEnd"
                ? []
                : [{ x: box.x + 90 + dx, y: box.y + 70 }],
          });
        await swipe("touchStart", 0);
        await swipe("touchMove", 85);
        await swipe("touchEnd", 0);
      } else {
        await p.keyboard.press("ArrowLeft");
        await p.mouse.move(620, 320);
        await p.mouse.down();
        await p.mouse.move(710, 320);
        await p.mouse.up();
      }

      await click(".switch button:first-child");
      await p
        .locator(".studioTabs button")
        .filter({ hasText: "Driver" })
        .waitFor();
      await click(".rosterList button:nth-child(3)");
      assert.equal(await p.locator(".specs h3").textContent(), "Raju Rapid");
      await click(".specs .gold");
      await click(".studioTabs button:nth-child(2)");
      await click(".rosterList button:nth-child(4)");
      assert.equal(await p.locator(".specs h3").textContent(), "Inspector");
      await click(".specs .gold");
      await shot("officer");
      for (let n = 0; n < 9; n++) await click(".spinKeys button:nth-child(2)");
      await click(".spinKeys button:last-child");
      await click(".spinKeys button:nth-child(2)");
      await p.reload();
      let saved = await p.evaluate(() => JSON.parse(localStorage.sirenRush1));
      assert.deepEqual(
        [saved.driver, saved.member, saved.vehicle, saved.cash],
        [2, 8, 26, 1000],
      );
      await click('button:has-text("Arcade")');
      await click('button:has-text("Start arcade")');
      await click('button:has-text("Drive")');
      await shot("mission");
      assert.match(await p.locator(".teamTag").innerText(), /RAJU RAPID/i);
      assert.match(await p.locator(".teamTag").innerText(), /INSPECTOR/i);
      if (mobile) {
        await click(".ShiftLeft");
        await click(".KeyA");
        await click("aside button:first-child");
      } else {
        await p.keyboard.press("Shift");
        await p.keyboard.press("a");
        await p.keyboard.press("Escape");
      }
      await click('button:has-text("Resume")');
      await click("aside button:first-child");
      await click('button:has-text("Restart")');
      await p.waitForSelector("#hp");
      let fps = await p.evaluate(async () => {
        let start = performance.now();
        for (let j = 0; j < 40; j++)
          await new Promise((r) => requestAnimationFrame(r));
        return 40000 / (performance.now() - start);
      });
      console.log("mission", mobile, fps, "fps", errors);
      assert.equal(errors.length, 0);
      await p.close();
    }
  } finally {
    await browser.close();
  }
})();
