import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";

/**
 * The three user flows of plan §13 (P3-12), against the mock API (e2e/mock-api.mjs):
 * 1. /near-me → /cinemas → grant geolocation → nearest cinemas → one cinema's showtimes;
 * 2. deny → pick a city → open a movie → its showtimes;
 * 3. filters → URL and results (and a reload keeps them).
 * Throughout: no request URL contains the user's coordinates; a 17:15Z show reads 10:15 PM
 * (PKT) although the browser runs in New York time; poster requests are intercepted and
 * answered with a local fixture image, and stay within the §11.3.4 budget.
 */

const IMAGE_BASE = "https://img.e2e.invalid/img";
const POSTER = readFileSync(join(__dirname, "fixtures", "poster.webp"));
const USER = { latitude: 31.4504, longitude: 74.3108 }; // next to CineStar Township

interface Traffic {
  all: string[];
  posters: string[];
}

async function watch(page: Page): Promise<Traffic> {
  const traffic: Traffic = { all: [], posters: [] };
  page.on("request", (r) => traffic.all.push(r.url()));
  await page.route(`${IMAGE_BASE}/**`, (route) => {
    traffic.posters.push(route.request().url());
    return route.fulfill({ status: 200, contentType: "image/webp", body: POSTER });
  });
  return traffic;
}

function expectNoCoordinates(urls: readonly string[]) {
  const leaks = urls.filter((u) =>
    /31\.450|74\.310|31\.45\b|74\.31\b|[?&](lat|lng|latitude|longitude)=/.test(u),
  );
  expect(leaks, "a request carried the user's coordinates").toEqual([]);
}

function expectPosterBudget(posters: readonly string[], max: number, hero = false) {
  expect(posters.length).toBeLessThanOrEqual(max);
  for (const url of posters) {
    expect(url.startsWith(`${IMAGE_BASE}/movies/`), url).toBe(true);
    // A w780 poster is only for the movie hero (the city hero's backdrops have their own w780).
    if (!hero && url.includes("/poster-"))
      expect(url, "w780 is only for the movie hero").not.toContain("-w780.webp");
  }
}

/** Counts the page's calls to `getCurrentPosition` (the browser's location prompt). */
async function countLocationRequests(page: Page) {
  await page.addInitScript(() => {
    const geo = navigator.geolocation;
    const ask = geo.getCurrentPosition.bind(geo);
    (window as unknown as { asked: number }).asked = 0;
    geo.getCurrentPosition = (...args: Parameters<Geolocation["getCurrentPosition"]>) => {
      (window as unknown as { asked: number }).asked += 1;
      ask(...args);
    };
  });
  return () => page.evaluate(() => (window as unknown as { asked: number }).asked);
}

test("flow 1: /near-me → grant geolocation → nearest cinemas → showtimes", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(USER);
  const traffic = await watch(page);
  const asked = await countLocationRequests(page);

  // /near-me is part of /cinemas now (design.md §0.6): the button takes focus, nothing asks.
  await page.goto("/near-me");
  await expect(page).toHaveURL(/\/cinemas\?near=1$/);
  const use = page.getByRole("button", { name: "Use my location" });
  await expect(use).toBeFocused();
  expect(await asked()).toBe(0);
  await use.click();
  expect(await asked()).toBe(1);

  // The nearest city becomes the scope, nearest first, one link row per cinema.
  const cinemas = page.getByRole("main").getByRole("heading", { level: 2 });
  await expect(cinemas).toHaveText([
    "CineStar Township",
    "Universal Cinemas Emporium Mall",
    "Cinepax Packages Mall",
  ]);
  await expect(page.getByText("Nearest first, from your location.")).toBeVisible();
  const township = page
    .getByRole("link")
    .filter({ has: page.getByRole("heading", { name: "CineStar Township" }) });
  // The distance carries its qualifier in the text (design.md §F.12).
  await expect(
    township.getByText(/^[\d.]+ (km|m) · approx\. straight-line distance$/),
  ).toBeVisible();
  await expect(township.getByText(/^\d+ movies? · today$/)).toBeVisible();
  // No buttons per cinema: Directions is on the cinema page.
  await expect(page.getByRole("link", { name: /Directions/ })).toHaveCount(0);
  await page.waitForTimeout(500);
  expect(traffic.posters).toEqual([]); // the cinema list is text only

  await township.click();
  await expect(page).toHaveURL(/\/cinemas\/cinestar-township-lahore$/);
  await expect(page.getByText("10:15 PM").first()).toBeVisible(); // 17:15Z in PKT
  // Seats are off for the site (SEATS_ENABLED): no seat line, though the mock has seat data.
  await expect(page.getByText(/seat/i)).toHaveCount(0);
  expectNoCoordinates(traffic.all);
});

