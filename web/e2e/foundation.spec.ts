import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";
import { MARK_SRC } from "../src/components/wadi/mark.generated";

/**
 * P3-04 acceptance (plan): both colour schemes at 360 px and 1280 px (screenshots in
 * test-results/screenshots for the PR), AA contrast for body text, links and seat badges,
 * the footer, the custom 404 with HTTP 404, the error boundary with working "Try again"
 * and home links, and zero image requests on the error pages.
 */

const SCHEMES = ["light", "dark"] as const;
const WIDTHS = [360, 1280] as const;
/** Sandstone stays the same under either system colour preference. */
const BACKGROUND = "rgb(243, 235, 221)";
const BRAND_ART = new Set([
  MARK_SRC.split("?")[0],
  "/logo-header-on-dark.webp",
  "/logo-footer-on-dark.webp",
]);

/**
 * Error pages share the site's local Wadi logos and footer strip.
 * Any other image request, including posters and backdrops, fails the test.
 */
function imageRequests(page: Page): string[] {
  const urls: string[] = [];
  page.on("request", (r) => {
    if (r.resourceType() !== "image") return;
    const url = new URL(r.url());
    if (url.origin === new URL(r.frame().url()).origin && BRAND_ART.has(url.pathname)) return;
    urls.push(r.url());
  });
  return urls;
}

