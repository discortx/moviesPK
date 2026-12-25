import { expect, test, type Page } from "@playwright/test";

/**
 * The bar hangs from the top edge at the top of a page, and pops free of it, a whole capsule, once
 * the page has moved (globals.css "Site nav", `data-float`; SiteNav.tsx; design.md §0.6, M31): on
 * every page, at every width, always on screen.
 */
const header = (page: Page) => page.locator("header.site-header");
const bar = async (page: Page) => (await page.locator(".site-bar").boundingBox())!;
const top = async (page: Page) => Math.round((await bar(page)).y);
/** The square corners that make it look cut off by the screen's edge. */
const squared = (page: Page) =>
  page.locator(".bar-shape b").evaluate((el) => getComputedStyle(el).opacity);
const scrollTo = (page: Page, y: number) =>
  page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), y);

for (const width of [1280, 390])
  for (const path of ["/lahore", "/movies?city=lahore", "/cinemas"])
    test(`${path} at ${width}px: attached at the top, a floating capsule once the page has moved`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      expect(await top(page)).toBe(0);
      expect(await squared(page)).toBe("1");
      const { x, width: wide } = await bar(page);
      expect(Math.abs(x * 2 + wide - width)).toBeLessThanOrEqual(1); // in the middle
      expect(x).toBeGreaterThanOrEqual(16);

      await scrollTo(page, 400);
      await expect(header(page)).toHaveAttribute("data-float", "");
      await expect.poll(() => top(page)).toBe(12);
      await expect.poll(() => squared(page)).toBe("0");
      await expect(header(page).getByRole("link", { name: "Search" })).toBeInViewport();
      await expect(header(page).getByRole("link", { name: /, home$/ })).toBeInViewport();

      // It lets go at 32px and lands again at 8px: a small scroll never makes it flicker.
      await scrollTo(page, 20);
      await page.waitForTimeout(100);
      await expect(header(page)).toHaveAttribute("data-float", "");
      await scrollTo(page, 0);
      await expect(header(page)).not.toHaveAttribute("data-float", "");
      await expect.poll(() => top(page)).toBe(0);
      await scrollTo(page, 20);
      await page.waitForTimeout(100);
      await expect(header(page)).not.toHaveAttribute("data-float", "");
    });

test("Search opens in the floating bar too, and Escape gives the bar back", async ({ page }) => {
  await page.goto("/lahore");
  await page.waitForLoadState("networkidle");
  await scrollTo(page, 600);
  await expect(header(page)).toHaveAttribute("data-float", "");
  // Pressed where it is, as a finger does it: `click()` may scroll the page first.
  await expect.poll(() => top(page)).toBe(12);
  const glass = (await header(page).getByRole("link", { name: "Search" }).boundingBox())!;
  await page.mouse.click(glass.x + 22, glass.y + 22);
  await expect(header(page)).toHaveAttribute("data-search", "");
  const box = page.getByRole("combobox", { name: "Search movies or cinemas" });
  await expect(box).toBeFocused();
  await box.fill("sa");
  await expect(page.getByRole("option", { name: /Sanjog/ })).toBeInViewport();
  await box.press("Escape");
  await expect(box).toBeHidden();
  await expect(header(page).getByRole("link", { name: "Search" })).toBeFocused();
  expect(await page.evaluate(() => window.scrollY)).toBe(600); // not even the typing moved the page
});