test("cinemas: no focus move on a plain visit, a saved location is used, counts follow the day", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(USER);
  const asked = await countLocationRequests(page);

  await page.goto("/cinemas");
  await expect(page.getByRole("heading", { level: 2 }).first()).toHaveText("Lahore");
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("BODY");
  const packages = page
    .getByRole("link")
    .filter({ has: page.getByRole("heading", { name: "Cinepax Packages Mall" }) });
  const today = await packages.getByText(/ · today$/).textContent();
  // A later day: the strip shows only Today and Tomorrow; the rest are in the calendar.
  await page.getByRole("button", { name: "More dates" }).click();
  await page.getByRole("list", { name: "Every date" }).getByRole("button").nth(3).click();
  await expect(page).toHaveURL(/[?&]date=\d{4}-\d{2}-\d{2}/);
  await expect(packages.getByText(/ · today$/)).toHaveCount(0);
  await expect(packages).toHaveAttribute("href", /\?date=\d{4}-\d{2}-\d{2}$/);
  expect(today).toMatch(/^(\d+ movies?|No shows listed) · today$/);

  // Share a location once; a later /near-me uses it at once and moves no focus.
  await page.getByRole("button", { name: "Use my location" }).click();
  await expect(page.getByText("Nearest first, from your location.")).toBeVisible();
  await page.goto("/near-me");
  await expect(page.getByText("Nearest first, from your location.")).toBeVisible();
  await expect(page.getByRole("button", { name: "Use my location" })).toHaveCount(0);
  expect(await page.evaluate(() => document.activeElement?.tagName)).toBe("BODY");
  expect(await asked()).toBe(0); // this page load asked nothing: the saved location was used
});

