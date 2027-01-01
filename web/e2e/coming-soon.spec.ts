import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test } from "@playwright/test";

/** Coming soon (design.md M34), from the mock API's five announced movies. */

const POSTER = readFileSync(join(__dirname, "fixtures", "poster.webp"));

test.beforeEach(async ({ page }) => {
  await page.route("https://img.e2e.invalid/**", (route) =>
    route.fulfill({ body: POSTER, contentType: "image/webp" }),
  );
});

test("the tab opens the page; a card opens the movie with each chain's date", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/movies");
  await page.locator(".nav-tabs").getByRole("link", { name: "Coming soon" }).click();
  await expect(page).toHaveURL(/\/coming-soon$/);
  await expect(page.getByRole("heading", { level: 1, name: "Coming soon" })).toBeVisible();
  const later = page.getByRole("region", { name: "Later" });
  await expect(later.getByRole("link")).toHaveCount(1);
  await expect(later.getByRole("img", { name: "Poster: Soon Film 05" })).toBeVisible();
  await expect(page.locator(".soon-group [data-grid] > li")).toHaveCount(5);
  await expect(page.getByRole("img", { name: "Soon Film 04 (no poster)" })).toHaveText(
    "Soon Film 04",
  );
  // Each heading stands over its row, which starts at the page's edge.
  const group = page.locator(".soon-group").first();
  const head = (await group.getByRole("heading").boundingBox())!;
  const card = (await group.getByRole("listitem").first().boundingBox())!;
  expect(head.y + head.height).toBeLessThanOrEqual(card.y);
  expect(Math.abs(head.x - card.x)).toBeLessThanOrEqual(1);

  await page.getByRole("link", { name: /Soon Film 03/ }).click();
  await expect(page).toHaveURL(/\/movies\/soon-film-03$/);
  const dates = page.getByRole("region", { name: /^In cinemas from/ });
  await expect(dates.getByRole("listitem")).toHaveText([/^Universal Cinemas/, /^Cinepax/]);
  await expect(page.getByRole("link", { name: "Release dates" })).toHaveAttribute(
    "href",
    "#showtimes",
  );
  await expect(page.getByRole("heading", { name: /Showtimes/ })).toHaveCount(0);
});

for (const [width, height] of [
  [390, 844],
  [320, 568],
] as const)
  test(`${width}px: the switch goes between Now showing and Coming soon, nothing sticks out`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/movies");
    const bar = page.locator(".movies-switch");
    await expect(bar.getByRole("link", { name: "Now showing" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    await bar.getByRole("link", { name: "Coming soon" }).click();
    await expect(page).toHaveURL(/\/coming-soon$/);
    await expect(bar.getByRole("link", { name: "Coming soon" })).toHaveAttribute(
      "aria-current",
      "page",
    );
    const over = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
    expect(over).toBeLessThanOrEqual(0);
  });

test("the home page has the row, a city page does not", async ({ page }) => {
  await page.goto("/");
  const row = page.getByRole("region", { name: "Coming soon" });
  await expect(row.getByRole("listitem")).toHaveCount(4); // the one without a poster is left out
  await expect(row.getByRole("link", { name: /See all/ })).toHaveAttribute("href", "/coming-soon");
  await page.goto("/lahore");
  await expect(page.getByRole("region", { name: "Coming soon" })).toHaveCount(0);
});
