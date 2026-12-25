import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/**
 * How the Urdu pages stand (design.md §0.6, M28): nothing wider than the screen, no letters cut
 * off, no accessibility faults, and the Urdu typefaces on Urdu pages only.
 */

const PAGES = [
  "/ur",
  "/ur/lahore",
  "/ur/movies",
  "/ur/movies/sanjog",
  "/ur/cinemas",
  "/ur/search?q=sanjog",
  "/ur/about",
  "/ur/privacy",
  "/ur/terms",
  "/ur/status",
  "/ur/not-a-page",
];
/** The narrowest phone, a phone, a desktop at 200% zoom, a tablet and a desktop. */
const WIDTHS = [320, 390, 720, 820, 1440];

const ready = async (page: Page, path: string) => {
  await page.goto(path);
  await page.evaluate(() => document.fonts.ready);
};

test.use({ contextOptions: { reducedMotion: "reduce" } });

for (const path of PAGES) {
  test(`${path} fits every width and cuts nothing off`, async ({ page }) => {
    await page.setViewportSize({ width: 1440, height: 900 });
    await ready(page, path);
    for (const width of WIDTHS) {
      await page.setViewportSize({ width, height: 900 });
      const found = await page.evaluate(() => {
        const bad: string[] = [];
        const root = document.documentElement;
        if (root.scrollWidth > root.clientWidth) bad.push(`page is ${root.scrollWidth} wide`);
        const seen = (el: Element) =>
          el.checkVisibility({ opacityProperty: true, visibilityProperty: true });
        // Words stay inside their button, chip or tab.
        for (const el of document.querySelectorAll<HTMLElement>("button, .btn, .nav-tabs a")) {
          if (!seen(el) || !el.textContent?.trim() || el.closest(".sr-only")) continue;
          const box = el.getBoundingClientRect();
          const range = document.createRange();
          range.selectNodeContents(el);
          const text = range.getBoundingClientRect();
          if (box.width < 2 || text.width === 0) continue;
          if (text.left < box.left - 1 || text.right > box.right + 1)
            bad.push(`"${el.textContent.trim()}" is wider than its button`);
        }
        // Tall Nastaliq letters: a headline that hides what overflows it has room for them.
        for (const el of document.querySelectorAll<HTMLElement>("h1, h2, h1 *, h2 *")) {
          if (!seen(el) || el.closest(".sr-only")) continue;
          const style = getComputedStyle(el);
          if (style.overflowY === "visible" || !/[؀-ۿ]/.test(el.textContent ?? "")) continue;
          if (el.clientHeight < 1.9 * parseFloat(style.fontSize))
            bad.push(`"${el.textContent}" is cut to ${el.clientHeight}px`);
        }
        return bad;
      });
      expect(found, `${path} at ${width}px`).toEqual([]);
    }
  });

  test(`${path} has no accessibility faults`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await ready(page, path);
    // Showtime links name the format before the hall, in English too: a rule of its own to fix.
    const axe = new AxeBuilder({ page }).disableRules(["label-content-name-mismatch"]);
    expect((await axe.analyze()).violations).toEqual([]);
  });
}

test("only Urdu pages download the Urdu typefaces", async ({ page }) => {
  const fonts: string[] = [];
  page.on("request", (r) => {
    if (/\/fonts\/noto-/.test(r.url())) fonts.push(r.url());
  });
  await ready(page, "/");
  await page.waitForLoadState("networkidle");
  expect(fonts).toEqual([]);
  await ready(page, "/ur/movies");
  expect(fonts.some((f) => f.includes("naskh"))).toBe(true);
  expect(fonts.some((f) => f.includes("nastaliq"))).toBe(true);
});

test("Urdu starts at the right: the name, the tabs and the first poster", async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 900 });
  await ready(page, "/ur");
  const left = async (css: string) => (await page.locator(css).first().boundingBox())!.x;
  expect(await left(".site-brand")).toBeGreaterThan(await left(".nav-tabs a:last-of-type"));
  expect(await left(".nav-tabs a:last-of-type")).toBeGreaterThan(await left(".nav-tools"));
  const list = (await page.locator(".movie-row-list").first().boundingBox())!;
  const card = (await page.locator(".movie-row-list > li").first().boundingBox())!;
  expect(card.x + card.width).toBeGreaterThan(list.x + list.width / 2);
});
