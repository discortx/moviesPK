import { readFileSync } from "node:fs";
import { join } from "node:path";
import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/**
 * The nav in a real browser (design.md §0.6, M31): one olive bar in the middle of the top edge,
 * the same on every page, always on screen. From 900px it holds the tabs (Home, Movies, Cinemas)
 * with a projector beam on the current one, Search, the language and the city; under 900px a menu
 * button, the name and Search, and the menu has the rest. Search opens in the bar and pushes the
 * other parts aside; under 900px it covers the whole bar. No More menu.
 */

const header = (page: Page) => page.locator(".site-header");
const bar = (page: Page) => page.getByRole("navigation", { name: "Primary" });
const menu = (page: Page) => page.getByRole("navigation", { name: "Sections" });
const menuButton = (page: Page) => header(page).getByRole("button", { name: "Menu" });
/** The nav's own animations are over; the page's others do not count. */
const still = (page: Page) =>
  page.waitForFunction(() =>
    document
      .getAnimations()
      .every(
        (a) =>
          a.playState === "finished" ||
          !(a.effect as KeyframeEffect | null)?.target?.closest(".site-header"),
      ),
  );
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

test("wide: tabs, Search and city; the beam is on the current tab and follows the pointer", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/movies?city=lahore");
  const tab = (name: string) => bar(page).getByRole("link", { name });
  await expect(tab("Movies")).toHaveAttribute("aria-current", "page");
  await expect(bar(page).getByRole("link")).toHaveText([
    "Home",
    "Movies",
    "Cinemas",
    "Coming soon",
  ]);
  await expect(header(page).getByRole("button", { name: "More" })).toHaveCount(0);
  await expect(pill(page)).toBeVisible();
  await expect(box(page)).toBeHidden();
  await expect(page.getByRole("button", { name: "City: Lahore" })).toBeVisible();
  await expect(menuButton(page)).toBeHidden();
  await expect(menu(page)).toBeHidden();
  expect(await page.locator(".site-bar").boundingBox()).toEqual({
    x: 140,
    y: 0,
    width: 1000,
    height: 64,
  });
  const beam = page.locator(".nav-beam");
  const off = async (name: string) => {
    const [b, t] = [(await beam.boundingBox())!, (await tab(name).boundingBox())!];
    return Math.round(Math.abs(b.x - t.x));
  };
  await page.waitForLoadState("networkidle");
  await expect.poll(() => off("Movies")).toBeLessThanOrEqual(1);
  await expect(beam).toHaveCSS("opacity", "0.5");
  await tab("Cinemas").hover();
  await expect.poll(() => off("Cinemas")).toBeLessThanOrEqual(1);
  await page.mouse.move(640, 600);
  await expect.poll(() => off("Movies")).toBeLessThanOrEqual(1);
  await tab("Home").click();
  await expect(page).toHaveURL(/\/$/);
  await page.mouse.move(640, 600);
  await expect.poll(() => off("Home")).toBeLessThanOrEqual(1);
});

test("a page with no tab has no beam, until a tab is pointed at", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/about");
  await page.waitForLoadState("networkidle");
  const beam = page.locator(".nav-beam");
  await expect(beam).toHaveCSS("opacity", "0");
  await bar(page).getByRole("link", { name: "Movies" }).hover();
  await expect(beam).toHaveCSS("opacity", "0.5");
  await page.mouse.move(640, 600);
  await expect(beam).toHaveCSS("opacity", "0");
});

