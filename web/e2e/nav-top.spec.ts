import { expect, test, type Page } from "@playwright/test";

/**
 * The bar has no surface at the very top of a page and is a floating olive bar once the page has
 * moved (globals.css, `data-top`; SiteNav.tsx; design.md §0.6, M22): on every page, at every width.
 */
const header = (page: Page) => page.locator("header.site-header");
const look = (page: Page) =>
  page.locator(".site-bar").evaluate((el) => getComputedStyle(el).backgroundColor);
const CLEAR = "rgba(0, 0, 0, 0)";
const OLIVE = "rgb(52, 57, 43)";
const scrollTo = (page: Page, top: number) =>
  page.evaluate((y) => window.scrollTo({ top: y, behavior: "instant" }), top);

for (const width of [1280, 390])
  for (const path of ["/lahore", "/movies?city=lahore", "/cinemas"])
    test(`${path} at ${width}px: clear at the top, floating once the page has moved`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height: 800 });
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await expect(header(page)).toHaveAttribute("data-top", "");
      expect(await look(page)).toBe(CLEAR);

      await scrollTo(page, 400);
      await expect(header(page)).not.toHaveAttribute("data-top", "");
      expect(await look(page)).toBe(OLIVE);
      await expect(header(page).getByRole("link", { name: "Search" })).toBeInViewport();
      await expect(header(page).getByRole("button", { name: /^City: / })).toBeInViewport();
      const bar = (await page.locator(".site-bar").boundingBox())!;
      expect(bar.x).toBeGreaterThan(0);
      expect(bar.x + bar.width).toBeLessThan(width);

      await scrollTo(page, 0);
      await expect(header(page)).toHaveAttribute("data-top", "");
      expect(await look(page)).toBe(CLEAR);
    });

test("Search opens in the floating bar too, and Escape gives the bar back", async ({ page }) => {
  await page.goto("/lahore");
  await page.waitForLoadState("networkidle");
  await scrollTo(page, 600);
  await expect(header(page)).not.toHaveAttribute("data-top", "");
  await header(page).getByRole("link", { name: "Search" }).click();
  await expect(header(page)).toHaveAttribute("data-search", "");
  const box = page.getByRole("combobox", { name: "Search movies or cinemas" });
  await expect(box).toBeFocused();
  await box.fill("sa");
  await expect(page.getByRole("option", { name: /Sanjog/ })).toBeInViewport();
  await box.press("Escape");
  await expect(box).toBeHidden();
  await expect(header(page).getByRole("link", { name: "Search" })).toBeFocused();
});
