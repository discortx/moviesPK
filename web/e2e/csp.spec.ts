import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";

/**
 * Security headers and CSP (plan §12.3, P4-02) against the production build:
 * - every route loads with **no CSP violation** (the browser's `securitypolicyviolation`
 *   events and console reports), and the page is interactive, so blocked inline scripts
 *   cannot pass unnoticed;
 * - posters still load from the image host;
 * - the headers are present on every route.
 */

const IMAGE_BASE = "https://img.e2e.invalid/img";
const POSTER = readFileSync(join(__dirname, "fixtures", "poster.webp"));

const ROUTES = [
  "/",
  "/lahore",
  "/movies/hexed?city=lahore",
  "/cinemas/cinestar-township-lahore",
  "/cinemas",
  "/coming-soon",
  "/search?q=fixture",
  "/about",
  "/privacy",
  "/terms",
  "/status",
  "/no-such-page",
];

async function recordViolations(page: Page): Promise<string[]> {
  const violations: string[] = [];
  await page.addInitScript(() => {
    document.addEventListener("securitypolicyviolation", (e) => {
      console.error(`CSP-VIOLATION ${e.violatedDirective} ${e.blockedURI}`);
    });
  });
  page.on("console", (m) => {
    const text = m.text();
    if (/CSP-VIOLATION|Content Security Policy/i.test(text)) violations.push(text);
  });
  await page.route(`${IMAGE_BASE}/**`, (route) =>
    route.fulfill({ status: 200, contentType: "image/webp", body: POSTER }),
  );
  return violations;
}

for (const path of ROUTES) {
  test(`no CSP violation on ${path}`, async ({ page }) => {
    const violations = await recordViolations(page);
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    expect(violations).toEqual([]);
  });
}

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });

  test("no CSP violation, and the menus that need scripting are hidden (audit F-017)", async ({
    page,
  }) => {
    const violations: string[] = [];
    page.on("console", (m) => {
      if (/Content Security Policy/i.test(m.text())) violations.push(m.text());
    });
    await page.goto("/lahore");
    await expect(page.getByRole("link", { name: "Movies" }).first()).toBeVisible();
    await expect(page.locator(".nav-popwrap").first()).toBeHidden();
    expect(violations).toEqual([]);
  });
});

test("hydrated and interactive under the CSP: a filter changes the URL", async ({ page }) => {
  const violations = await recordViolations(page);
  await page.goto("/movies?city=lahore"); // the filters are on /movies (design.md M19)
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Filters" }).click();
  await page.getByRole("group", { name: "Genre" }).getByText("Comedy", { exact: true }).click();
  await expect(page).toHaveURL(/\?city=lahore&genre=comedy$/);
  await expect(page.getByText("5 of 22 movies match")).toBeAttached();
  const loaded = await page
    .locator('img[alt^="Poster:"]')
    .first()
    .evaluate((img: HTMLImageElement) => img.complete && img.naturalWidth > 0);
  expect(loaded).toBe(true); // posters still load from the image host
  expect(violations).toEqual([]);
});

test("security headers on every route", async ({ request }) => {
  for (const path of ROUTES) {
    const h = (await request.get(path)).headers();
    const csp = h["content-security-policy"] ?? "";
    for (const directive of [
      "default-src 'self'",
      "object-src 'none'",
      "base-uri 'self'",
      "form-action 'self'",
      "frame-ancestors 'none'",
    ])
      expect(csp, `${path}: ${directive}`).toContain(directive);
    expect(h["referrer-policy"], path).toBe("strict-origin-when-cross-origin");
    expect(h["x-content-type-options"], path).toBe("nosniff");
    expect(h["x-frame-options"], path).toBe("DENY");
  }
});
