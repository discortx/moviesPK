import { readFileSync } from "node:fs";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/**
 * The nav in a real browser (design.md §0.6, M22). At the top of a page it has no surface; once
 * the page has moved it is a floating olive bar that stays on screen. From 900px it holds the tabs
 * (Home, Movies, Cinemas), Search and the city; under 900px the name, Search and city, with the
 * same tabs along the bottom of the screen. No More menu. Search opens inside the bar, in the
 * button's place (or, on a phone, over the whole bar).
 */

const header = (page: Page) => page.locator(".site-header");
const bar = (page: Page) => page.getByRole("navigation", { name: "Primary" });
const tabbar = (page: Page) => page.getByRole("navigation", { name: "Sections" });
const box = (page: Page) => page.getByRole("combobox", { name: "Search movies or cinemas" });
const pill = (page: Page) => header(page).getByRole("link", { name: "Search" });
/**
 * Waits for the hero's entrance (globals.css, "Entrances") to end before measuring or clicking it.
 * Not for its running progress line, which is the slideshow's 8-second timer.
 */
const settled = (page: Page) =>
  page.locator(".hero").evaluate((el) =>
    // allSettled: a transition cut short by the next one rejects.
    Promise.allSettled(
      el
        .getAnimations({ subtree: true })
        .filter((a) => !(a as CSSAnimation).animationName?.startsWith("hero-fill"))
        .map((a) => a.finished),
    ),
  );

test("wide: tabs, Search and city; on scroll they float along in an olive bar", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/movies?city=lahore");
  await expect(bar(page).getByRole("link", { name: "Movies" })).toHaveAttribute(
    "aria-current",
    "page",
  );
  await expect(bar(page).getByRole("link")).toHaveText(["Home", "Movies", "Cinemas"]);
  await expect(header(page).getByRole("button", { name: "More" })).toHaveCount(0);
  await expect(pill(page)).toBeVisible();
  await expect(box(page)).toBeHidden();
  await expect(page.getByRole("button", { name: "City: Lahore" })).toBeVisible();
  await expect(tabbar(page)).toBeHidden();
  // The name and tabs are in a pill that starts with the page's column.
  const main = (await page.locator(".nav-main").boundingBox())!;
  expect([main.x, main.y, main.height]).toEqual([32, 32, 60]);
  // The current tab sits on a filled pill: the bar's sliding fill, under that tab.
  const current = bar(page).getByRole("link", { name: "Movies" });
  const tabBox = await current.boundingBox();
  await expect
    .poll(() =>
      bar(page).evaluate((nav) => {
        const fill = getComputedStyle(nav, "::before");
        const left = nav.getBoundingClientRect().left + new DOMMatrix(fill.transform).m41;
        return { opacity: fill.opacity, bg: fill.backgroundColor, left: Math.round(left) };
      }),
    )
    .toEqual({
      opacity: "1",
      bg: expect.not.stringMatching(/^rgba\(0, 0, 0, 0\)$/),
      left: Math.round(tabBox!.x),
    });

  await page.mouse.wheel(0, 1500);
  await expect.poll(() => page.evaluate(() => window.scrollY)).toBeGreaterThan(500);
  // The floating bar: 940px wide, centred, 12px from the top, with everything still in it.
  const float = page.locator(".site-bar");
  await expect.poll(() => float.boundingBox()).toEqual({ x: 170, y: 12, width: 940, height: 60 });
  await expect(bar(page).getByRole("link", { name: "Cinemas" })).toBeInViewport();
  await expect(pill(page)).toBeInViewport();
  await expect(page.getByRole("button", { name: "City: Lahore" })).toBeInViewport();
});

