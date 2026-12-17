import { expect, test, type Page } from "@playwright/test";

/**
 * The shared-element poster morph (globals.css; design.md Â§0.6 M18): opening a movie from
 * the grid runs a View Transition in which the card's poster and the movie page's poster
 * share one name, and Back runs one too (HistoryTransition.tsx), landing at the same scroll
 * position. Each name is on the page once. Reduced motion: no transitions run.
 */

/** Counts the View Transitions the page starts. */
async function countTransitions(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __vt: number };
    w.__vt = 0;
    const start = document.startViewTransition?.bind(document);
    if (start)
      document.startViewTransition = ((arg: never) => {
        w.__vt++;
        return start(arg);
      }) as typeof document.startViewTransition;
  });
}
const transitions = (page: Page) =>
  page.evaluate(() => (window as unknown as { __vt: number }).__vt);

/** Every view-transition-name on the page, as React gives them during a transition. */
const posterNames = (page: Page) =>
  page.evaluate(() =>
    [...document.querySelectorAll(".movie-card-poster, .detail-poster > *")].map(
      (el) => getComputedStyle(el).viewTransitionName,
    ),
  );

test("opening a movie and going Back both morph, and Back keeps the scroll", async ({ page }) => {
  await countTransitions(page);
  await page.goto("/lahore");
  await page.waitForLoadState("networkidle"); // hydrated: a click is a client-side move
  const card = page.locator("[data-grid] > li").nth(2);
  // Down the page, with the card wholly on screen (so the click does not scroll).
  await card.evaluate((el) =>
    window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 120, behavior: "instant" }),
  );
  await page.waitForTimeout(300); // the scroll position is noted on the next frame
  const y = await page.evaluate(() => scrollY);
  expect(y).toBeGreaterThan(0);
  const slug = await card.getAttribute("data-slug");

  // A real pointer click where the card is (Playwright's own click may scroll it first).
  const box = (await card.locator(".movie-card-poster").boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page).toHaveURL(new RegExp(`/movies/${slug}`));
  await expect(page.locator("h1")).toBeVisible();
  await expect.poll(() => transitions(page)).toBe(1);
  await expect(page.locator("html:active-view-transition")).toHaveCount(0);

  await page.goBack();
  await expect(page).toHaveURL(/\/lahore$/);
  await expect.poll(() => transitions(page)).toBe(2);
  await expect(page.locator("html:active-view-transition")).toHaveCount(0);
  await expect.poll(() => page.evaluate(() => scrollY)).toBe(y);
  // Its first card on the page (a movie can also be in a row below).
  await expect(page.locator(`[data-grid] > li[data-slug="${slug}"] a`).first()).toBeFocused();
});

test("no two posters share a transition name", async ({ page }) => {
  await page.goto("/lahore");
  await expect(page.locator("[data-grid] > li").first()).toBeVisible();
  // React sets the names only while a transition runs; outside one there are none at all.
  const names = (await posterNames(page)).filter((n) => n !== "none");
  expect(new Set(names).size).toBe(names.length);
});

test("reduced motion: Back is not held, and still lands on the page", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await countTransitions(page);
  await page.goto("/lahore");
  await page.waitForLoadState("networkidle"); // hydrated: a click is a client-side move
  const card = page.locator("[data-grid] > li").nth(2);
  await card.locator("a").click();
  await expect(page).toHaveURL(/\/movies\//);
  await expect(page.locator("h1")).toBeVisible();
  // A link click still goes through React's transition (the CSS gives it no animation).
  const before = await transitions(page);
  await page.goBack();
  await expect(page).toHaveURL(/\/lahore$/);
  await expect(card).toBeVisible();
  expect(await transitions(page)).toBe(before);
});
