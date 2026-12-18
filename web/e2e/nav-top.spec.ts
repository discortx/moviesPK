import { expect, test } from "@playwright/test";

/**
 * The bar is see-through at the very top of the page and takes its surface back once the page
 * has moved (globals.css, `data-top`; SiteNav.tsx), with a fade between.
 */
const header = (page: import("@playwright/test").Page) => page.locator("header.site-header");
const alpha = (page: import("@playwright/test").Page) =>
  header(page).evaluate((el) => {
    const m = /rgba?\(([^)]+)\)|color\(srgb ([^)]+)\)/.exec(getComputedStyle(el).backgroundColor);
    const parts = (m?.[1] ?? m?.[2] ?? "").split(/[ ,/]+/).filter(Boolean);
    return parts.length > 3 ? Number(parts[3]) : 1;
  });

test("the nav is transparent at the top and solid once the page has moved", async ({ page }) => {
  await page.goto("/lahore");
  await expect(header(page)).toHaveAttribute("data-top", "");
  await expect.poll(() => alpha(page)).toBe(0);

  await page.evaluate(() => window.scrollTo({ top: 400, behavior: "instant" }));
  await expect(header(page)).not.toHaveAttribute("data-top", "");
  await expect.poll(() => alpha(page)).toBeGreaterThan(0.8); // faded in, not cut

  await page.evaluate(() => window.scrollTo({ top: 0, behavior: "instant" }));
  await expect(header(page)).toHaveAttribute("data-top", "");
  await expect.poll(() => alpha(page)).toBe(0);
});

test("the nav is solid at the top while the search is open", async ({ page }) => {
  await page.goto("/lahore");
  await page.getByRole("link", { name: "Search" }).first().click();
  await expect(header(page)).toHaveAttribute("data-search", "");
  await expect.poll(() => alpha(page)).toBeGreaterThan(0.8);
});
