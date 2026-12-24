import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";

/**
 * The entrances (globals.css, "Entrances"; design.md §0.6 M17): the page's parts animate in
 * on load, posters below the screen wait and play as they scroll in (useReveal.ts), and the
 * pace quickens after the first move to another page (EnterPace.tsx). Nothing moves with
 * reduced motion, and everything ends fully visible.
 */

/** Without an answer from the image host the hero has no picture to animate. */
const pictures = (page: Page) =>
  page.route("https://img.e2e.invalid/**", (route) =>
    route.fulfill({
      status: 200,
      contentType: "image/webp",
      path: join(__dirname, "fixtures", "poster.webp"),
    }),
  );
const animationName = (page: Page, selector: string) =>
  page
    .locator(selector)
    .first()
    .evaluate((el) => getComputedStyle(el).animationName);

test("the hero, title and pills have their entrances", async ({ page }) => {
  await pictures(page);
  await page.goto("/lahore");
  await expect(page.locator(".hero")).toBeVisible();
  expect(await animationName(page, ".hero-backdrop")).toBe("enter-zoom");
  expect(await animationName(page, ".hero-title")).toBe("enter-wipe-up");
  expect(await animationName(page, ".hero-meta")).toBe("enter-wipe-up");
  // The day strip's pills are on /movies (design.md M19).
  await page.goto("/movies?city=lahore");
  expect(await animationName(page, "nav.glide > ul > li")).toBe("enter-pill");
});

test("posters below the screen wait, then rise in as they scroll into view", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/lahore");
  const cards = page.locator("[data-grid] > li");
  await expect(cards.first()).toHaveAttribute("data-reveal", "wait");
  await cards.first().scrollIntoViewIfNeeded();
  await expect(cards.first()).toHaveAttribute("data-reveal", "go");
  expect(await animationName(page, "[data-grid] > li")).toBe("enter-card");
  await expect
    .poll(() => cards.first().evaluate((el) => getComputedStyle(el).opacity), { timeout: 3_000 })
    .toBe("1");
});

test("reduced motion: no entrances and nothing waits", async ({ page }) => {
  await pictures(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/lahore");
  await expect(page.locator(".hero")).toBeVisible();
  for (const part of [".hero-backdrop", ".hero-title", ".hero-meta"])
    expect(await animationName(page, part), part).toBe("none");
  expect(await animationName(page, "[data-grid] > li")).toBe("none");
  await expect(page.locator("[data-reveal]")).toHaveCount(0);
});

test("after the first move to another page the entrances are quicker", async ({ page }) => {
  await page.goto("/lahore");
  await expect(page.locator("html[data-nav]")).toHaveCount(0);
  await page.locator("[data-grid] a").first().click();
  await expect(page).toHaveURL(/\/movies\//);
  await expect(page.locator("html[data-nav]")).toHaveCount(1);
  await expect(page.locator("html")).toHaveCSS("--enter-k", /^0?\.55$/);
});
