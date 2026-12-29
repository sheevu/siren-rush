const path = require("path");
const url = require("url");
const { chromium } = require("playwright-core");

const cases = [
  { name: "missing-save", raw: null },
  { name: "invalid-json", raw: "{not valid json!!!" },
  { name: "wrong-root-type", raw: JSON.stringify([1, 2, 3]) },
  {
    name: "outdated-v1-migration",
    raw: JSON.stringify({
      open: 2,
      cash: 1500,
      driver: 3,
      member: 11,
      vehicle: 22,
      owned: [0, 3, 11, 20, 22, "bad", 999],
      sound: false,
    }),
  },
  {
    name: "corrupted-out-of-range-fields",
    raw: JSON.stringify({
      version: 2,
      open: 99,
      cash: -500,
      driver: 42,
      member: 1,
      vehicle: 99,
      handling: 999,
      quality: "yes",
    }),
  },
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

  for (const tc of cases) {
    const page = await browser.newPage({
      viewport: { width: 1280, height: 720 },
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    await page.addInitScript((raw) => {
      try {
        localStorage.clear();
        if (raw !== null) localStorage.setItem("sirenRush1", raw);
      } catch {}
    }, tc.raw);
    await page.goto(process.env.GAME_URL || fileUrl);
    await page.waitForTimeout(350);

    const hasCanvas = await page.evaluate(
      () => !!document.querySelector("canvas"),
    );
    const hasUI = await page.evaluate(
      () => (document.querySelector("#ui")?.innerHTML.length || 0) > 20,
    );
    const ok = hasCanvas && hasUI && errors.length === 0;
    console.log(
      JSON.stringify({ case: tc.name, ok, hasCanvas, hasUI, errors }),
    );
    if (!ok) failed = true;
    await page.close();
  }

  await browser.close();
  if (failed) process.exit(1);
})();
