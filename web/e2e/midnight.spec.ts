import { expect, test } from "@playwright/test";

/**
 * Midnight rollover (G3 finding 2). City pages are built for "today in PKT" and cached for
 * 5 minutes; just after 00:00 PKT a visitor can get the copy built for the previous day.
 * The browser notices the new PKT day and loads that day's list by its date. The mock API
 * returns 22 Lahore movies for today and 3 for any other day.
 */

const PKT_MS = 5 * 3600 * 1000;
const pktToday = () => new Date(Date.now() + PKT_MS).toISOString().slice(0, 10);
const nextDay = (d: string) =>
  new Date(Date.parse(`${d}T00:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

test("a page built today, opened at 00:05 PKT tomorrow, shows tomorrow's movies", async ({
  page,
}) => {
  const tomorrow = nextDay(pktToday());
  await page.clock.install({ time: new Date(`${tomorrow}T00:05:00+05:00`) });
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  await page.route("https://img.e2e.invalid/**", (route) => route.abort());

  await page.goto("/lahore"); // the server's copy is for today: 22 movies
  const grid = page.locator(".now-grid");
  await expect(grid.locator("> li")).toHaveCount(3);
  for (const title of ["Sanjog", "Hexed", "Fixture Film 03"])
    await expect(grid.getByText(title, { exact: true })).toBeVisible();
  await expect(page.getByText("Fixture Film 04", { exact: true })).toHaveCount(0);
  await expect(page.getByText(/so these are tomorrow's/)).toHaveCount(0); // today, not rolled
  expect(requests.filter((u) => u.includes("/api/v1/movies?"))).toEqual([
    expect.stringContaining(`/api/v1/movies?city=lahore&date=${tomorrow}`),
  ]);
});

test("the same day: the server's list, no browser request for it", async ({ page }) => {
  const requests: string[] = [];
  page.on("request", (r) => requests.push(r.url()));
  await page.route("https://img.e2e.invalid/**", (route) => route.abort());
  await page.goto("/lahore");
  await expect(page.locator(".now-grid > li")).toHaveCount(12); // Now showing's 12
  await page.waitForTimeout(500);
  expect(requests.filter((u) => u.includes("/api/v1/movies?"))).toEqual([]);
});