for (const scheme of SCHEMES) {
  for (const width of WIDTHS) {
    test(`home renders light at ${width}px (system: ${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme });
      await page.setViewportSize({ width, height: 900 });
      await page.goto("/");
      await expect(page.getByRole("heading", { level: 1, name: /^Now showing$/ })).toBeVisible();
      await expect(page.getByText(/uses TMDB and the TMDB APIs but is not endorsed/)).toBeVisible();
      // The footer is flat lines at every width (design.md §0.6): nothing to unfold.
      const footer = page.getByRole("contentinfo");
      await expect(footer.locator("details")).toHaveCount(0);
      for (const name of ["About", "Privacy", "Terms", "Status", "Contact"])
        await expect(footer.getByRole("link", { name, exact: true })).toBeVisible();
      const bg = await page.evaluate(() => getComputedStyle(document.body).backgroundColor);
      expect(bg).toBe(BACKGROUND);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - document.documentElement.clientWidth,
      );
      expect(overflow).toBeLessThanOrEqual(0); // no horizontal scroll at 360 px
      await page.screenshot({
        path: `test-results/screenshots/home-${scheme}-${width}.png`,
        fullPage: true,
      });
    });

    test(`AA contrast at ${width}px, system ${scheme} (text, links, seat badges)`, async ({
      page,
    }) => {
      // The colours at rest: axe scrolls, and would catch the footer's words mid-fade.
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      await page.setViewportSize({ width, height: 900 });
      for (const path of [
        "/",
        "/coming-soon",
        "/movies/soon-film-03",
        "/e2e/tokens",
        "/no-such-page",
      ]) {
        await page.goto(path);
        const results = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
        expect(results.violations, `${path}: ${JSON.stringify(results.violations)}`).toEqual([]);
      }
      await expect(page.getByText("Sold out")).toHaveCount(0); // last page was the 404
      await page.goto("/e2e/tokens");
      await expect(page.getByText("Seats available", { exact: true })).toBeVisible();
      await expect(page.getByText("Sold out", { exact: true })).toBeVisible();
      await page.screenshot({ path: `test-results/screenshots/tokens-${scheme}-${width}.png` });
    });
  }
}

test("type: Manrope from this origin, and no visible text under 12px", async ({ page }) => {
  const fonts: string[] = [];
  page.on("request", (r) => {
    if (r.resourceType() === "font") fonts.push(r.url());
  });
  for (const path of ["/", "/e2e/tokens"]) {
    await page.goto(path);
    await page.evaluate(() => document.fonts.ready);
    expect(await page.evaluate(() => getComputedStyle(document.body).fontFamily)).toMatch(
      /Manrope/,
    );
    expect(await page.evaluate(() => document.fonts.check("16px Manrope"))).toBe(true);
    // Every element that holds its own visible text: computed size at least 12px.
    const small = await page.evaluate(() =>
      [...document.querySelectorAll<HTMLElement>("body *")]
        .filter((el) => {
          const own = [...el.childNodes].some(
            (n) => n.nodeType === Node.TEXT_NODE && n.textContent?.trim(),
          );
          if (!own || el.closest(".sr-only")) return false;
          const box = el.getBoundingClientRect();
          return box.width > 0 && box.height > 0 && parseFloat(getComputedStyle(el).fontSize) < 12;
        })
        .map((el) => `${el.tagName} "${el.textContent?.trim().slice(0, 30)}"`),
    );
    expect(small, path).toEqual([]);
  }
  expect(fonts.length).toBeGreaterThan(0);
  for (const url of fonts) expect(new URL(url).origin).toBe(new URL(page.url()).origin);
});

test("one theme: light whatever the system setting, with no theme state", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
    BACKGROUND,
  );
  await page.emulateMedia({ colorScheme: "dark" });
  expect(await page.evaluate(() => getComputedStyle(document.body).backgroundColor)).toBe(
    BACKGROUND,
  );
  expect(
    await page
      .locator('meta[name="theme-color"]')
      .evaluateAll((m) => m.map((e) => e.getAttribute("content"))),
  ).toEqual(["#F3EBDD"]);
  expect(await page.evaluate(() => Object.keys(localStorage))).toEqual([]);
  expect(await page.evaluate(() => document.cookie)).toBe("");
  const html = await page.evaluate(() => document.documentElement.outerHTML.slice(0, 200));
  expect(html).not.toMatch(/data-theme|class="[^"]*\bdark\b/);
});

test("an unknown route returns HTTP 404 with the custom page and no images", async ({ page }) => {
  const images = imageRequests(page);
  const res = await page.goto("/no-such-page");
  expect(res?.status()).toBe(404);
  await expect(page.getByRole("heading", { name: "This page isn't showing" })).toBeVisible();
  const robots = await page
    .locator('meta[name="robots"]')
    .evaluateAll((els) => els.map((e) => e.getAttribute("content") ?? ""));
  expect(robots.length).toBeGreaterThan(0);
  for (const r of robots) expect(r).toMatch(/noindex/); // Next adds its own noindex on 404s
  expect(images).toEqual([]); // on the error page itself; home (with posters) comes next
  await page.getByRole("link", { name: "Go to the home page" }).click();
  await expect(page).toHaveURL(/\/$/);
});

test("a forced render error shows the error page; Try again and Home work; no images", async ({
  page,
}) => {
  const images = imageRequests(page);
  await page.goto("/e2e/error-boundary");
  await expect(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
  await expect(page.getByText(/Forced render error/)).toHaveCount(0); // no error text or stack
  expect(await page.locator('meta[name="robots"]').first().getAttribute("content")).toMatch(
    /noindex/,
  );
  await page.getByRole("button", { name: "Try again" }).click(); // retries the render
  await expect(page.getByRole("heading", { name: "Something went wrong" })).toBeVisible();
  expect(images).toEqual([]); // on the error page itself; home (with posters) comes next
  await page.getByRole("link", { name: "Go to the home page" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(page.getByRole("heading", { level: 1, name: /^Now showing$/ })).toBeVisible();
});

test("the first Tab stop is the skip link, and it moves focus to the page's main", async ({
  page,
}) => {
  for (const path of ["/", "/lahore", "/about", "/no-such-page"]) {
    await page.goto(path);
    await page.keyboard.press("Tab");
    const skip = page.getByRole("link", { name: "Skip to main content" });
    await expect(skip).toBeFocused();
    // Shown while focused: inside the viewport, not parked above it. It slides in (the link
    // transition), so wait for it to arrive rather than reading it mid-slide.
    await expect
      .poll(async () => (await skip.boundingBox())?.y ?? -1, {
        message: `${path}: skip link on screen when focused`,
      })
      .toBeGreaterThanOrEqual(0);
    await page.keyboard.press("Enter");
    await expect(page.locator("main#main-content")).toBeFocused();
  }
});