for (const width of [1920, 1280, 920, 800])
  test(`${width}px: the bar is in the same place and colours on every page`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const looks = new Set<string>();
    for (const path of [
      "/",
      "/movies",
      "/cinemas",
      "/movies/hexed",
      "/cinemas/cinestar-township-lahore",
      "/about",
    ]) {
      await page.goto(path);
      await expect(pill(page)).toBeVisible();
      looks.add(
        await page.evaluate(() =>
          JSON.stringify(
            [".nav-main", ".nav-mark", ".nav-tabs", ".nav-search-pill", ".nav-city"].map((s) => {
              const el = document.querySelector(s)!;
              const { x, y, width, height } = el.getBoundingClientRect();
              const { color, backgroundColor } = getComputedStyle(el);
              return [s, x, y, width, height, color, backgroundColor];
            }),
          ),
        ),
      );
    }
    expect([...looks]).toHaveLength(1);
  });

for (const width of [900, 1024, 1100])
  test(`${width}px: the open search field never covers the tabs`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    await page.goto("/");
    await page.waitForLoadState("networkidle");
    await pill(page).click();
    await expect(box(page)).toBeFocused();
    await expect
      .poll(async () => (await page.locator(".nav-finder").boundingBox())!.width)
      .toBeGreaterThanOrEqual(160);
    const main = (await page.locator(".nav-main").boundingBox())!;
    const field = (await page.locator(".nav-field").boundingBox())!;
    expect(field.x).toBeGreaterThanOrEqual(main.x + main.width);
    await page.screenshot({ path: `test-results/screenshots/nav-search-${width}.png` });
  });

