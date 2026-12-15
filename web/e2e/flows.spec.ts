import { readFileSync } from "node:fs";
import { join } from "node:path";
import { expect, test, type Page } from "@playwright/test";

/**
 * The three user flows of plan §13 (P3-12), against the mock API (e2e/mock-api.mjs):
 * 1. grant geolocation → nearest cinemas and their showtimes;
 * 2. deny → pick a city → open a movie → its showtimes;
 * 3. filters → URL and results (and a reload keeps them).
 * Throughout: no request URL contains the user's coordinates; a 15:30Z show reads 8:30 PM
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

test("flow 1: grant geolocation → nearest cinemas and showtimes", async ({ page, context }) => {
  await context.grantPermissions(["geolocation"]);
  await context.setGeolocation(USER);
  const traffic = await watch(page);

  await page.goto("/near-me");
  await page.getByRole("button", { name: "Use my location" }).click();

  const cinemas = page.getByRole("heading", { level: 2 });
  await expect(cinemas.first()).toHaveText("CineStar Township");
  await expect(cinemas).toHaveText([
    "CineStar Township",
    "Universal Cinemas Emporium Mall",
    "Cinepax Packages Mall",
    "Cinepax World Trade Center",
    "Cinepax Ocean Mall",
  ]);
  const township = page
    .getByRole("listitem")
    .filter({ has: page.getByRole("heading", { name: "CineStar Township" }) });
  // The distance carries its qualifier in the text (design.md §F.12).
  await expect(
    township.getByText(/^[\d.]+ (km|m) · approx\. straight-line distance$/),
  ).toBeVisible();
  await expect(township.getByRole("link", { name: "Directions" })).toBeVisible();
  // Showtimes load only when a cinema's "Today's showtimes" is opened (ui.md §4.5).
  const showtimeRequests = () => traffic.all.filter((u) => /\/cinemas\/[^/]+\/showtimes/.test(u));
  expect(showtimeRequests()).toEqual([]);
  await township.getByText("Today's showtimes").click();
  await expect(township.getByText("8:30 PM").first()).toBeVisible(); // 15:30Z in PKT
  // Seats are off for the site (SEATS_ENABLED): no seat line, though the mock has seat data.
  await expect(township.getByText(/seat/i)).toHaveCount(0);
  expect(showtimeRequests()).toHaveLength(1);

  await page.waitForTimeout(500);
  expect(traffic.posters).toEqual([]); // /near-me is text only
  expectNoCoordinates(traffic.all);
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
  await expect(page.getByText("8:30 PM").first()).toBeVisible();
  await expect(page.getByText(/seat/i)).toHaveCount(0); // seats are off for the site
  // The ↗ is always shown on a bookable chip, not only on hover (design.md Δ11).
  await expect(page.locator("a.time-chip .time-chip-arrow").first()).toHaveCSS("opacity", "1");

  await expect(page.getByText(/Confirm when you book/)).toBeVisible();
  const book = page
    .getByRole("link", { name: /^8:30 PM, .*book on Cinepax, opens in new tab$/ })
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
  await page.goto("/lahore");
  const cards = page.locator("[data-grid] > li");
  await expect(cards).toHaveCount(12); // 22 movies: the first 12, then "Show more"
  // The programme is in the server HTML, so its buttons show before they work: wait for
  // hydration before clicking.
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(500);
  expectPosterBudget(traffic.posters, 18);

  const genres = page.getByRole("group", { name: "Genre" });
  await genres.getByRole("button", { name: /^Comedy / }).click();
  await expect(page).toHaveURL(/\/lahore\?genre=comedy$/);
  await expect(page.getByText("5 of 22 movies match")).toBeVisible();
  await expect(cards).toHaveCount(5);

  await page.reload();
  await expect(genres.getByRole("button", { name: /^Comedy / })).toHaveAttribute(
    "aria-pressed",
    "true",
  );
  await expect(cards).toHaveCount(5);
  await page.waitForLoadState("networkidle");

  await page.getByRole("button", { name: "Clear all" }).click();
  await expect(page).toHaveURL(/\/lahore$/);
  await page.getByRole("button", { name: /Show more \(10 more\)/ }).click();
  await expect(cards).toHaveCount(22);

  // Movie page filters: the time window goes into the URL and filters the shows.
  await page.goto("/movies/hexed?city=lahore");
  await expect(page.getByText("10:15 PM").first()).toBeVisible();
  await page.getByLabel("Time", { exact: true }).selectOption("evening");
  await expect(page).toHaveURL(/[?&]time=evening/);
  await expect(page.getByText("10:15 PM")).toHaveCount(0); // 17:15Z = 22:15 PKT is night
  await expect(page.getByText("8:30 PM").first()).toBeVisible();
  await page.getByLabel("Format", { exact: true }).selectOption("3D");
  await expect(page).toHaveURL(/[?&]format=3D/);
});
