import { expect, test } from "@playwright/test";
import en from "../src/messages/en";
import enPages from "../src/messages/pages.en";
import urPages from "../src/messages/pages.ur";
import ur from "../src/messages/ur";

/**
 * The two languages' addresses (design.md §0.6, M26). Urdu is always on in this
 * build (`MOVIESPK_E2E`); on the public site `URDU_LIVE` decides (lib/locale.ts).
 */

const PAGES = [
  "/",
  "/lahore",
  "/movies",
  "/movies/sanjog",
  "/cinemas",
  "/coming-soon",
  "/search",
  "/about",
  "/privacy",
  "/terms",
  "/status",
];

/** Every line's fixed text: the parts between its slots. */
function parts(value: unknown): string[] {
  if (typeof value === "string")
    return value
      .split(/\{\w+\}/)
      .map((p) => p.trim())
      .filter((p) => /[a-z]{2}/i.test(p));
  return value && typeof value === "object" ? Object.values(value).flatMap(parts) : [];
}
const SHARED = new Set([...parts(ur), ...parts(urPages)]);
const ENGLISH = [...parts(en), ...parts(enPages)].filter((p) => !SHARED.has(p));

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
  test(`${urdu(path)} is in Urdu and so is every link on it`, async ({ page }) => {
    const problems: string[] = [];
    page.on("pageerror", (e) => problems.push(e.message));
    await page.goto(urdu(path));
    // The scripts are running: the nav's city menu answers.
    await page.locator('[data-pop="city"] button').first().click();
    await expect(page.getByRole("option").first()).toBeVisible();
    expect(await page.locator('a[href^="/ur"]').count()).toBeGreaterThan(5);
    await expect(page.locator('a[href^="/"]:not([href^="/ur"], [data-language])')).toHaveCount(0);
    // None of the site's own English lines is left, in the text or in a label.
    const left = await page.evaluate((lines) => {
      const texts: string[] = [document.title];
      const walk = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
      while (walk.nextNode())
        if (!walk.currentNode.parentElement?.closest("script, style, bdi, [lang=en]"))
          texts.push(walk.currentNode.textContent ?? "");
      for (const attr of ["aria-label", "title", "placeholder", "alt"])
        for (const el of document.querySelectorAll(`[${attr}]`))
          texts.push(el.getAttribute(attr) ?? "");
      return texts
        .map((t) => t.trim())
        .filter((t) => lines.some((l) => t === l || (l.length > 12 && t.includes(l))));
    }, ENGLISH);
    expect(left).toEqual([]);
    expect(problems).toEqual([]);
  });
}

test("moving around in Urdu: city, search, a movie and Back", async ({ page }) => {
  await page.goto("/ur");
  await page.locator('[data-pop="city"] button').first().click();
  await page.getByRole("option", { name: ur.cities.lahore }).click();
  await expect(page).toHaveURL(/\/ur\/lahore$/);
  const city = page.url();
  await page.locator('main a[href^="/ur/movies/"]').first().click();
  await expect(page).toHaveURL(/\/ur\/movies\/[a-z0-9-]+/);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.goBack();
  await expect(page).toHaveURL(city);
  await expect(page.locator(".hero")).toBeVisible(); // the city page is back, not only its address
  await page.keyboard.press("/");
  await page.keyboard.type("sanjog");
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/\/ur\/search\?q=sanjog/);
});

test("Home opens without a full page load, in both languages", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  for (const [from, home] of [
    ["/about", "/"],
    ["/ur/about", "/ur"],
  ] as const) {
    await page.goto(from, { waitUntil: "networkidle" });
    let loads = 0;
    const count = (r: { isNavigationRequest(): boolean }) => {
      if (r.isNavigationRequest()) loads++;
    };
    page.on("request", count);
    await page.locator(".nav-tabs a").first().click();
    await expect(page.locator(".hero")).toBeVisible();
    await expect(page).toHaveURL(home);
    page.off("request", count);
    expect(loads, from).toBe(0);
  }
});

test("each page names itself and its pair in the other language for search engines", async ({
  request,
}) => {
  for (const path of ["/", "/lahore", "/movies", "/movies/sanjog", "/about"]) {
    const urdu = path === "/" ? "/ur" : `/ur${path}`;
    for (const at of [path, urdu]) {
      const html = await (await request.get(at)).text();
      const link = (rel: string) => {
        const tag = (html.match(/<link [^>]*>/g) ?? []).find((t) => t.includes(rel));
        return tag ? new URL(/href="([^"]*)"/.exec(tag)![1]!).pathname : null;
      };
      expect(link('rel="canonical"'), at).toBe(at);
      expect(link('hrefLang="en-PK"'), at).toBe(path);
      expect(link('hrefLang="ur-PK"'), at).toBe(urdu);
      expect(link('hrefLang="x-default"'), at).toBe(path);
    }
  }
});
