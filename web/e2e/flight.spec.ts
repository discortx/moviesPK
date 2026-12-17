import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";

/**
 * The poster flight (components/posterFlight.ts; design.md §0.6 M18): a click on a poster in
 * the grid flies it onto the movie page's poster, and Back flies it into its card again. The
 * card's hover line shows runtime and language. Reduced motion and modified clicks fly nothing.
 */

const poster = readFileSync(join(__dirname, "fixtures", "poster.webp"));

async function open(page: Page) {
  await page.route("https://img.e2e.invalid/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/webp", body: poster }),
  );
  await page.goto("/lahore");
  await page.waitForLoadState("networkidle");
  const card = page.locator("[data-grid] > li").nth(1);
  await card.scrollIntoViewIfNeeded();
  // Every poster on screen has loaded (a flight needs its image).
  await expect
    .poll(() =>
      card.locator(".movie-card-poster img").evaluate((img: HTMLImageElement) => img.naturalWidth),
    )
    .toBeGreaterThan(0);
  // Let the entrances finish, so the card is where it will stay.
  await page.waitForTimeout(1200);
  return card;
}

test("a poster flies to the movie page, then back into its card", async ({ page }) => {
  const card = await open(page);
  const slug = await card.getAttribute("data-slug");
  const copy = page.locator(".poster-flight");

  await card.locator("a").click();
  await expect(copy).toHaveCount(1);
  await expect(page).toHaveURL(new RegExp(`/movies/${slug}`));
  // The movie page's poster is held while the copy lands, then shown (no flip after).
  await expect(copy).toHaveCount(0, { timeout: 3_000 });
  await expect(page.locator("html[data-flight-land]")).toHaveCount(0);
  await expect(page.locator(".detail-poster > *")).toHaveAttribute("data-flown", "");
  await expect(page.locator(".detail-poster > *")).toBeVisible();
  await expect(copy).toHaveCount(0);

  await page.goBack();
  await expect(page).toHaveURL(/\/lahore$/);
  await expect(page.locator("html[data-flight-back]")).toHaveCount(1);
  await expect(copy).toHaveCount(1);
  await expect(copy).toHaveCount(0, { timeout: 3_000 });
  await expect(page.locator("html[data-flight-back]")).toHaveCount(0, { timeout: 3_000 });
  // Focus is back on the card that was opened (its first card on the page, in Now showing;
  // the movie can be in a row too), and every card is fully shown.
  await expect(page.locator(`[data-grid] > li[data-slug="${slug}"] a`).first()).toBeFocused();
  await expect(page.locator("[data-flight-hold]")).toHaveCount(0);
  const opacities = await page
    .locator("[data-grid] > li:not([data-reveal])")
    .evaluateAll((lis) => lis.map((li) => getComputedStyle(li).opacity));
  expect(opacities.every((o) => o === "1")).toBe(true);
});

test("reduced motion: the click just opens the movie page", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  const card = await open(page);
  await card.locator("a").click();
  await expect(page).toHaveURL(/\/movies\//);
  await expect(page.locator(".poster-flight")).toHaveCount(0);
  await expect(page.locator(".detail-poster > *")).toBeVisible();
});

test("a modified click (new tab) flies nothing", async ({ page, context }) => {
  const card = await open(page);
  const tab = context.waitForEvent("page");
  await card.locator("a").click({ modifiers: ["ControlOrMeta"] });
  await (await tab).close();
  await expect(page).toHaveURL(/\/lahore$/);
  await expect(page.locator(".poster-flight")).toHaveCount(0);
  await expect(page.locator("[data-flight-hold]")).toHaveCount(0);
});

test("hovering a card shows its runtime and language over the poster", async ({ page }) => {
  const card = await open(page);
  const line = card.locator(".movie-card-hover");
  await expect(line).toHaveAttribute("aria-hidden", "true");
  await expect(line).toHaveCSS("opacity", "0");
  await card.locator(".movie-card-poster").hover();
  await expect(line).toHaveCSS("opacity", "1");
  await expect(line).toHaveText(/\d+h|\d+m/);
});
