// Offline Chromium audit for captured public schedules. No clicks or live requests.
import { readFileSync, readdirSync } from "node:fs";
import { createRequire } from "node:module";
import { join, sep } from "node:path";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(new URL("../web/package.json", import.meta.url))("@playwright/test");
const root = process.argv[2] || fileURLToPath(new URL("../scraper/tests/fixtures/", import.meta.url));
const selector = [
  "a.session-time", "li.show-time-li", "td.movie_times span",
  ".showtime-timings li", "a.showtime-badge",
].join(", ");
const totals = {};
const browser = await chromium.launch();
try {
  const context = await browser.newContext({ offline: true, serviceWorkers: "block" });
  await context.route("**/*", route => route.abort());
  for (const file of readdirSync(root, { recursive: true }).sort()) {
    if (!file.endsWith(".html")) continue;
    let html = readFileSync(join(root, file), "utf8");
    if (file.includes("api-get-schedules")) html = JSON.parse(html).message;
    if (!/session-time|show-time-li|movie_times|showtime-timings|showtime-badge/.test(html)) continue;
    const page = await context.newPage();
    try {
      const policy = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; form-action 'none'; base-uri 'none'";
      await page.setContent('<meta http-equiv="Content-Security-Policy" content="' + policy + '">' + html,
        { waitUntil: "domcontentloaded", timeout: 10000 });
      const result = await page.locator(selector).evaluateAll(nodes => {
        const marker = /\b(sold[ -]?out|house full|limited seats|seats? (left|remaining|available)|selling fast|sales closed)\b/i;
        const candidates = nodes.filter(n => {
          if (!n.getClientRects().length) return false;
          const labels = [n.innerText, n.title, n.getAttribute("aria-label"), n.getAttribute("data-seat-status")];
          for (const img of n.querySelectorAll("img[alt]")) {
            if (img.getClientRects().length) labels.push(img.alt);
          }
          return n.hasAttribute("data-seats-available") || n.hasAttribute("data-remaining-seats")
            || labels.some(label => label && marker.test(label));
        });
        return { cards: nodes.length, candidates: candidates.length };
      });
      const branch = file.split(sep)[0];
      const stats = totals[branch] ??= { cards: 0, candidates: 0 };
      stats.cards += result.cards;
      stats.candidates += result.candidates;
    } finally {
      await page.close();
    }
  }
  console.log(JSON.stringify(totals, null, 2));
} finally {
  await browser.close();
}
