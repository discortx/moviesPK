// Use a local production build with the mock API, never a live origin.
import { chromium } from "@playwright/test";
import { fileURLToPath } from "node:url";

const origin = process.argv.includes("--baseline")
  ? "http://127.0.0.1:3102"
  : "http://127.0.0.1:3100";
const fixture = fileURLToPath(new URL("../e2e/fixtures/poster.webp", import.meta.url));
const routes = process.argv.includes("--focus")
  ? ["/", "/movies?city=lahore", "/ur"]
  : ["/", "/lahore", "/movies?city=lahore", "/search?q=hexed", "/ur", "/ur/movies/hexed"];
const browser = await chromium.launch({ channel: process.env.CHROME_CHANNEL || undefined });
try {
  for (const mobile of process.argv.includes("--focus") ? [true] : [true, false]) {
    for (let iteration = 1; iteration <= 5; iteration++) {
      for (const route of routes) {
        const context = await browser.newContext({
          viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 820 },
          isMobile: mobile,
          timezoneId: "Asia/Karachi",
        });
        const page = await context.newPage();
        await page.route("https://img.e2e.invalid/**", (request) =>
          request.fulfill({ path: fixture, contentType: "image/webp" }),
        );
        const client = await context.newCDPSession(page);
        await client.send("Network.enable");
        await client.send("Network.emulateNetworkConditions", {
          offline: false,
          latency: mobile ? 120 : 20,
          downloadThroughput: mobile ? 200000 : 2000000,
          uploadThroughput: 90000,
        });
        await client.send("Emulation.setCPUThrottlingRate", { rate: mobile ? 4 : 1 });
        await page.addInitScript(() => {
          const m = (window.metrics = { lcp: null, cls: 0, blocking: 0 });
          let start = 0,
            previous = 0,
            sum = 0;
          for (const type of ["largest-contentful-paint", "layout-shift", "longtask"]) {
            new PerformanceObserver((list) => {
              for (const e of list.getEntries()) {
                if (type === "layout-shift" && !e.hadRecentInput) {
                  if (e.startTime - previous >= 1000 || e.startTime - start >= 5000) {
                    start = e.startTime;
                    sum = 0;
                  }
                  previous = e.startTime;
                  sum += e.value;
                  m.cls = Math.max(m.cls, sum);
                } else if (type === "longtask") m.blocking += e.duration - 50;
                else if (type === "largest-contentful-paint") m.lcp = e.startTime;
              }
            }).observe({ type, buffered: true });
          }
        });
        const response = await page.goto(origin + route, {
          waitUntil: "domcontentloaded",
          timeout: 60000,
        });
        if (!response.ok()) throw new Error(route + " returned " + response.status());
        await page.waitForTimeout(mobile ? 4500 : 2000);
        const metrics = await page.evaluate(() => {
          const entries = performance.getEntriesByType("resource");
          return {
            ...window.metrics,
            overflow: document.documentElement.scrollWidth > innerWidth,
            scripts: entries
              .filter((r) => /\.js(\?|$)/.test(r.name))
              .reduce((n, r) => n + r.encodedBodySize, 0),
            images: entries.filter((r) => r.initiatorType === "img").length,
          };
        });
        console.log(JSON.stringify({ mobile, route, iteration, ...metrics }));
        await context.close();
      }
    }
  }
} finally {
  await browser.close();
}
