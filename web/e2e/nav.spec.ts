import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/**
 * Figma redesign PR 2: the always-visible nav in a real browser. From 900px one sticky bar
 * (tabs, search box, city, More); under 900px a slim top bar and a tab bar at the bottom of
 * the screen. Search behaviour is unchanged from the pull-tab nav.
 */

const header = (page: Page) => page.locator(".site-header");
const bar = (page: Page) => page.getByRole("navigation", { name: "Primary" });
const tabbar = (page: Page) => page.getByRole("navigation", { name: "Sections" });
const box = (page: Page) => page.getByRole("combobox", { name: "Search movies or cinemas" });

test("wide: tabs, search and city are visible at once, and the bar stays on scroll", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/lahore");
  await expect(bar(page).getByRole("link", { name: "Movies" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  for (const name of ["Cinemas", "Near me"])
    await expect(bar(page).getByRole("link", { name })).toBeVisible();
  await expect(box(page)).toBeVisible();
  await expect(page.getByRole("button", { name: "City: Lahore" })).toBeVisible();
  await expect(tabbar(page)).toBeHidden();
  const height = (await header(page).boundingBox())?.height ?? 0;
  expect(height).toBeGreaterThanOrEqual(64);
  expect(height).toBeLessThanOrEqual(66);

  await page.mouse.wheel(0, 1500);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(500);
  expect((await header(page).boundingBox())?.y).toBe(0); // sticky
});

test("phone: a slim top bar and a tab bar fixed to the bottom", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/lahore");
  await expect(bar(page)).toBeHidden();
  await expect(box(page)).toBeHidden();
  await expect(page.getByRole("button", { name: "City: Lahore" })).toBeVisible();
  await expect(tabbar(page)).toBeVisible();
  const tb = await tabbar(page).boundingBox();
  expect(Math.round((tb?.y ?? 0) + (tb?.height ?? 0))).toBe(800);
  for (const name of ["Movies", "Cinemas", "Near me", "Search"]) {
    const link = tabbar(page).getByRole("link", { name });
    await expect(link).toBeVisible();
    expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44); // touch target
  }
  // The footer's last line is not hidden behind the tab bar.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const notice = page.getByText(/uses the TMDB API but is not endorsed/);
  expect(((await notice.boundingBox())?.y ?? 0) + 20).toBeLessThan(tb?.y ?? 0);

  await tabbar(page).getByRole("link", { name: "Search" }).click();
  await expect(box(page)).toBeFocused();
  await expect(page.getByRole("button", { name: "City: Lahore" })).toBeHidden();
  expect((await page.locator(".nav-field").boundingBox())?.width).toBeGreaterThan(300);
  await page.getByRole("button", { name: "Close search" }).click();
  await expect(page.getByRole("button", { name: "City: Lahore" })).toBeVisible();
  await expect(tabbar(page).getByRole("link", { name: "Search" })).toBeFocused();
});

test("typing straight after `/` keeps every key (phone, where the box opens first)", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/lahore");
  await page.waitForLoadState("networkidle"); // hydrated
  await page.locator("body").press("/");
  await page.keyboard.type("sanj", { delay: 30 });
  await expect(box(page)).toHaveValue("sanj");
  await expect(page.getByRole("option", { name: /Sanjog/ })).toBeVisible();
});

test("`/` focuses search; results are text links to the city's movies", async ({ page }) => {
  await page.goto("/lahore");
  await page.waitForLoadState("networkidle");
  await page.locator("body").press("/");
  await expect(box(page)).toBeFocused();
  await box(page).fill("zz");
  await expect(page.getByRole("listbox", { name: "Search results" })).toBeVisible();
  await expect(page.getByRole("option", { name: "See all results" })).toHaveAttribute(
    "href",
    "/search?q=zz",
  );
  await expect(page.getByRole("listbox", { name: "Search results" }).locator("img")).toHaveCount(0);
  await box(page).press("Escape");
  await expect(page.getByRole("listbox", { name: "Search results" })).toBeHidden();
  await box(page).press("Escape");
  await expect(box(page)).not.toBeFocused();
  await expect(box(page)).toHaveValue("");
});

test("the city picker goes to the chosen city's page", async ({ page }) => {
  await page.goto("/lahore");
  await page.getByRole("button", { name: "City: Lahore" }).click();
  await header(page).getByRole("option", { name: "Karachi" }).click();
  await expect(page).toHaveURL(/\/karachi$/);
  await expect(page.getByRole("button", { name: "City: Karachi" })).toBeVisible();
});

for (const scheme of ["light", "dark"] as const) {
  for (const width of [375, 1280]) {
    test(`bar, menus and tab bar: AA contrast at ${width}px (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/lahore");
      await header(page).getByRole("button", { name: "More" }).click();
      await expect(page.getByRole("menu", { name: "More" })).toBeVisible();
      const r = await new AxeBuilder({ page }).include(".site-header").include(".tabbar").analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`)).toEqual(
        [],
      );
      await page.screenshot({ path: `test-results/screenshots/nav-${scheme}-${width}.png` });
    });
  }
}

test("without JavaScript the links and the search form still work", async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/lahore");
  for (const name of ["Movies", "Cinemas", "Near me"])
    await expect(bar(page).getByRole("link", { name })).toBeVisible();
  await box(page).fill("sanjog");
  await box(page).press("Enter");
  await expect(page).toHaveURL(/\/search\?q=sanjog$/);
  await context.close();
});

test("city hero: 3 slides, Next scrolls one slide, the counter follows; one high-priority image", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/lahore");
  const hero = page.getByRole("region", { name: "Featured movies" });
  await expect(hero.getByRole("group")).toHaveCount(3);
  await expect(hero.getByText("1 of 3")).toBeVisible();
  await hero.getByRole("button", { name: "Next movie" }).click();
  await expect(hero.getByText("2 of 3")).toBeVisible();
  await expect(hero.getByRole("button", { name: "Previous movie" })).toBeEnabled();
  expect(await page.locator('img[fetchpriority="high"]').count()).toBeLessThanOrEqual(1);
  // The grid starts after the hero's 3 movies.
  const heroTitles = await hero.getByRole("heading", { level: 2 }).allTextContents();
  const gridTitles = await page.locator("[data-grid] > li a > span:nth-child(2)").allTextContents();
  for (const t of heroTitles) expect(gridTitles).not.toContain(t);
});
