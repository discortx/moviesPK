import { expect, test, type APIRequestContext, type Locator, type Page } from "@playwright/test";

/**
 * P3-06 route checks against `next build` (plan §9.3 "Static routes vs /[city]"): each
 * reserved path renders its own page, `/lahore` renders the city page, and an unknown
 * single-segment path is the custom 404.
 */

const RESERVED = [
  ["/about", "About Cinema Ki Wadi"],
  ["/privacy", "Privacy"],
  ["/terms", "Terms of use"],
  ["/status", "Scraper status"],
  ["/search", "Search"],
  ["/cinemas", "Cinemas"],
] as const;

for (const [path, heading] of RESERVED) {
  test(`${path} renders its own page, not the city page`, async ({ page }) => {
    const res = await page.goto(path);
    expect(res?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: heading })).toBeVisible();
    await expect(page.getByText(/Now showing in/)).toHaveCount(0);
  });
}

test("/near-me is a permanent redirect to /cinemas?near=1 (design.md §0.6)", async ({
  request,
}) => {
  const res = await request.get("/near-me", { maxRedirects: 0 });
  expect(res.status()).toBe(308);
  expect(res.headers()["location"]).toBe("/cinemas?near=1");
});

test("movie and cinema pages ask for the times on every visit (QA-04)", async ({ request }) => {
  test.skip(!!process.env.E2E_API_ORIGIN, "the real API's edge keeps an answer for 5 minutes");
  for (const path of ["/movies/sanjog", "/cinemas/cinepax-ocean-mall"]) {
    await request.get(path); // a copy kept from this visit would answer the next one
    const before = Date.now();
    const html = await (await request.get(path)).text();
    // When the API made each schedule in the page (the mock API stamps every answer).
    const made = [...html.matchAll(/generatedAt\\*":\\*"(\d[^"\\]*)/g)].map((m) =>
      Date.parse(m[1]!),
    );
    expect(made.length, path).toBeGreaterThan(0);
    expect(Math.min(...made), path).toBeGreaterThanOrEqual(before);
  }
});

test("/lahore renders the city page", async ({ page }) => {
  const res = await page.goto("/lahore");
  expect(res?.status()).toBe(200);
  await expect(
    page.getByRole("heading", { level: 1, name: "Now showing in Lahore" }),
  ).toBeVisible();
  await expect(page.getByRole("button", { name: "City: Lahore" })).toBeVisible();
  // One place to choose the city: the nav. The location bar has no picker of its own.
  await expect(page.getByRole("button", { name: /Change city/ })).toHaveCount(0);
});

test("/movies lists every movie with the toolbar; ?city= narrows it and the nav follows", async ({
  page,
}) => {
  const res = await page.goto("/movies");
  expect(res?.status()).toBe(200);
  await expect(page.getByRole("heading", { level: 1, name: "Movies" })).toBeVisible();
  await expect(page.locator(".hero")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Filters" })).toBeVisible();
  await expect(page.locator("[data-grid] a").first()).toBeVisible();
  await page.goto("/movies?city=lahore");
  await expect(page.getByRole("heading", { level: 1, name: "Movies in Lahore" })).toBeVisible();
  await expect(page.getByRole("button", { name: "City: Lahore" })).toBeVisible();
  await expect(page.locator("[data-grid] a").first()).toBeVisible();
});

test("the city page's programme hydrates from the server HTML, not rebuilt in the browser", async ({
  request,
}) => {
  // A Suspense boundary that `useSearchParams` makes Next skip on the server is marked
  // `<!--$!-->`; the browser then builds its contents from scratch (useUrlQuery.tsx). Only
  // the empty URL reader may sit in one; the day tabs, grid and cinemas must not.
  for (const path of ["/", "/lahore", "/movies"]) {
    const html = await (await request.get(path)).text();
    expect(html, path).toMatch(/data-grid/);
    const skipped = html.match(/<!--\$!-->[\s\S]*?<!--\/\$-->/g) ?? [];
    for (const block of skipped) expect(block, path).not.toMatch(/data-grid|Today|Cinemas/);
  }
});

test("every bundled city has a page", async ({ page }) => {
  for (const slug of ["karachi", "islamabad", "sargodha"]) {
    const res = await page.goto(`/${slug}`);
    expect(res?.status(), slug).toBe(200);
  }
});

for (const path of ["/not-a-city", "/LAHORE", "/lahore-city"]) {
  test(`${path} is the custom 404`, async ({ page }) => {
    // Next reads built pages by file name, and Windows finds lahore.html for LAHORE.
    test.skip(path === "/LAHORE" && process.platform === "win32", "case-insensitive disk");
    const res = await page.goto(path);
    expect(res?.status()).toBe(404);
    await expect(page.getByRole("heading", { name: "This page isn't showing" })).toBeVisible();
  });
}

test("the nav's city list: choosing a city goes to its page", async ({ page }) => {
  await page.goto("/lahore");
  await page.getByRole("button", { name: "City: Lahore" }).click();
  const list = page.getByRole("listbox", { name: "Choose a city" });
  await expect(list.getByRole("option", { name: "Lahore" })).toBeFocused();
  await list.getByRole("option", { name: "Karachi" }).click();
  await expect(page).toHaveURL(/\/karachi$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Now showing in Karachi" }),
  ).toBeVisible();
});

// --- with real data (only when E2E_API_ORIGIN points at an API) ---------------------------------

test.describe("real data", () => {
  test.skip(!process.env.E2E_API_ORIGIN, "set E2E_API_ORIGIN to run against a real API");

  test("/lahore: Now showing, the rows and a few cinema cards from the real API", async ({
    page,
  }) => {
    await page.goto("/lahore");
    const now = page.locator(".now-grid > li");
    await expect(now.first()).toBeVisible();
    expect(await now.count()).toBeLessThanOrEqual(12);
    await expect(page.getByRole("link", { name: "See all movies" })).toHaveAttribute(
      "href",
      "/movies?city=lahore",
    );
    // Each themed row shown has movies (an empty one is left out).
    for (const list of await page.locator(".movie-row-list").all())
      expect(await list.locator("> li").count()).toBeGreaterThan(0);
    const cards = page.locator(".cinema-times h3 a");
    expect(await cards.count()).toBeGreaterThan(0);
    expect(await cards.count()).toBeLessThanOrEqual(6);
    await expect(cards.first()).toHaveAttribute("href", /^\/cinemas\/[a-z0-9-]+$/);
  });

  test("/movies?city=lahore lists movies; a filter updates the URL and the results; reload keeps it", async ({
    page,
  }) => {
    await page.goto("/movies?city=lahore");
    const cards = page.locator("[data-grid] > li"); // the poster grid, not every list
    await expect(cards.first()).toBeVisible();
    const total = await cards.count();
    expect(total).toBeGreaterThan(0);
    expect(total).toBeLessThanOrEqual(18);
    // Bring the grid in so its lazy posters are requested.
    await cards.first().scrollIntoViewIfNeeded();

    // Every poster ends as a loaded image or the placeholder, never a broken image: the test
    // image host does not exist, so every poster fails, some before React hydrates.
    await expect
      .poll(() =>
        page.locator("main img").evaluateAll((imgs) =>
          imgs
            .map((i) => i as HTMLImageElement)
            // Decorative images (alt="", aria-hidden) draw nothing when they fail; the
            // featured movie removes a failed backdrop or poster.
            .filter((i) => i.getAttribute("aria-hidden") !== "true")
            .filter((i) => i.complete && i.naturalWidth === 0)
            .map((i) => i.alt),
        ),
      )
      .toEqual([]);
    expect(await page.locator("main [data-placeholder]").count()).toBeGreaterThan(0);

    // The language filter is in the sheet (design.md M6).
    await page.waitForLoadState("networkidle");
    await page.getByRole("button", { name: /^Filters/ }).click();
    const sheet = page.getByRole("dialog", { name: "Filters" });
    await expect(sheet).toBeVisible();
    const lang = sheet.getByRole("group", { name: "Language" });
    test.skip((await lang.count()) === 0, "only one language today");
    const choice = await lang
      .getByRole("radio")
      .evaluateAll((rs) => rs.map((r) => (r as HTMLInputElement).value).find(Boolean) ?? "");
    await lang.locator(`label:has(input[value="${choice}"])`).click();
    await expect(page).toHaveURL(new RegExp(`[?&]lang=${choice}`));
    await sheet.getByRole("button", { name: "Done" }).click();
    const filtered = await cards.count();
    expect(filtered).toBeLessThanOrEqual(total);

    await page.reload();
    await expect(page.getByRole("button", { name: "Filters, 1 active" })).toBeVisible();
    await expect(cards).toHaveCount(filtered);
  });
});

test.describe("real data: movie page", () => {
  test.skip(!process.env.E2E_API_ORIGIN, "set E2E_API_ORIGIN to run against a real API");

  test("a movie from /lahore shows its details and Lahore showtimes", async ({ page }) => {
    await page.goto("/lahore");
    const first = page.locator("[data-grid] > li a").first();
    const title = (await first.textContent())?.trim() ?? "";
    await first.click();
    await expect(page).toHaveURL(/\/movies\/[a-z0-9-]+\?city=lahore$/); // the card keeps the city
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expect(
      page.getByRole("heading", { level: 2, name: "Showtimes in Lahore" }),
    ).toBeVisible();
    // Showtimes or the "no showtimes" message, never stuck loading.
    await expect(
      page
        .getByRole("heading", { level: 3 })
        .first()
        .or(page.getByText(/has no showtimes/)),
    ).toBeVisible();
    expect(await page.locator('img[fetchpriority="high"]').count()).toBeLessThanOrEqual(1);
    expect(title.length).toBeGreaterThan(0);
    await page.screenshot({
      path: "test-results/screenshots/movie-light-1280.png",
      fullPage: true,
    });
  });
});

test.describe("real data: cinema page and the cinema list", () => {
  test.skip(!process.env.E2E_API_ORIGIN, "set E2E_API_ORIGIN to run against a real API");

  test("the cinema page shows info, a directions link at the cinema, and showtimes", async ({
    page,
  }) => {
    const res = await page.goto("/cinemas/cinestar-township-lahore");
    expect(res?.status()).toBe(200);
    await expect(page.getByRole("heading", { level: 1, name: "CineStar Township" })).toBeVisible();
    const href = await page
      .getByRole("link", { name: "Directions", exact: true })
      .getAttribute("href");
    expect(href).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=CineStar+Township%2C+Township%2C+Lahore",
    );
    // The header keeps no "Showtimes as of" line (owner, 2026-12-16).
    await expect(page.getByText(/Showtimes as of|Showtimes not refreshed yet/)).toHaveCount(0);
    await expect(page.getByRole("button", { name: "Tomorrow" })).toBeVisible();
    await page.screenshot({
      path: "test-results/screenshots/cinema-light-1280.png",
      fullPage: true,
    });
  });

  test("/cinemas with a location near Township lists it first", async ({ page, context }) => {
    await context.grantPermissions(["geolocation"]);
    await context.setGeolocation({ latitude: 31.4504, longitude: 74.3108 });
    await page.goto("/near-me");
    await expect(page).toHaveURL(/\/cinemas\?near=1$/);
    await page.getByRole("button", { name: "Use my location" }).click();
    const first = page.getByRole("heading", { level: 2 }).first();
    await expect(first).toHaveText("CineStar Township");
    await expect(
      page.getByText(/^\d+(\.\d+)? (m|km) · approx\. straight-line distance$/).first(),
    ).toBeVisible();
    await page.screenshot({ path: "test-results/screenshots/cinemas-near-dark-390.png" });
  });
});

test.describe("real data: search", () => {
  test.skip(!process.env.E2E_API_ORIGIN, "set E2E_API_ORIGIN to run against a real API");

  test("the nav's search: typing shows a few matches, Enter opens every match", async ({
    page,
  }) => {
    const searches: string[] = [];
    page.on("request", (r) => {
      if (r.url().includes("/api/v1/search")) searches.push(r.url());
    });
    await page.goto("/lahore");
    await page.waitForLoadState("networkidle");
    await page.locator("body").press("/");
    const box = page.getByRole("combobox", { name: "Search movies or cinemas" });
    await box.fill("cinest");
    await expect(page.getByRole("option", { name: /CineStar Township/ })).toBeVisible();
    await box.press("Enter");
    await expect(page).toHaveURL(/\/search\?q=cinest&city=lahore$/);
    await expect(
      page.getByRole("heading", { level: 1, name: "Results for “cinest” in Lahore" }),
    ).toBeVisible();
    await expect(
      page.getByRole("main").getByRole("link", { name: "CineStar Township" }),
    ).toBeVisible();
    await expect(page.getByRole("main").getByRole("searchbox")).toHaveCount(0); // one box: the nav's
    expect(searches.length).toBeGreaterThanOrEqual(1);
    // On the results page, Search opens the nav's box with the query in it.
    await page.locator("body").press("/");
    await expect(box).toHaveValue("cinest");
  });
});

// --- the booking path (design.md §0.6, acceptance): two taps, ending at the cinema's page -------

const PKT_MS = 5 * 3600 * 1000;
const pktDay = (offset: number) =>
  new Date(Date.now() + PKT_MS + offset * 86_400_000).toISOString().slice(0, 10);

interface ApiShow {
  id: string;
  bookingUrl?: string;
}

/** The API's showtimes for today and tomorrow (a page rolls to tomorrow late in the evening). */
async function apiShows(
  request: APIRequestContext,
  path: (date: string) => string,
  pick: (data: unknown) => ApiShow[],
): Promise<Map<string, ApiShow>> {
  const byId = new Map<string, ApiShow>();
  for (const date of [pktDay(0), pktDay(1)]) {
    const res = await request.get(path(date));
    expect(res.status()).toBe(200);
    for (const s of pick(((await res.json()) as { data: unknown }).data)) byId.set(s.id, s);
  }
  return byId;
}

/**
 * Every chip on the page against its showtime in the API: a booking URL makes the chip a link
 * to exactly that URL, in a new tab with `noopener noreferrer`; no URL makes it plain text with
 * no link and no ↗. Returns how many of each it saw.
 */
async function checkChips(chips: Locator, byId: Map<string, ApiShow>) {
  let bookable = 0;
  let plain = 0;
  for (const chip of await chips.all()) {
    const id = (await chip.getAttribute("data-showtime-id")) ?? "";
    const show = byId.get(id);
    expect(show, `showtime ${id} is in the API's answer`).toBeDefined();
    const link = chip.locator("a");
    if (show?.bookingUrl) {
      bookable += 1;
      await expect(link).toHaveAttribute("href", show.bookingUrl);
      await expect(link).toHaveAttribute("target", "_blank");
      await expect(link).toHaveAttribute("rel", "noopener noreferrer");
    } else {
      plain += 1;
      await expect(link).toHaveCount(0);
      await expect(chip).not.toContainText("↗");
    }
  }
  return { bookable, plain };
}

/** Opens the first bookable chip (tap 2) without loading the outside site. */
async function openFirstBooking(page: Page, chips: Locator) {
  const link = chips.locator("a").first();
  const href = (await link.getAttribute("href")) ?? "";
  await page.context().route(
    (url) => url.origin === new URL(href).origin,
    (route) => route.fulfill({ status: 200, contentType: "text/html", body: "booking" }),
  );
  const [popup] = await Promise.all([page.waitForEvent("popup"), link.click()]);
  expect(popup.url()).toBe(href);
  await popup.close();
}

test("two taps from a city page to a cinema's booking page: a movie card, then a time", async ({
  page,
  request,
}) => {
  await page.goto("/lahore");
  const card = page.locator("[data-grid] > li a").first();
  const title = ((await card.locator("> span").nth(1).textContent()) ?? "").trim();
  await card.click(); // tap 1
  await expect(page).toHaveURL(/\/movies\/[a-z0-9-]+\?city=lahore$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  const slug = new URL(page.url()).pathname.split("/")[2] ?? "";

  const chips = page.locator("#showtimes [data-showtime-id]");
  await expect(chips.first().or(page.getByText(/has no showtimes/))).toBeVisible();
  test.skip((await chips.count()) === 0, "no showtimes for this movie in Lahore today");
  const byId = await apiShows(
    request,
    (date) => `/api/v1/movies/${slug}/showtimes?city=lahore&date=${date}`,
    (data) => (data as { cinemas: { showtimes: ApiShow[] }[] }).cinemas.flatMap((c) => c.showtimes),
  );
  const seen = await checkChips(chips, byId);
  expect(seen.bookable).toBeGreaterThan(0);
  // The mock has a cinema without booking links (Universal), so both kinds are checked there.
  if (!process.env.E2E_API_ORIGIN) expect(seen.plain).toBeGreaterThan(0);
  await openFirstBooking(page, chips); // tap 2
});

test("a cinema page's chips: each is its showtime's booking link, or plain text", async ({
  page,
  request,
}) => {
  const ids = process.env.E2E_API_ORIGIN
    ? ["cinestar-township-lahore"]
    : ["cinepax-packages-mall", "universal-emporium-mall-lahore"];
  const totals = { bookable: 0, plain: 0 };
  for (const id of ids) {
    await page.goto(`/cinemas/${id}`);
    const chips = page.locator("main [data-showtime-id]");
    await expect(
      chips.first().or(page.getByText(/no showtimes|No showtimes/i).first()),
    ).toBeVisible();
    if ((await chips.count()) === 0) continue;
    const byId = await apiShows(
      request,
      (date) => `/api/v1/cinemas/${id}/showtimes?date=${date}`,
      (data) => (data as { movies: { showtimes: ApiShow[] }[] }).movies.flatMap((m) => m.showtimes),
    );
    const seen = await checkChips(chips, byId);
    totals.bookable += seen.bookable;
    totals.plain += seen.plain;
  }
  if (!process.env.E2E_API_ORIGIN) {
    expect(totals.bookable).toBeGreaterThan(0);
    expect(totals.plain).toBeGreaterThan(0);
  }
});

// SEO-05 (plan_seo.md): crawlers cannot load showtimes from /api/ (robots.txt disallows it),
// so a movie page's HTML itself must carry them. With JavaScript off, only the HTML is seen.
test("a movie page without JavaScript: today's showtimes, cinema links and booking links", async ({
  browser,
}) => {
  test.skip(!!process.env.E2E_API_ORIGIN, "mock data: Hexed is always showing there");
  const context = await browser.newContext({ javaScriptEnabled: false });
  const page = await context.newPage();
  await page.goto("/movies/hexed");
  await expect(
    page.getByRole("heading", { level: 2, name: "Showtimes in all cities" }),
  ).toBeVisible();
  const showtimes = page.locator("#showtimes");
  expect(await showtimes.locator('a[href^="/cinemas/"]').count()).toBeGreaterThan(0);
  await expect(showtimes.getByRole("heading", { level: 3, name: "Lahore" })).toBeVisible();
  // The times, grouped by variant, and the booking links are in the HTML too.
  await expect(showtimes.locator(".showtime-group-label > span").first()).toHaveText("2D");
  expect(await showtimes.locator("a.time-chip[target=_blank]").count()).toBeGreaterThan(0);
  await context.close();
});

test("robots.txt and sitemap.xml are served", async ({ request }) => {
  const robots = await request.get("/robots.txt");
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toMatch(/Disallow: \/api\/[\s\S]*Sitemap: .*\/sitemap\.xml/);
  const sitemap = await request.get("/sitemap.xml");
  expect(sitemap.status()).toBe(200);
  const xml = await sitemap.text();
  expect(xml).toContain("/lahore</loc>");
  expect(xml).toContain("/sargodha</loc>");
  if (process.env.E2E_API_ORIGIN) {
    expect(xml).toMatch(/\/movies\/[a-z0-9-]+<\/loc>/);
    expect(xml).toContain("/cinemas/cinestar-township-lahore</loc>");
  }
});

test("about, privacy, terms and status: AA contrast in both schemes, linked from the footer", async ({
  page,
}) => {
  const { default: AxeBuilder } = await import("@axe-core/playwright");
  for (const scheme of ["light", "dark"] as const) {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" }); // no words mid-fade
    for (const path of ["/about", "/privacy", "/terms", "/status"]) {
      await page.goto(path);
      const r = await new AxeBuilder({ page }).withRules(["color-contrast"]).analyze();
      expect(r.violations, `${path} ${scheme}`).toEqual([]);
    }
  }
  await page.goto("/");
  for (const [name, path] of [
    ["About", "/about"],
    ["Privacy", "/privacy"],
    ["Terms", "/terms"],
    ["Status", "/status"],
  ]) {
    await page.getByRole("contentinfo").getByRole("link", { name, exact: true }).click();
    await expect(page).toHaveURL(new RegExp(`${path}$`));
    await page.goBack();
  }
});

test("about: the cinema links are tall enough to tap (QA-06, WCAG 2.5.8)", async ({ page }) => {
  const { default: AxeBuilder } = await import("@axe-core/playwright");
  for (const path of ["/about", "/ur/about"])
    for (const width of [390, 1366]) {
      await page.setViewportSize({ width, height: 844 });
      await page.goto(path);
      const links = page.locator("[aria-labelledby=covered] ul ul a");
      await expect(links.first()).toBeVisible();
      const heights = await links.evaluateAll((all) =>
        all.map((a) => a.getBoundingClientRect().height),
      );
      expect(Math.min(...heights), `${path} at ${width}px`).toBeGreaterThanOrEqual(24);
      // This rule is off unless asked for.
      const r = await new AxeBuilder({ page }).include("main").withRules(["target-size"]).analyze();
      expect(r.violations, `${path} at ${width}px`).toEqual([]);
    }
});

test("a time's spoken name holds the words on it, in order (QA-07, WCAG 2.5.3)", async ({
  page,
}) => {
  const { default: AxeBuilder } = await import("@axe-core/playwright");
  for (const path of ["/movies/sanjog", "/cinemas/cinepax-ocean-mall"]) {
    await page.goto(path);
    await expect(page.locator("a.time-chip", { hasText: "Screen 1" }).first()).toBeVisible();
    const r = await new AxeBuilder({ page }).withRules(["label-content-name-mismatch"]).analyze();
    expect(r.violations, path).toEqual([]);
  }
});

for (const [width, height] of [
  [390, 844],
  [1366, 768],
] as const)
  test(`${width}px: the footer does not jump in view while /search loads (QA-05)`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height });
    // The API takes its time, so the page is seen before the results are in.
    await page.route("**/api/v1/**", async (route) => {
      await new Promise((r) => setTimeout(r, 600));
      await route.continue();
    });
    await page.addInitScript(() => {
      const w = window as unknown as { shifted: number };
      w.shifted = 0;
      new PerformanceObserver((list) => {
        for (const e of list.getEntries()) w.shifted += (e as unknown as { value: number }).value;
      }).observe({ type: "layout-shift", buffered: true });
    });
    const footerTop = () => page.locator("footer").evaluate((el) => el.getBoundingClientRect().top);
    for (const [q, found] of [
      [
        "sanjog",
        page
          .locator("main")
          .getByRole("link", { name: /Sanjog/ })
          .first(),
      ],
      ["zzzz", page.locator("main").getByText(/No movies or cinemas match/)],
    ] as const) {
      const answered = page.waitForResponse((r) => r.url().includes("/api/v1/search"));
      await page.goto(`/search?q=${q}`);
      expect(await footerTop(), `${q}, before the results`).toBeGreaterThanOrEqual(height);
      await answered;
      await expect(found).toBeVisible();
      expect(await footerTop(), `${q}, with the results`).toBeGreaterThanOrEqual(height);
      const shifted = await page.evaluate(() => (window as unknown as { shifted: number }).shifted);
      expect(shifted, q).toBeLessThan(0.02);
    }
  });

test.describe("real data: status", () => {
  test.skip(!process.env.E2E_API_ORIGIN, "set E2E_API_ORIGIN to run against a real API");
  test("every enabled cinema is listed with a status", async ({ page }) => {
    await page.goto("/status");
    // One table row per enabled cinema; the count grows as cinemas are added.
    await expect.poll(() => page.locator("tbody tr").count()).toBeGreaterThanOrEqual(5);
    await expect(
      page
        .getByRole("cell", {
          name: /Check succeeded|Schedule may be outdated|No shows listed|Source needs review|Partly updated|failed|Blocked|Site changed|Not checked/,
        })
        .first(),
    ).toBeVisible();
    await page.screenshot({
      path: "test-results/screenshots/status-light-1280.png",
      fullPage: true,
    });
  });
});
