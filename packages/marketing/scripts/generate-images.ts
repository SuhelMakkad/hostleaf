// Renders each ad creative HTML in this folder to a 2× PNG in ./images.
//
// Every creative is a single fixed-size `.ad` element, so we screenshot that
// element at deviceScaleFactor 2 — that reproduces the documented 2× exports
// (e.g. the 1080×1080 square becomes 2160×2160) without hard-coding sizes here.
//
// Usage:
//   pnpm install                      # first time only
//   pnpm exec playwright install chromium   # first time only (downloads the browser)
//   pnpm run generate                 # -> writes ./images/*.png

import { chromium } from "playwright";
import { readdirSync, mkdirSync } from "node:fs";
import { fileURLToPath, pathToFileURL } from "node:url";
import { dirname, join, basename } from "node:path";

const here = join(dirname(fileURLToPath(import.meta.url)), "..");
const creativesDir = join(here, "creatives");
const outDir = join(here, "images");

mkdirSync(outDir, { recursive: true });

const files = readdirSync(creativesDir)
  .filter((f) => /^\d+-.*\.html$/.test(f))
  .sort();


if (files.length === 0) {
  console.error("No creative HTML files found (expected e.g. 01-square-zip.html).");
  process.exit(1);
}

const browser = await chromium.launch();
const context = await browser.newContext({ deviceScaleFactor: 2 });

for (const file of files) {
  const page = await context.newPage();
  await page.goto(pathToFileURL(join(creativesDir, file)).href, { waitUntil: "networkidle" });
  // Wait for the Google-hosted brand fonts so text renders in Geist, not fallback.
  await page.evaluate(() => document.fonts.ready);

  const ad = page.locator(".ad");
  const box = await ad.boundingBox();
  if (!box) {
    console.error(`  skipped ${file} — no .ad element found`);
    await page.close();
    continue;
  }
  // Make the viewport big enough to hold the whole creative before capture.
  await page.setViewportSize({
    width: Math.ceil(box.width),
    height: Math.ceil(box.height),
  });

  const out = join(outDir, basename(file, ".html") + ".png");
  await ad.screenshot({ path: out });
  console.log(`  ${file} -> images/${basename(out)}  (${box.width * 2}×${box.height * 2})`);
  await page.close();
}

await browser.close();
console.log(`Done. ${files.length} image(s) in ${outDir}`);