test("wide: Search opens in the pill's place, wider, and nothing else moves; Escape undoes it", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/lahore");
  await page.waitForLoadState("networkidle");
  // The nav's own animations only.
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
  // Empty: the city's popular movies, in a panel as wide as the field, right under it.
  await expect(page.getByRole("group", { name: "Popular in Lahore" })).toBeVisible();
  const panel = (await page.locator(".nav-results").boundingBox())!;
  expect(Math.abs(panel.x - field.x)).toBeLessThanOrEqual(1);
  expect(Math.abs(panel.width - Math.max(field.width, 320))).toBeLessThanOrEqual(1);
  expect(panel.y).toBeGreaterThan(field.y + field.height);
  await box(page).fill("sa");
  await expect(page.getByRole("option", { name: /Sanjog/ })).toBeVisible(); // not clipped
  await page.screenshot({ path: "test-results/screenshots/nav-search-1280.png" });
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
  for (const name of ["Home", "Movies", "Cinemas"]) {
    const link = tabbar(page).getByRole("link", { name });
    await expect(link).toBeVisible();
    expect((await link.boundingBox())?.height).toBeGreaterThanOrEqual(44); // touch target
  }
  // The footer's last line is not hidden behind the tab bar.
  await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
  const notice = page.getByText(/uses TMDB and the TMDB APIs but is not endorsed/);
  expect(((await notice.boundingBox())?.y ?? 0) + 20).toBeLessThan(tb?.y ?? 0);

  await pill(page).click();
  await expect(box(page)).toBeFocused();
  await expect(page.getByRole("button", { name: "City: Lahore" })).toBeHidden();
  expect((await page.locator(".nav-field").boundingBox())?.width).toBeGreaterThan(300);
  await page.screenshot({ path: "test-results/screenshots/nav-search-375.png" });
  await page.getByRole("button", { name: "Close search" }).click();
  await expect(page.getByRole("button", { name: "City: Lahore" })).toBeVisible();
  await expect(pill(page)).toBeFocused();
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

test("`/` focuses search; matches link to the city's movies with thumbnails; none, suggestions", async ({
  page,
}) => {
  await page.goto("/lahore");
  await page.waitForLoadState("networkidle");
  await page.locator("body").press("/");
  await expect(box(page)).toBeFocused();
  await box(page).fill("sa");
  const results = page.getByRole("listbox", { name: "Search results" });
  await expect(results).toBeVisible();
  await expect(page.getByRole("option", { name: "See all results" })).toHaveAttribute(
    "href",
    "/search?q=sa&city=lahore",
  );
  await expect(page.getByRole("option", { name: /Sanjog/ }).locator("img")).toHaveCount(1);
  // Nothing matches: a note, and suggestions that fill the box.
  await box(page).fill("zzqx");
  await expect(page.getByText("Nothing matches \u201czzqx\u201d")).toBeVisible();
  await expect(results).toBeHidden();
  const chip = page.getByRole("group", { name: "Suggestions" }).getByRole("button").first();
  const word = (await chip.textContent())!;
  await chip.click();
  await expect(box(page)).toHaveValue(word);
  await expect(box(page)).toBeFocused();
  await expect(results).toBeVisible();
  await box(page).press("Escape");
  await expect(results).toBeHidden();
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

test("home is All cities: every city's movies, a link to all cinemas; a city and back again", async ({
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
  // A few cinema tickets (design.md M19): up to six, the first four on a phone; then one link to
  // every cinema on /cinemas.
  const cinemas = page.getByRole("region", { name: "Cinemas" });
  const cards = cinemas.locator("a.ticket");
  const shown = await cards.count();
  expect(shown).toBeGreaterThan(0);
  expect(shown).toBeLessThanOrEqual(6);
  await expect(cards.filter({ visible: true })).toHaveCount(shown); // all of them at 1280px
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(cards.filter({ visible: true })).toHaveCount(Math.min(shown, 4));
  await page.setViewportSize({ width: 1280, height: 800 });
  await expect(cinemas.getByRole("link", { name: /^All \d+ cinemas$/ })).toHaveAttribute(
    "href",
    "/cinemas",
  );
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
  for (const name of ["Home", "Movies", "Cinemas"])
    await expect(bar(page).getByRole("link", { name })).toBeVisible();
  await pill(page).click();
  await expect(page).toHaveURL(/\/search$/);
  // The page's plain form works without JavaScript.
  await page.getByRole("searchbox", { name: "Movie or cinema" }).fill("sanjog");
  await page.getByRole("main").getByRole("button", { name: "Search" }).click();
  await expect(page).toHaveURL(/\/search\?q=sanjog$/);
  await context.close();
});

test("featured movies: a slideshow; one high-priority image; the lines and Showtimes work", async ({
  page,
}) => {
  const image = readFileSync(join(__dirname, "fixtures", "poster.webp"));
  await page.route("https://img.e2e.invalid/**", (route) =>
    route.fulfill({ status: 200, contentType: "image/webp", body: image }),
  );
  // The pointer rests on the hero from the start, so the slideshow waits however slow the load.
  await page.mouse.move(640, 300);
  await page.goto("/lahore", { waitUntil: "commit" });
  await page.mouse.move(640, 310);
  const hero = page.getByRole("region", { name: "Featured movies" });
  const title = hero.getByRole("heading", { level: 2 });
  // At the most Lahore cinemas (3), then first A–Z.
  await expect(title).toHaveText("Fixture Film 03");
  expect(await page.locator('img[fetchpriority="high"]').count()).toBe(1);
  await expect(page.locator("img.hero-backdrop").first()).toHaveAttribute("fetchpriority", "high");
  await expect(title.getByRole("link")).toHaveAttribute(
    "href",
    "/movies/fixture-film-03?city=lahore",
  );
  const lines = hero.getByRole("group", { name: "Choose a movie" }).getByRole("button");
  await expect(lines).toHaveCount(5); // four movies and Pause
  await page.waitForLoadState("networkidle"); // hydrated
  await hero.getByRole("button", { name: "Pause the slideshow" }).click();
  await expect(hero).not.toHaveAttribute("data-play", "");
  const second = lines.nth(1);
  const name = (await second.getAttribute("aria-label"))!;
  await second.click();
  await expect(title).toHaveText(name);
  await expect(second).toHaveAttribute("aria-current", "true");
  await lines.first().click();
  await expect(title).toHaveText("Fixture Film 03");
  await hero.getByRole("link", { name: "Showtimes for Fixture Film 03" }).click();
  await expect(page).toHaveURL(/\/movies\/fixture-film-03\?city=lahore#showtimes$/);
});

test("featured movies: the slideshow moves on by itself, not under the pointer or with reduced motion", async ({
  page,
}) => {
  await page.goto("/lahore");
  await page.waitForLoadState("networkidle");
  const hero = page.getByRole("region", { name: "Featured movies" });
  const line = () =>
    hero
      .locator('[aria-current="true"] i')
      .evaluate((el) => el.getAnimations().map((a) => a.playState));
  await expect(hero).toHaveAttribute("data-play", "");
  await expect.poll(line).toEqual(["running"]);
  await hero.hover();
  await expect.poll(line).toEqual(["paused"]);
  await page.mouse.move(5, 5);
  await expect.poll(line).toEqual(["running"]);
  await hero
    .locator('[aria-current="true"] i')
    .evaluate((el) => el.getAnimations().forEach((a) => a.finish()));
  await expect(hero.getByRole("heading", { level: 2 })).not.toHaveText("Fixture Film 03");

  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.reload();
  await expect(hero).toHaveAttribute("data-play", "");
  expect(await line()).toEqual([]);
});

test("home rows: Now showing is two lines; a themed row slides with its arrows", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 800, height: 900 });
  await page.goto("/lahore");
  await page.waitForLoadState("networkidle");
  // Two lines of 4 at this width; the rest are on /movies.
  const now = page.locator(".now-grid > li");
  await expect(now.filter({ visible: true })).toHaveCount(8);
  await expect(page.getByRole("link", { name: "See all movies" })).toHaveAttribute(
    "href",
    "/movies?city=lahore",
  );
  const row = page.getByRole("region", { name: "Horror nights" });
  const list = row.getByRole("list");
  const back = row.getByRole("button", { name: "Horror nights: back" });
  const more = row.getByRole("button", { name: "Horror nights: more" });
  await expect(back).toBeDisabled();
  await expect(more).toBeEnabled();
  await more.click();
  await expect.poll(() => list.evaluate((el) => el.scrollLeft)).toBeGreaterThan(0);
  await expect(back).toBeEnabled();
  await list.evaluate((el) => el.scrollTo({ left: el.scrollWidth }));
  await expect(more).toBeDisabled();
  await back.click();
  await expect(more).toBeEnabled();

  // A phone swipes: no arrows, and Now showing is two lines of 3.
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(more).toBeHidden();
  await expect(now.filter({ visible: true })).toHaveCount(6);
});

test("day strip: Today and Tomorrow, then the calendar's dialog reaches an empty day and back", async ({
  page,
}) => {
  // The day strip is on /movies (design.md M19).
  await page.goto("/movies?city=lahore");
  await page.waitForLoadState("networkidle");
  const strip = page.getByRole("navigation", { name: "Date" });
  // Only Today and Tomorrow, then the calendar. The mock lists shows for today and the next 5
  // days; the other 9 of the 15 are empty.
  await expect(strip.getByRole("button")).toHaveCount(3);
  const choose = strip.getByRole("button", { name: "More dates" });
  const dialog = page.getByRole("dialog", { name: "Choose a date" });
  await expect(dialog).toBeHidden();
  // Escape closes it (after the motion) and focus returns to the calendar.
  await choose.click();
  await expect(dialog).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(dialog).toBeHidden();
  await expect(choose).toBeFocused();
  await choose.click();
  const every = dialog.getByRole("list", { name: "Every date" }).getByRole("button");
  await expect(every).toHaveCount(15); // today to today + 14
  await expect(every.filter({ hasText: "no shows listed yet" })).toHaveCount(9);
  await every.last().click();
  await expect(page).toHaveURL(/\/movies\?city=lahore&date=\d{4}-\d{2}-\d{2}$/);
  await expect(dialog).toBeHidden();
  await expect(choose).toBeFocused();
  await expect(page.getByText(/^No showtimes are listed for .+ yet\./)).toBeVisible();
  await expect(strip.getByRole("button")).toHaveCount(4); // the chosen day joins the strip
  await page.getByRole("button", { name: "Back to today" }).click();
  await expect(page).toHaveURL(/\/movies\?city=lahore$/);
  await expect(page.locator("[data-grid] > li")).toHaveCount(12);
});

test("toolbar and the open filter sheet: no axe violations; Escape returns focus", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/movies?city=lahore");
  await page.waitForLoadState("networkidle");
  const filtersButton = page.getByRole("button", { name: "Filters" });
  await filtersButton.click();
  const sheet = page.getByRole("dialog", { name: "Filters" });
  await expect(sheet).toBeVisible();
  const r = await new AxeBuilder({ page }).include(".city-toolbar").include(".sheet").analyze();
  expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`)).toEqual([]);
  await page.screenshot({ path: "test-results/screenshots/filter-sheet-375.png" });
  const first = sheet.getByRole("radio").first();
  await first.focus();
  await page.keyboard.press("ArrowRight");
  await expect(first).not.toBeChecked();
  await page.keyboard.press("Shift+Tab");
  await expect(sheet.getByRole("button", { name: "Clear all" })).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(first).toBeChecked();
  await expect(first).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(filtersButton).toBeFocused();
});

test("phone: the genre chips and Filters share one row; the chips scroll, Filters stays in view", async ({
  page,
}) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/movies?city=lahore");
  // Lahore's list loads in the browser (the HTML is all cities): measure once it is in.
  await page.waitForLoadState("networkidle");
  const filtersButton = page.getByRole("button", { name: "Filters" });
  const genres = page.getByRole("group", { name: "Genre" });
  const f = (await filtersButton.boundingBox())!;
  const g = (await genres.boundingBox())!;
  expect(Math.abs(f.y - g.y)).toBeLessThanOrEqual(4); // one row
  expect(f.x + f.width).toBeLessThanOrEqual(360);
  expect(await genres.evaluate((el) => el.scrollWidth > el.clientWidth)).toBe(true);
  await page.evaluate(() => window.scrollBy(0, 300)); // clear of the bottom tab bar
  await page
    .locator(".city-toolbar")
    .screenshot({ path: "test-results/screenshots/toolbar-360.png" });
});

for (const [width, height] of [
  [1920, 1080],
  [1440, 900],
  [1280, 800],
  [1024, 768],
  [768, 1024],
  [390, 844],
  [360, 740],
] as const) {
  test(`${width}×${height}: the hero's size, its notch round Search and the city, nothing cut off`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/lahore");
    await settled(page);
    const card = (await page.locator(".hero-card").boundingBox())!;
    const wide = width > 760;
    const tall = wide ? Math.min(760, Math.max(520, height * 0.78)) : Math.max(420, height * 0.62);
    expect(Math.abs(card.height - tall)).toBeLessThanOrEqual(1);
    expect(card.y + card.height).toBeLessThanOrEqual(height); // whole on the first screen
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    // The title is inside the card; from 761px so is "Next show", and the bar lies over it.
    const inside = async (selector: string) => {
      const b = (await page.locator(selector).boundingBox())!;
      expect(b.x, selector).toBeGreaterThanOrEqual(card.x);
      expect(b.x + b.width, selector).toBeLessThanOrEqual(card.x + card.width);
      expect(b.y, selector).toBeGreaterThanOrEqual(card.y);
      expect(b.y + b.height, selector).toBeLessThanOrEqual(card.y + card.height);
    };
    await inside(".hero-title");
    if (wide) {
      await inside(".hero-next");
      await inside(".site-brand");
    } else expect(card.y).toBeGreaterThanOrEqual(56); // under the bar
    await page.screenshot({ path: `test-results/screenshots/first-screen-${width}x${height}.png` });
  });
}
