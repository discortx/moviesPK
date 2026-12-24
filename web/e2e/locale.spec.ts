import { expect, test } from "@playwright/test";

/**
 * The two languages' addresses (design.md §0.6, M26). Urdu is on in this build
 * (`MOVIESPK_E2E`); the public site has it only once `URDU_LIVE` is true (lib/locale.ts).
 */

const PAGES = [
  "/",
  "/lahore",
  "/movies",
  "/movies/sanjog",
  "/cinemas",
  "/search",
  "/about",
  "/privacy",
  "/terms",
  "/status",
];
const urdu = (path: string) => (path === "/" ? "/ur" : `/ur${path}`);

test("each page's language and direction are in its HTML, before any script", async ({
  request,
}) => {
  for (const path of PAGES) {
    const en = await request.get(path);
    expect(en.status(), path).toBe(200);
    expect(await en.text(), path).toContain('<html lang="en" dir="ltr"');
    const ur = await request.get(urdu(path));
    expect(ur.status(), urdu(path)).toBe(200);
    expect(await ur.text(), urdu(path)).toContain('<html lang="ur-PK" dir="rtl"');
  }
});

test("an unknown address is a whole 404 page in its language, scripts or not", async ({
  request,
}) => {
  for (const [path, html] of [
    ["/not-a-page", '<html lang="en" dir="ltr"'],
    ["/about/more", '<html lang="en" dir="ltr"'],
    ["/urban", '<html lang="en" dir="ltr"'],
    ["/ur/not-a-page", '<html lang="ur-PK" dir="rtl"'],
    ["/ur/a/b/c", '<html lang="ur-PK" dir="rtl"'],
  ] as const) {
    const res = await request.get(path);
    expect(res.status(), path).toBe(404);
    const body = await res.text();
    expect(body, path).toContain(html);
    expect(body, path).toContain("<h1");
    expect(body, path).toContain('content="noindex');
  }
  for (const path of ["/ur/movies/nope", "/ur/cinemas/nope"])
    expect((await request.get(path)).status(), path).toBe(404);
});

test("the internal /en address is never public", async ({ request }) => {
  for (const [from, to] of [
    ["/en", "/"],
    ["/en/movies", "/movies"],
  ] as const) {
    const res = await request.get(from, { maxRedirects: 0 });
    expect(res.status()).toBe(308);
    expect(new URL(res.headers()["location"]!, "http://x").pathname).toBe(to);
  }
});

for (const path of PAGES) {
  test(`every link on ${urdu(path)} stays in Urdu`, async ({ page }) => {
    const problems: string[] = [];
    page.on("pageerror", (e) => problems.push(e.message));
    await page.goto(urdu(path));
    // The scripts are running: the nav's city menu answers.
    await page.locator('[data-pop="city"] button').first().click();
    await expect(page.getByRole("option").first()).toBeVisible();
    expect(await page.locator('a[href^="/ur"]').count()).toBeGreaterThan(5);
    await expect(page.locator('a[href^="/"]:not([href^="/ur"])')).toHaveCount(0);
    expect(problems).toEqual([]);
  });
}

test("moving around in Urdu: city, search, a movie and Back", async ({ page }) => {
  await page.goto("/ur");
  await page.locator('[data-pop="city"] button').first().click();
  await page.getByRole("option", { name: "Lahore" }).click();
  await expect(page).toHaveURL(/\/ur\/lahore$/);
  const city = page.url();
  await page.locator('main a[href^="/ur/movies/"]').first().click();
  await expect(page).toHaveURL(/\/ur\/movies\/[a-z0-9-]+/);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.goBack();
  await expect(page).toHaveURL(city);
  await page.keyboard.press("/");
  await page.keyboard.type("sanjog");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/ur\/search\?q=sanjog/);
});