test("flow 2: deny → pick a city → open a movie → its showtimes", async ({ page }) => {
  // No permission granted: the browser denies geolocation.
  const traffic = await watch(page);
  await page.goto("/");
  await page.getByRole("button", { name: /^City:/ }).click();
  const list = page.getByRole("listbox", { name: "Choose a city" });
  await list.getByRole("option", { name: "Use my location" }).click();
  await expect(
    list.getByText("Location permission was denied. Choose a city from the list."),
  ).toBeVisible();

  await list.getByRole("option", { name: "Karachi" }).click();
  await expect(page).toHaveURL(/\/karachi$/);
  await expect(
    page.getByRole("heading", { level: 1, name: "Now showing in Karachi" }),
  ).toBeVisible();

  await page
    .getByRole("link", { name: /Sanjog/ })
    .first()
    .click();
  // The card carries the city page's city to the movie page.
  await expect(page).toHaveURL(/\/movies\/sanjog\?city=karachi$/);
  await expect(page.getByRole("heading", { level: 1, name: "Sanjog" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 2, name: "Showtimes in Karachi" })).toBeVisible();
  await expect(page.getByRole("heading", { level: 3, name: "Cinepax Ocean Mall" })).toBeVisible();
  await expect(page.getByText("10:15 PM").first()).toBeVisible();
  await expect(page.getByText(/seat/i)).toHaveCount(0); // seats are off for the site
  // The ↗ is always shown on a bookable chip, not only on hover (design.md Δ11).
  await expect(page.locator("a.time-chip .time-chip-arrow").first()).toHaveCSS("opacity", "1");

  // One note line (design.md M11) instead of a booking note and a separate freshness line.
  await expect(
    page.getByText(/^Times from each cinema's website · .*confirm when you book$/),
  ).toBeVisible();
  const book = page
    .getByRole("link", {
      name: /^10:15 PM, Screen 1, 2D, .*Cinepax Ocean Mall, opens the cinema's site in a new tab$/,
    })
    .first();
  expect(await book.getAttribute("target")).toBe("_blank");
  expect(await book.getAttribute("rel")).toBe("noopener noreferrer");

  // The movie page's single hero may use w780 and high priority; nothing else does.
  expect(await page.locator('img[fetchpriority="high"]').count()).toBe(1);

  // The nav's city menu is the page's only city control, and changes it in place (design.md
  // §G.2): the URL's city follows, the page stays, focus goes to the showtimes heading.
  await expect(page.getByRole("button", { name: "City: Karachi" })).toBeVisible();
  await expect(page.getByRole("main").getByLabel("City")).toHaveCount(0);
  await page.getByRole("button", { name: "City: Karachi" }).click();
  await page
    .getByRole("listbox", { name: "Choose a city" })
    .getByRole("option", { name: "Lahore" })
    .click();
  await expect(page).toHaveURL(/\/movies\/sanjog\?city=lahore$/);
  const lahore = page.getByRole("heading", { level: 2, name: "Showtimes in Lahore" });
  await expect(lahore).toBeFocused();
  await expect(page.getByRole("button", { name: "City: Lahore" })).toBeVisible();
  expectNoCoordinates(traffic.all);
});

test("flow 3: filters update the URL and the results; reload keeps them", async ({ page }) => {
  const traffic = await watch(page);
  // The full list and its filters are on /movies (design.md M19).
  await page.goto("/movies?city=lahore");
  const cards = page.locator("[data-grid] > li");
  await expect(cards).toHaveCount(12); // 22 movies: the first 12, then "Show more"
  // The programme is in the server HTML, so its buttons show before they work: wait for
  // hydration before clicking.
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(500);
  expectPosterBudget(traffic.posters, 18);

  // The toolbar has one button; every choice is in its card, and several can be on at once.
  const toolbar = page.locator(".city-filters");
  await expect(toolbar.getByRole("button")).toHaveText(["Filters"]);
  const filtersButton = page.getByRole("button", { name: /^Filters/ });
  await filtersButton.click();
  const sheet = page.getByRole("dialog", { name: "Filters" });
  await expect(sheet).toBeVisible();
  const genre = sheet.getByRole("group", { name: "Genre" });
  // Where every pill is: a choice (its tick, a count with fewer digits) must not move any.
  const places = () =>
    sheet.locator(".pick").evaluateAll((pills) =>
      pills.map((p) => {
        const label = p.parentElement!;
        return [label.offsetLeft, label.offsetTop, label.offsetWidth].join();
      }),
    );
  const before = await places();
  await genre.getByText("Comedy", { exact: true }).click();
  await expect(page).toHaveURL(/\/movies\?city=lahore&genre=comedy$/);
  await expect(genre.getByRole("checkbox", { name: "Comedy, 5 movies" })).toBeChecked();
  expect(await places()).toEqual(before);
  await expect(sheet.getByRole("button", { name: "Show 5 movies" })).toBeVisible();
  await expect(cards).toHaveCount(5);
  await genre.getByText("Horror", { exact: true }).click();
  await expect(page).toHaveURL(/\/movies\?city=lahore&genre=comedy%2Chorror$/);
  await sheet.getByRole("button", { name: "Show 10 movies" }).click();
  await expect(sheet).toBeHidden();
  await expect(filtersButton).toBeFocused();
  await expect(page.getByText("10 of 22 movies match")).toBeAttached();
  await expect(cards).toHaveCount(10);

  await page.reload();
  await expect(page.getByRole("button", { name: "Filters, 2 active" })).toBeVisible();
  await expect(cards).toHaveCount(10);
  await page.waitForLoadState("networkidle");

  // Each choice is a removable chip.
  const active = page.getByRole("group", { name: "Active filters" });
  await active.getByRole("button", { name: "Remove Horror" }).click();
  await expect(page).toHaveURL(/\/movies\?city=lahore&genre=comedy$/);
  await filtersButton.click();
  await sheet.getByRole("group", { name: "Language" }).getByText("Urdu", { exact: true }).click();
  await expect(page).toHaveURL(/\/movies\?city=lahore&genre=comedy&lang=ur$/);
  await page.keyboard.press("Escape");
  await expect(sheet).toBeHidden();
  await expect(cards).toHaveCount(2);
  await active.getByRole("button", { name: "Clear all" }).click();
  await expect(page).toHaveURL(/\/movies\?city=lahore$/);
  await page.getByRole("button", { name: /Show more \(10 more\)/ }).click();
  await expect(cards).toHaveCount(22);

  // The movie page has no filters: each cinema's times are grouped by variant (design.md
  // M11). Hexed plays in 2D and 3D, so each cinema has two labelled lines.
  await page.goto("/movies/hexed?city=lahore");
  await expect(page.locator("#showtimes").getByRole("combobox")).toHaveCount(0);
  const firstCinema = page.locator("#showtimes .showtime-card").first();
  await expect(firstCinema.locator(".showtime-group-label > span")).toHaveText([
    "2D",
    "English",
    "3D",
    "English",
  ]);
  await expect(firstCinema.getByText("10:15 PM")).toBeVisible();
});

test("a chosen day follows the visitor: movies, a movie, its cinema, Back and Forward", async ({
  page,
}) => {
  await watch(page);
  await page.goto("/movies?city=lahore");
  await page.waitForLoadState("networkidle");
  await page.getByRole("button", { name: "Tomorrow" }).click();
  await expect(page).toHaveURL(/\/movies\?city=lahore&date=\d{4}-\d{2}-\d{2}$/);
  const date = new URL(page.url()).searchParams.get("date")!;
  const isTomorrow = () =>
    expect(page.getByRole("button", { name: "Tomorrow" })).toHaveAttribute("aria-pressed", "true");

  await page
    .locator("[data-grid]")
    .getByRole("link", { name: /Sanjog/ })
    .first()
    .click();
  await expect(page).toHaveURL(new RegExp(`/movies/sanjog\\?city=lahore&date=${date}$`));
  await isTomorrow();
  await page.locator('.showtime-card-name a[href^="/cinemas/"]').first().click();
  await expect(page).toHaveURL(new RegExp(`/cinemas/[a-z0-9-]+\\?date=${date}$`));
  await isTomorrow();
  await page.goBack();
  await expect(page).toHaveURL(new RegExp(`/movies/sanjog\\?city=lahore&date=${date}$`));
  // The address changes before the page does: wait for the page itself.
  await expect(page.getByRole("heading", { level: 1, name: "Sanjog" })).toBeVisible();
  await isTomorrow();
  await page.goForward();
  await expect(page).toHaveURL(new RegExp(`/cinemas/[a-z0-9-]+\\?date=${date}$`));
  await expect(page.locator(".cinema-hero")).toBeVisible();
  await isTomorrow();
  // A film opened from here stays in the cinema's city, on the same day.
  await expect(page.locator(".cine-card-title a").first()).toHaveAttribute(
    "href",
    new RegExp(`\\?city=lahore&date=${date}$`),
  );
});

test("quick filter choices on a slow connection are all kept", async ({ page }) => {
  await watch(page);
  await page.goto("/");
  await page.goto("/movies");
  await page.waitForLoadState("networkidle");
  // Each choice waits for the server; the next one is made before the answer.
  await page.route(/[?&]_rsc=/, async (route) => {
    await new Promise((r) => setTimeout(r, 500));
    await route.continue().catch(() => undefined); // replaced by the next choice
  });
  await page.getByRole("button", { name: "Filters" }).click();
  const sheet = page.getByRole("dialog", { name: "Filters" });
  const pick = (group: string, name: string) =>
    sheet.getByRole("group", { name: group }).getByText(name, { exact: true }).click();
  await pick("Genre", "Comedy");
  await pick("Genre", "Action");
  await pick("Language", "Urdu");
  await pick("Language", "Urdu");
  await pick("Format", "2D");
  await pick("Sort", "Newest");
  await expect(page).toHaveURL(/\/movies\?format=2D&genre=comedy%2Caction&sort=newest$/);

  // The arrow keys choose too: from Newest to the next order.
  await sheet.getByRole("radio", { name: "Newest" }).focus();
  await page.keyboard.press("ArrowDown");
  await expect(page).toHaveURL(/\/movies\?format=2D&genre=comedy%2Caction&sort=az$/);
  await sheet.getByRole("button", { name: /^Show/ }).click();

  await page.reload();
  await expect(page.getByRole("button", { name: "Filters, 4 active" })).toBeVisible();
  // Filters replace the address, so Back leaves /movies.
  await page.goBack();
  await expect(page).toHaveURL(/127\.0\.0\.1:\d+\/$/);
});
