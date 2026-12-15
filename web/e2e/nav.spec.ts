import { readFileSync } from "node:fs";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/**
 * The nav in a real browser (design.md §D, restyled 2026-12-14). A full-width bar that stays at
 * the top of the screen: from 900px it holds the tabs (Movies, Cinemas), a Search pill and the
 * city; under 900px the name and city, with a tab bar (Movies, Cinemas, Search) along the
 * bottom of the screen. No More menu (design.md §0.6). Search opens
 * inside the bar, in the pill's place (or, on a phone, over the whole bar).
 */

const header = (page: Page) => page.locator(".site-header");
const bar = (page: Page) => page.getByRole("navigation", { name: "Primary" });
const tabbar = (page: Page) => page.getByRole("navigation", { name: "Sections" });
const box = (page: Page) => page.getByRole("combobox", { name: "Search movies or cinemas" });
const pill = (page: Page) => header(page).getByRole("link", { name: "Search" });

test("wide: a full-width bar with tabs, Search and city, that stays on scroll", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/lahore");
  await expect(bar(page).getByRole("link", { name: "Movies" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(bar(page).getByRole("link", { name: "Cinemas" })).toBeVisible();
  await expect(bar(page).getByRole("link")).toHaveCount(2);
  await expect(header(page).getByRole("button", { name: "More" })).toHaveCount(0);
  await expect(pill(page)).toBeVisible();
  await expect(box(page)).toBeHidden();
  await expect(page.getByRole("button", { name: "City: Lahore" })).toBeVisible();
  await expect(tabbar(page)).toBeHidden();
  const head = await header(page).boundingBox();
  expect(head?.y).toBe(0);
  expect(head?.x).toBe(0);
  expect(head?.width).toBe(1280); // edge to edge
  expect(head?.height).toBe(64);
  // The current tab is a filled pill.
  const current = bar(page).getByRole("link", { name: "Movies" });
  expect(await current.evaluate((el) => getComputedStyle(el).backgroundColor)).not.toBe(
    "rgba(0, 0, 0, 0)",
  );

  await page.mouse.wheel(0, 1500);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(500);
  expect((await header(page).boundingBox())?.y).toBe(0); // stays on screen
});

test("wide: Search opens in the pill's place, wider, and nothing else moves; Escape undoes it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/lahore");
  await page.waitForLoadState("networkidle");
  // The nav's own animations (the city hero's progress line always runs one of its own).
  const settled = () =>
    page.waitForFunction(
      () =>
        document.getAnimations().filter((a) => {
          const el = (a.effect as KeyframeEffect | null)?.target;
          return el?.closest(".site-header");
        }).length === 0,
    );
  const city = page.getByRole("button", { name: "City: Lahore" });
  const pillBefore = (await pill(page).boundingBox())!;
  const tabBefore = (await bar(page).boundingBox())!;
  const cityBefore = (await city.boundingBox())!;
  await pill(page).click();
  await expect(box(page)).toBeFocused();
  await settled();
  const field = (await page.locator(".nav-field").boundingBox())!;
  expect(field.width).toBeGreaterThan(280); // wider than the pill
  // It ends where the pill ended, and grew leftwards.
  expect(Math.abs(field.x + field.width - (pillBefore.x + pillBefore.width))).toBeLessThanOrEqual(
    1,
  );
  await expect(bar(page)).toBeVisible(); // the tabs stay, where they were
  expect(await bar(page).boundingBox()).toEqual(tabBefore);
  expect(await city.boundingBox()).toEqual(cityBefore);
  await box(page).fill("sa");
  await expect(page.getByRole("option", { name: /Sanjog/ })).toBeVisible(); // not clipped
  await page.screenshot({ path: "test-results/screenshots/nav-search-1280.png" });
  await box(page).press("Escape"); // hides the results
  await box(page).press("Escape"); // closes search
  await expect(box(page)).toBeHidden();
  await settled();
  expect(await pill(page).boundingBox()).toEqual(pillBefore);
  await expect(pill(page)).toBeFocused();
});

test("phone: a top bar and a tab bar along the bottom edge", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/lahore");
  await expect(bar(page)).toBeHidden();
  await expect(box(page)).toBeHidden();
  await expect(page.getByRole("button", { name: "City: Lahore" })).toBeVisible();
  await expect(tabbar(page)).toBeVisible();
  const tb = await tabbar(page).boundingBox();
  expect(Math.round((tb?.y ?? 0) + (tb?.height ?? 0))).toBe(800);
  expect(Math.round(tb?.x ?? 0)).toBe(0);
  expect(Math.round(tb?.width ?? 0)).toBe(375);
  await expect(tabbar(page).getByRole("link")).toHaveCount(3);
  for (const name of ["Movies", "Cinemas", "Search"]) {
    const link = tabbar(page).getByRole("link", { name });
    await expect(link).toBeVisible();
    expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44); // touch target
  }
  // The footer's last line is not hidden behind the tab bar.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const notice = page.getByText(/uses TMDB and the TMDB APIs but is not endorsed/);
  expect(((await notice.boundingBox())?.y ?? 0) + 20).toBeLessThan(tb?.y ?? 0);

  await tabbar(page).getByRole("link", { name: "Search" }).click();
  await expect(box(page)).toBeFocused();
  await expect(page.getByRole("button", { name: "City: Lahore" })).toBeHidden();
  expect((await page.locator(".nav-field").boundingBox())?.width).toBeGreaterThan(300);
  await page.screenshot({ path: "test-results/screenshots/nav-search-375.png" });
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
  await expect(box(page)).toBeHidden();
  await expect(page.locator('.site-header input[name="q"]')).toHaveValue("");
  await expect(pill(page)).toBeFocused();
});

