import { expect, test } from "@playwright/test";

test.describe("Anonymous schedule reading", () => {
  test.use({ javaScriptEnabled: false });
  test("all sitemap films have a clean link in their localized directory", async ({ request }) => {
    test.skip(!!process.env.E2E_API_ORIGIN, "Requires the isolated programme fixture");
    const xml = await (await request.get("/sitemap.xml")).text();
    const locations = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]!).pathname);
    expect(new Set(locations).size).toBe(locations.length);
    for (const prefix of ["", "/ur"]) {
      const films = locations.filter((path) => path.startsWith(prefix + "/movies/"));
      expect(films.length).toBeGreaterThan(0);
      // Films with showtimes are listed on /movies, announced ones on /coming-soon.
      const pages = ["/movies", "/coming-soon"].map(async (path) =>
        (await request.get(prefix + path)).text(),
      );
      const directory = (await Promise.all(pages)).join("\n");
      for (const path of films) expect(directory.includes('href="' + path + '"'), path).toBe(true);
    }
  });
  test("every poster on /movies shows without JavaScript, and no dead button", async ({ page }) => {
    test.skip(!!process.env.E2E_API_ORIGIN, "Requires the isolated programme fixture");
    await page.goto("/movies");
    const cards = page.locator("#movies [data-grid] > li");
    expect(await cards.count()).toBeGreaterThan(12);
    await expect(cards.last()).toBeVisible();
    await expect(page.locator(".show-more")).toBeHidden();
  });
  for (const [path, day] of [
    ["/lahore", "Cinemas · "],
    ["/ur/lahore", "سنیما گھر · "],
  ] as const) {
    test(`a city page's cinemas and times without JavaScript at ${path}`, async ({ page }) => {
      test.skip(!!process.env.E2E_API_ORIGIN, "Requires the isolated programme fixture");
      await page.goto(path);
      await expect(page.getByRole("heading", { level: 2, name: day })).toBeVisible();
      const list = page.locator(".cinema-times");
      await expect(list.locator("> li")).toHaveCount(3);
      // The fixture's shows are at 10:10 and 10:15 PM: gone from the list late in the evening.
      if (new Date(Date.now() + 5 * 3600_000).getUTCHours() < 20)
        await expect(list.locator("time").first()).toBeVisible();
      // No control but the names, each easy to press.
      await expect(list.locator("button, a:not(h3 a)")).toHaveCount(0);
      const width = page.viewportSize()!.width;
      expect(await page.evaluate(() => document.documentElement.scrollWidth)).toBe(width);
    });
  }
  for (const locale of ["", "/ur"]) {
    test(`visible programme without hydration at ${locale}/cinemas`, async ({ page }) => {
      test.skip(!!process.env.E2E_API_ORIGIN, "Requires the isolated programme fixture");
      const path = locale + "/cinemas/cinestar-township-lahore";
      const response = await page.goto(path);
      expect(response?.status()).toBe(200);
      await expect(page.locator("h1")).toBeVisible();
      await expect(page.locator("#programme")).toBeVisible();
      await expect(page.locator("[data-showtime-id]").first()).toBeVisible();
      await expect(page.locator('link[rel="canonical"]')).toHaveAttribute("href", page.url());
      for (const lang of ["en-PK", "ur-PK"]) {
        await expect(page.locator(`link[hreflang="${lang}"]`)).toHaveCount(1);
      }
    });
  }
});
