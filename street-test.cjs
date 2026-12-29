const { chromium } = require("playwright-core"),
  assert = require("node:assert/strict");
(async () => {
  const b = await chromium.launch({
    ...process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : { channel: "msedge" },
    args: ["--enable-unsafe-swiftshader"],
  });
  try {
    for (const [width, height] of [
      [1100, 650],
      [390, 844],
      [844, 390],
    ]) {
      const mobile = width < 1000,
        p = await b.newPage({ viewport: { width, height }, hasTouch: mobile }),
        errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      p.setDefaultTimeout(45000);
      await p.goto(process.env.GAME_URL || "http://127.0.0.1:8089/");
      await p.getByText("Start rescue", { exact: false }).click();
      await p.locator("section .gold").click();
      await p.waitForSelector("#hp");
      await p.waitForTimeout(270);
      await p.screenshot({ path: "street" + width + ".jpg" });
      if (mobile) {
        const session = await p.context().newCDPSession(p);
        const points = [];
        for (const key of ["ArrowLeft", "ShiftLeft"]) {
          const rect = await p.locator("." + key).boundingBox();
          assert.equal(rect.width, 68);
          points.push({ x: rect.x + 34, y: rect.y + 34, id: points.length });
          await session.send("Input.dispatchTouchEvent", {
            type: "touchStart",
            touchPoints: points,
          });
        }
        await p.waitForSelector(".boosting");
        await session.send("Input.dispatchTouchEvent", {
          type: "touchEnd",
          touchPoints: [],
        });
        await p.waitForSelector(".boosting", { state: "detached" });
        for (const key of [
          "Space",
          "KeyA",
          "KeyS",
          "KeyW",
          "KeyD",
          "ArrowDown",
          "ArrowRight",
        ])
          await p.tap("." + key);
      } else {
        await p.keyboard.down("ShiftLeft");
        await p.waitForSelector(".boosting");
        await p.keyboard.up("ShiftLeft");
        await p.waitForSelector(".boosting", { state: "detached" });
        for (const key of [
          "Space",
          "a",
          "s",
          "d",
          "w",
          "ArrowDown",
          "ArrowUp",
          "ArrowRight",
          "ArrowLeft",
          "c",
          "c",
          "c",
        ])
          await p.keyboard.press(key);
      }
      console.log(width, errors);
      assert.deepEqual(errors, []);
      await p.close();
    }
  } finally {
    await b.close();
  }
})();