test("the city picker goes to the chosen city's page", async ({ page }) => {
  await page.goto("/lahore");
  await page.getByRole("button", { name: "City: Lahore" }).click();
  await header(page).getByRole("option", { name: "Karachi" }).click();
  await expect(page).toHaveURL(/\/karachi$/);
  await expect(page.getByRole("button", { name: "City: Karachi" })).toBeVisible();
});

test("home is All cities: every city's movies and cinemas; a city and back again", async ({
  page,
}) => {
  const movieLists: string[] = [];
  page.on("request", (r) => {
    if (r.url().includes("/api/v1/movies?")) movieLists.push(r.url());
  });
  await page.goto("/");
  await expect(
    page.getByRole("heading", { level: 1, name: "Now showing", exact: true }),
  ).toBeVisible();
  const cityButton = header(page).getByRole("button", { name: "City: All cities" });
  await expect(cityButton).toBeVisible();
  await expect(cityButton).toContainText("All cities");
  // The cinemas, grouped by city in the bundled order.
  const cinemas = page.getByRole("region", { name: "Cinemas" });
  await expect(cinemas.getByRole("heading", { level: 3 })).toHaveText([
    "Lahore",
    "Karachi",
    "Islamabad",
  ]);
  expect(movieLists.every((u) => !u.includes("city="))).toBe(true);

  await cityButton.click();
  await expect(header(page).getByRole("option", { name: "All cities" })).toHaveAttribute(
    "aria-selected",
    "true",
  );
  await header(page).getByRole("option", { name: "Karachi" }).click();
  await expect(page).toHaveURL(/\/karachi$/);
  await header(page).getByRole("button", { name: "City: Karachi" }).click();
  await header(page).getByRole("option", { name: "All cities" }).click();
  await expect(page).toHaveURL(/\/$/);
  await expect(header(page).getByRole("button", { name: "City: All cities" })).toBeVisible();
  expect(await page.evaluate(() => localStorage.length)).toBe(0); // nothing saved
});

for (const scheme of ["light", "dark"] as const) {
  for (const width of [375, 1280]) {
    test(`bar, menus and tab bar: AA contrast at ${width}px (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/lahore");
      await header(page).getByRole("button", { name: "City: Lahore" }).click();
      await expect(page.getByRole("listbox", { name: "Choose a city" })).toBeVisible();
      const r = await new AxeBuilder({ page }).include(".site-header").include(".tabbar").analyze();
      expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`)).toEqual(
        [],
      );
      await page.screenshot({ path: `test-results/screenshots/nav-${scheme}-${width}.png` });
    });
  }
}

test("without JavaScript the links work and Search goes to the search page", async ({
  browser,
}) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/lahore");
  for (const name of ["Movies", "Cinemas"])
    await expect(bar(page).getByRole("link", { name })).toBeVisible();
  await pill(page).click();
  await expect(page).toHaveURL(/\/search$/);
  await context.close();
});

test("city hero: 5 slides, the arrows and the counter; one high-priority image", async ({
  page,
}) => {
  const image = readFileSync(join(__dirname, "fixtures", "poster.webp"));
  await page.route("https://img.e2e.invalid/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/webp", body: image }),
  );
  // Reduced motion: the slideshow stays put while the arrows move it (there is no Pause).
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/lahore");
  const hero = page.getByRole("region", { name: "Featured movies" });
  await expect(hero.locator("[aria-roledescription=slide]")).toHaveCount(5);
  const current = hero.locator("[data-current]");
  await expect(current).toHaveAttribute("aria-label", /^1 of 5: /);
  await expect(hero.getByRole("button", { name: /slideshow/ })).toHaveCount(0);
  await hero.getByRole("button", { name: "Next movie" }).click();
  await expect(current).toHaveAttribute("aria-label", /^2 of 5: /);
  await expect(hero.getByText("02", { exact: true })).toBeVisible();
  await hero.getByRole("button", { name: "Previous movie" }).click();
  await hero.getByRole("button", { name: "Previous movie" }).click();
  await expect(current).toHaveAttribute("aria-label", /^5 of 5: /);
  // Only the current slide's links can be reached.
  await expect(hero.getByRole("link", { name: /^Showtimes\b/ })).toHaveCount(1);
  expect(await page.locator('img[fetchpriority="high"]').count()).toBe(1);
  await expect(page.locator("img.hero-backdrop").first()).toHaveAttribute("fetchpriority", "high");
});

test("city hero: no autoplay with reduced motion; it moves on by itself otherwise", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/lahore");
  const hero = page.getByRole("region", { name: "Featured movies" });
  await expect(hero.locator("[data-current]")).toHaveAttribute("aria-label", /^1 of 5: /);
  await expect(hero.locator(".hero-progress")).toHaveCount(0);
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.reload();
  // The pointer off the hero (it runs edge to edge from the top), so it does not hold.
  await page.mouse.move(640, page.viewportSize()!.height - 1);
  await expect(hero.locator("[data-current]")).toHaveAttribute("aria-label", /^2 of 5: /, {
    timeout: 10_000,
  });
});
