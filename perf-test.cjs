const path = require("path");
const url = require("url");
const { chromium } = require("playwright-core");

const viewports = [
  { name: "desktop-1280x720", width: 1280, height: 720, hasTouch: false },
  { name: "mobile-portrait-390x844", width: 390, height: 844, hasTouch: true },
  { name: "mobile-landscape-844x390", width: 844, height: 390, hasTouch: true },
];

(async () => {
  const browser = await chromium.launch({
    ...process.env.CHROMIUM ? { executablePath: process.env.CHROMIUM } : { channel: "msedge" },
    args: [
      "--enable-unsafe-swiftshader",
      "--autoplay-policy=no-user-gesture-required",
    ],
  });
  const fileUrl = url.pathToFileURL(path.resolve("index.html")).href;
  let failed = false;

  for (const vp of viewports) {
    const page = await browser.newPage({
      viewport: { width: vp.width, height: vp.height },
      hasTouch: vp.hasTouch,
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.goto(process.env.GAME_URL || fileUrl);
    await page.waitForTimeout(400);

    // Trigger F3 debug panel
    await page.keyboard.press("F3");
    await page.waitForTimeout(400);

    const metrics = await page.evaluate(async () => {
      const frames = await new Promise((resolve) => {
        let count = 0;
        const start = performance.now();
        function step() {
          count++;
          if (performance.now() - start >= 1500) {
            resolve({ count, elapsed: performance.now() - start });
          } else {
            requestAnimationFrame(step);
          }
        }
        requestAnimationFrame(step);
      });
      const dbg = document.querySelector("#perfDebug")?.textContent || "N/A";
      const hasCanvas = !!document.querySelector("canvas");
      const overflowX =
        document.documentElement.scrollWidth > window.innerWidth + 1;
      return {
        fps: Math.round((frames.count * 1000) / frames.elapsed),
        dbg,
        hasCanvas,
        overflowX,
      };
    });

    console.log(
      JSON.stringify({
        viewport: vp.name,
        fps: metrics.fps,
        hasCanvas: metrics.hasCanvas,
        overflowX: metrics.overflowX,
        debugPanel: metrics.dbg,
        errors,
      }),
    );
    if (errors.length || !metrics.hasCanvas) failed = true;
    await page.close();
  }

  await browser.close();
  if (failed) process.exit(1);
})();