for (const width of [1920, 1280, 920, 800])
  test(`${width}px: the bar is in the same place and colours on every page`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const looks = new Set<string>();
    for (const path of [
      "/",
      "/movies",
      "/cinemas",
      "/coming-soon",
      "/movies/hexed",
      "/cinemas/cinestar-township-lahore",
      "/about",
    ]) {
      await page.goto(path);
      await expect(pill(page)).toBeVisible();
      // The page's script has moved the city into the menu.
      if (width < 900) await expect(page.locator(".nav-tools .nav-city")).toHaveCount(0);
      looks.add(
        await page.evaluate(() =>
          JSON.stringify(
            [".site-bar", ".nav-mark", ".nav-tabs", ".nav-search-pill", ".nav-city"].map((s) => {
              const el = document.querySelector(s);
              if (!el) return [s]; // the city is in the menu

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

for (const width of [320, 360, 768, 900, 1000, 1024, 1100, 1240, 1300, 1440])
  test(`${width}px: open Search covers nothing in the bar`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ["/gujranwala", "/ur/gujranwala"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      await page.locator(".nav-search-pill").click();
      await expect(page.locator(".nav-field input")).toBeFocused();
      await still(page);
      const boxes = await page.evaluate(() =>
        [
          ".nav-menu-btn",
          ".nav-mark",
          ".nav-wordmark",
          ".nav-tabs",
          ".nav-box",
          ".nav-end",
        ].flatMap((s) => {
          const el = document.querySelector(s);
          if (!el?.checkVisibility({ opacityProperty: true })) return [];
          const { left, right } = el.getBoundingClientRect();
          return right > left ? [{ s, left, right }] : [];
        }),
      );
      boxes.sort((a, b) => a.left - b.left);
      const inside = (await page.locator(".site-bar").boundingBox())!;
      expect(boxes[0]!.left, path).toBeGreaterThanOrEqual(inside.x);
      expect(boxes.at(-1)!.right, path).toBeLessThanOrEqual(inside.x + inside.width);
      boxes
        .slice(1)
        .forEach((b, i) =>
          expect(b.left, `${path}: ${boxes[i]!.s} and ${b.s}`).toBeGreaterThanOrEqual(
            boxes[i]!.right,
          ),
        );
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
      if (width < 900) {
        // The field is the whole bar: only its 3px ring is round it, and nothing else is left.
        expect(
          boxes.map((b) => b.s),
          path,
        ).toEqual([".nav-box"]);
        expect(await page.locator(".nav-box").boundingBox(), path).toEqual({
          x: inside.x + 3,
          y: inside.y + 3,
          width: inside.width - 6,
          height: inside.height - 6,
        });
        await expect(page.locator(".bar-shape b")).toHaveCSS("opacity", "0"); // no square corners
        continue;
      }
      // Some room to spare, for a device that draws the letters wider than this one.
      const gaps = boxes.slice(1).map((b, i) => b.left - boxes[i]!.right);
      expect(Math.max(...gaps), path).toBeGreaterThanOrEqual(12 + 12);
    }
    await page.screenshot({ path: `test-results/screenshots/nav-search-${width}.png` });
  });

test("320px: the name takes two lines and is the same size while Search opens and closes", async ({
  page,
}) => {
  await page.setViewportSize({ width: 320, height: 800 });
  for (const path of ["/gujranwala", "/ur/gujranwala"]) {
    await page.goto(path);
    await page.waitForLoadState("networkidle");
    const name = page.locator(".nav-wordmark");
    // The styled size: not rounded, and the same whatever the animation is doing.
    const size = () =>
      name.evaluate((el) => {
        const { width, height } = getComputedStyle(el);
        return [parseFloat(width), parseFloat(height)];
      });
    const shut = await size();
    expect(shut[1], path).toBeGreaterThan(34); // two lines; one is 26px, or 31px in Urdu
    await page.locator(".nav-search-pill").click();
    await expect(page.locator(".nav-field input")).toBeFocused();
    expect(await size(), `${path}, open`).toEqual(shut);
    await page.keyboard.press("Escape");
    await expect(page.locator(".site-header")).not.toHaveAttribute("data-wide");
    expect(await size(), `${path}, shut again`).toEqual(shut);
    const search = page.locator(".nav-search-pill");
    const [a, b] = [(await name.boundingBox())!, (await search.boundingBox())!];
    expect(a.x + a.width <= b.x || b.x + b.width <= a.x, `${path}: over Search`).toBe(true);
  }
});

for (const width of [320, 390])
  test(`${width}px: the name does not cross Search while it opens and closes`, async ({ page }) => {
    await page.setViewportSize({ width, height: 800 });
    for (const path of ["/gujranwala", "/ur/gujranwala"]) {
      await page.goto(path);
      await page.waitForLoadState("networkidle");
      for (const act of ["open", "close"]) {
        // Every frame from before the press until the bar is still again.
        const crossed = page.evaluate(
          () =>
            new Promise<number>((done) => {
              const name = document.querySelector(".nav-wordmark")!;
              const search = document.querySelector(".nav-search-pill")!;
              const from = performance.now();
              let frames = 0;
              const look = () => {
                const [a, b] = [name.getBoundingClientRect(), search.getBoundingClientRect()];
                const over = Math.min(a.right, b.right) - Math.max(a.left, b.left);
                if (over > 1 && Number(getComputedStyle(name).opacity) > 0.5) frames++;
                if (performance.now() - from < 1500) requestAnimationFrame(look);
                else done(frames);
              };
              look();
            }),
        );
        if (act === "open") await page.locator(".nav-search-pill").click();
        else await page.keyboard.press("Escape");
        expect(await crossed, `${path}, ${act}`).toBe(0);
      }
    }
  });

test("wide: Search opens in its place and pushes the rest aside; Escape puts everything back", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/lahore");
  await page.waitForLoadState("networkidle");
  const city = page.getByRole("button", { name: "City: Lahore" });
  const places = async () => ({
    bar: await page.locator(".site-bar").boundingBox(),
    tabs: await bar(page).boundingBox(),
    glass: await pill(page).boundingBox(),
    city: await city.boundingBox(),
  });
  const before = await places();
  await pill(page).click();
  await expect(box(page)).toBeFocused();
  await still(page);
  const open = await places();
  expect(open.bar!.width).toBeGreaterThan(before.bar!.width);
  expect(open.tabs!.x).toBeLessThan(before.tabs!.x);
  expect(open.city!.x).toBeGreaterThan(before.city!.x);
  const field = (await page.locator(".nav-box").boundingBox())!;
  expect(field.width).toBe(380);
  expect(Math.abs(field.x - open.glass!.x)).toBeLessThanOrEqual(1); // the button is its start
  // Empty: the city's popular movies, in a panel as wide as the field, clear of the bar.
  await expect(page.getByRole("group", { name: "Popular in Lahore" })).toBeVisible();
  const panel = page.locator(".nav-results");
  await expect
    .poll(async () => (await panel.boundingBox())!.y)
    .toBeGreaterThan(open.bar!.y + open.bar!.height);
  const p = (await panel.boundingBox())!;
  expect([Math.round(p.x), Math.round(p.width)]).toEqual([Math.round(field.x), 380]);
  await box(page).fill("sa");
  await expect(page.getByRole("option", { name: /Sanjog/ })).toBeVisible(); // not clipped
  await box(page).press("Escape"); // closes search
  await expect(box(page)).toBeHidden();
  await expect(header(page)).not.toHaveAttribute("data-wide", "");
  expect(await places()).toEqual(before);
  await expect(pill(page)).toBeFocused();

  // Pressed again halfway, it turns round; the last press wins.
  await pill(page).click();
  await page.waitForTimeout(120);
  await pill(page).click();
  await page.waitForTimeout(120);
  await pill(page).click();
  await expect(box(page)).toBeFocused();
  await still(page);
  expect(await places()).toEqual(open);
  await page.mouse.click(640, 700); // outside
  await expect(header(page)).not.toHaveAttribute("data-wide", "");
  expect(await places()).toEqual(before);
});

test("another window size closes Search at once and leaves nothing behind", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/lahore");
  await page.waitForLoadState("networkidle");
  await pill(page).click();
  await expect(box(page)).toBeFocused();
  await page.setViewportSize({ width: 1280, height: 500 }); // as when a keyboard comes up
  await page.waitForTimeout(100);
  await expect(box(page)).toBeFocused();
  await page.setViewportSize({ width: 950, height: 800 });
  await expect(header(page)).not.toHaveAttribute("data-wide", "");
  await expect(box(page)).toBeHidden();
  await expect(header(page).locator(".lang-switch a")).toBeVisible();
  expect(await header(page).locator(".lang-switch").getAttribute("inert")).toBeNull();
});

test("phone: a menu button, the name and Search; the menu has the pages, language and city", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 800 });
  await page.goto("/lahore");
  await page.waitForLoadState("networkidle");
  await expect(bar(page)).toBeHidden();
  await expect(box(page)).toBeHidden();
  await expect(header(page).getByRole("link", { name: "Cinema Ki Wadi, home" })).toBeVisible();
  const city = page.getByRole("button", { name: "City: Lahore" });
  await expect(city).toBeHidden();
  await expect(menu(page)).toBeHidden();

  await menuButton(page).click();
  await expect(menuButton(page)).toHaveAttribute("aria-expanded", "true");
  await still(page);
  for (const name of ["Home", "Movies", "Coming soon", "Cinemas"]) {
    const link = menu(page).getByRole("link", { name });
    await expect(link).toBeVisible();
    expect((await link.boundingBox())!.height).toBeGreaterThanOrEqual(44); // touch target
  }
  await expect(header(page).locator(".lang-switch a")).toBeVisible();
  await expect(city).toBeVisible();
  await page.screenshot({ path: "test-results/screenshots/nav-menu-375.png" });

  // Escape closes the city list, then the menu, and focus goes back each time.
  await city.click();
  await expect(header(page).getByRole("option", { name: "Lahore" })).toBeFocused();
  await expect(header(page).getByRole("option", { name: "Gujranwala" })).toBeInViewport();
  await page.keyboard.press("Escape");
  await expect(city).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(menu(page)).toBeHidden();
  await expect(menuButton(page)).toBeFocused();

  // A press outside closes it too; a page opens from it, and closes it.
  await menuButton(page).click();
  await expect(menu(page)).toBeVisible();
  await page.mouse.click(180, 760);
  await expect(menu(page)).toBeHidden();
  await menuButton(page).click();
  await menu(page).getByRole("link", { name: "Cinemas" }).click();
  await expect(page).toHaveURL(/\/cinemas\?city=lahore$/);
  await expect(menu(page)).toBeHidden();

  await pill(page).click();
  await expect(box(page)).toBeFocused();
  await still(page);
  await expect(page.locator(".nav-menu-btn")).toHaveCSS("opacity", "0"); // under the field
  await page.getByRole("button", { name: "Close search" }).click();
  await expect(box(page)).toBeHidden();
  await expect(pill(page)).toBeFocused();
  await expect(header(page)).not.toHaveAttribute("data-wide", "");
  await menuButton(page).click(); // it works again
  await expect(menu(page)).toBeVisible();
});

test("phone: choosing a city in the menu goes to its page; a short screen can reach every city", async ({
  page,
}) => {
  await page.setViewportSize({ width: 640, height: 360 });
  await page.goto("/lahore");
  await page.waitForLoadState("networkidle");
  await menuButton(page).click();
  await page.getByRole("button", { name: "City: Lahore" }).click();
  await header(page).getByRole("option", { name: "Gujranwala" }).click();
  await expect(page).toHaveURL(/\/gujranwala$/);
  await expect(menu(page)).toBeHidden();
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
    test(`bar and menus: AA contrast at ${width}px (${scheme})`, async ({ page }) => {
      await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
      await page.setViewportSize({ width, height: 800 });
      await page.goto("/lahore");
      await page.waitForLoadState("networkidle");
      if (width < 900) await menuButton(page).click();
      await header(page).getByRole("button", { name: "City: Lahore" }).click();
      await expect(page.getByRole("listbox", { name: "Choose a city" })).toBeVisible();
      const r = await new AxeBuilder({ page }).include(".site-header").analyze();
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
  for (const name of ["Home", "Movies", "Coming soon", "Cinemas"])
    await expect(bar(page).getByRole("link", { name })).toBeVisible();
  await pill(page).click();
  await expect(page).toHaveURL(/\/search$/);
  // The page's plain form works without JavaScript.
  await page.getByRole("searchbox", { name: "Movie or cinema" }).fill("sanjog");
  await page.getByRole("main").getByRole("button", { name: "Search" }).click();
  await expect(page).toHaveURL(/\/search\?q=sanjog$/);
  // A phone has no menu to open: the pages are one line under the bar.
  await page.setViewportSize({ width: 390, height: 800 });
  await page.goto("/lahore");
  await expect(menuButton(page)).toBeHidden();
  await expect(header(page).getByRole("link", { name: /, home$/ })).toBeVisible();
  await page.screenshot({ path: "test-results/screenshots/nav-no-js-390.png" });
  const links = (await menu(page).boundingBox())!;
  expect((await page.locator(".hero-card").boundingBox())!.y).toBeGreaterThan(
    links.y + links.height,
  );
  await menu(page).getByRole("link", { name: "Cinemas" }).click();
  await expect(page).toHaveURL(/\/cinemas/);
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
  const first = sheet.getByRole("checkbox").first();
  await first.focus();
  await page.keyboard.press("Space");
  await expect(first).toBeChecked();
  const chosen = await new AxeBuilder({ page }).include(".sheet").analyze();
  expect(chosen.violations.map((v) => v.id)).toEqual([]);
  await page.screenshot({ path: "test-results/screenshots/filter-sheet-chosen-375.png" });
  const clear = sheet.getByRole("button", { name: "Clear all" });
  await clear.focus();
  await page.keyboard.press("Enter");
  await expect(first).not.toBeChecked();
  await expect(clear).toBeFocused();
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(filtersButton).toBeFocused();
});

for (const [width, height] of [
  [1280, 800],
  [375, 800],
] as const) {
  test(`${width}px: filters in the search panel narrow it, alone and with words`, async ({
    page,
  }) => {
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width, height });
    await page.goto("/lahore");
    await page.waitForLoadState("networkidle");
    await page.getByRole("link", { name: "Search", exact: true }).click();
    const filters = page.locator(".nav-filter");
    const panel = page.locator(".nav-results");
    await expect(filters).toBeEnabled();
    await expect(panel).toBeVisible();
    const field = (await page.locator(".nav-field input").boundingBox())!;
    const button = (await filters.boundingBox())!;
    expect(Math.min(button.width, button.height)).toBeGreaterThanOrEqual(44);
    expect(field.x + field.width).toBeLessThanOrEqual(button.x);
    expect(field.width).toBeGreaterThanOrEqual(120); // room to type, and for the hint

    await filters.click();
    const comedy = panel.getByRole("checkbox", { name: /^Comedy/ });
    await expect(panel.getByText("Comedy", { exact: true })).toBeVisible();
    await expect(comedy).not.toBeChecked();
    await panel.getByText("Comedy", { exact: true }).click();
    await panel.getByText("Horror", { exact: true }).click();
    await expect(comedy).toBeChecked();
    await expect(filters).toHaveAccessibleName("Filters, 2 active");
    await page.screenshot({ path: `test-results/screenshots/search-filters-${width}.png` });
    expect(await panel.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeLessThanOrEqual(0);
    const r = await new AxeBuilder({ page }).include(".site-header").analyze();
    expect(r.violations.map((v) => v.id)).toEqual([]);

    // Another dropdown takes the first one's place; its pills can't be reached when folded.
    await panel.getByRole("button", { name: /^Language/ }).click();
    await expect(comedy).toBeHidden();
    await expect(panel.getByRole("checkbox").first()).toBeVisible();
    await page.screenshot({ path: `test-results/screenshots/search-language-${width}.png` });

    // Words and filters together; typing folds the pills.
    await box(page).fill("sa");
    await expect(panel.getByRole("checkbox")).toHaveCount(0);
    await page.screenshot({ path: `test-results/screenshots/search-words-${width}.png` });
    await panel.getByRole("option", { name: "See all results" }).click();
    await expect(page).toHaveURL(/\/search\?q=sa&city=lahore&genre=comedy%2Chorror$/);
    await expect(box(page)).toBeHidden();
    await expect(page.getByRole("button", { name: "Remove Comedy" })).toBeVisible();
    await page.screenshot({ path: `test-results/screenshots/search-page-${width}.png` });

    // On that page search opens with both; without the words, the filters lead to /movies.
    await page.getByRole("link", { name: "Search", exact: true }).click();
    await expect(box(page)).toHaveValue("sa");
    await expect(filters).toHaveAccessibleName("Filters, 2 active");
    await box(page).fill("");
    await panel.getByRole("option", { name: "Show 10 movies" }).click();
    await expect(page).toHaveURL(/\/movies\?city=lahore&genre=comedy%2Chorror$/);
    await expect(page.locator("[data-grid] > li")).toHaveCount(10);

    // On /movies the address changes in place, and the list with it.
    await page.waitForLoadState("networkidle");
    await page.getByRole("link", { name: "Search", exact: true }).click();
    await filters.click();
    await panel.getByText("Horror", { exact: true }).click();
    await panel.getByRole("option", { name: /^Show \d+ movies?$/ }).click();
    await expect(page).toHaveURL(/\/movies\?city=lahore&genre=horror$/);
    await expect(box(page)).toBeHidden();
    await expect(page.getByRole("button", { name: "Filters, 1 active" })).toBeVisible();
  });
}

test("phone: many active filters wrap beside Filters, which stays in view", async ({ page }) => {
  await page.setViewportSize({ width: 360, height: 800 });
  await page.goto("/movies?city=lahore&genre=comedy,horror,action&lang=ur&sort=az");
  // Lahore's list loads in the browser (the HTML is all cities): measure once it is in.
  await page.waitForLoadState("networkidle");
  const active = page.getByRole("group", { name: "Active filters" });
  await expect(active.getByRole("button")).toHaveCount(6); // five and Clear all
  const f = (await page.getByRole("button", { name: "Filters, 5 active" }).boundingBox())!;
  const a = (await active.boundingBox())!;
  expect(Math.abs(f.y - a.y)).toBeLessThanOrEqual(4); // level with the first line
  expect(a.x + a.width).toBeLessThanOrEqual(f.x);
  expect(f.x + f.width).toBeLessThanOrEqual(360);
  expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(360);
  await page.evaluate(() => window.scrollBy(0, 100)); // clear of the bar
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
  test(`${width}×${height}: a whole hero card under the bar, nothing cut off`, async ({ page }) => {
    await page.setViewportSize({ width, height });
    await page.goto("/lahore");
    await settled(page);
    const card = (await page.locator(".hero-card").boundingBox())!;
    const nav = (await page.locator(".site-bar").boundingBox())!;
    const gap = width >= 1024 ? 32 : width >= 640 ? 24 : 16;
    expect(card.y).toBe(nav.y + nav.height + gap); // clear of the bar, by the page's side gap
    expect(card.x).toBeGreaterThanOrEqual(gap);
    expect(card.y + card.height).toBeLessThanOrEqual(height); // whole on the first screen
    expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    for (const selector of [".hero-title", ".hero-meta", ".hero-progress", ".hero-next"]) {
      const b = (await page.locator(selector).boundingBox())!;
      expect(b.x, selector).toBeGreaterThanOrEqual(card.x);
      expect(b.x + b.width, selector).toBeLessThanOrEqual(card.x + card.width);
      expect(b.y, selector).toBeGreaterThanOrEqual(card.y);
      expect(b.y + b.height, selector).toBeLessThanOrEqual(card.y + card.height);
    }
    await page.screenshot({ path: `test-results/screenshots/first-screen-${width}x${height}.png` });
  });
}
