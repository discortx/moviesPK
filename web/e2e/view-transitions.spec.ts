import { expect, test, type Page } from "@playwright/test";

/**
 * The shared-element poster morph (globals.css; design.md Â§0.6 M18): opening a movie from
 * the grid runs a View Transition in which the card's poster and the movie page's poster
 * share one name, and Back runs one too (HistoryTransition.tsx), landing at the same scroll
 * position. Each name is on the page once. Reduced motion: no transitions run.
 */

/** React is running: HistoryHold (root layout) has taken over scroll restoration. */
const hydrated = (page: Page) =>
  expect.poll(() => page.evaluate(() => history.scrollRestoration)).toBe("manual");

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
  await hydrated(page); // a click is then a client-side move
  const card = page.locator("[data-grid] > li").nth(2);
  // Down the page, with the card wholly on screen (so the click does not scroll).
  await card.evaluate((el) =>
    window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 120, behavior: "instant" }),
  );
  await page.waitForTimeout(300); // the scroll position is noted on the next frame
  expect(await page.evaluate(() => scrollY)).toBeGreaterThan(0);
  const slug = await card.getAttribute("data-slug");
  const cardTop = () => card.evaluate((el) => Math.round(el.getBoundingClientRect().top));
  // Its entrance (a rise, still playing as it scrolled into view) ends first.
  await card.evaluate((el) =>
    Promise.all(
      el
        .getAnimations({ subtree: true })
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
        .map((a) => a.finished.catch(() => {})),
    ),
  );
  const seenAt = await cardTop();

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
  // The page is back where it was: that card is where the reader left it. (Not scrollY
  // itself: content above settling after the restore moves it, and the browser's scroll
  // anchoring keeps what is on screen in place.)
  await expect.poll(async () => Math.abs((await cardTop()) - seenAt)).toBeLessThanOrEqual(2);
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
  await hydrated(page); // a click is then a client-side move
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

test("opening a movie: the other cards on screen step away while its poster flies", async ({
  page,
}) => {
  // When each View Transition starts, note which cards carry a step-away name (cardMotion.ts
  // names them just before the browser takes its picture).
  await page.addInitScript(() => {
    const w = window as unknown as { __named: number[] };
    w.__named = [];
    const start = document.startViewTransition?.bind(document);
    if (start)
      document.startViewTransition = ((arg: never) => {
        w.__named.push(
          [...document.querySelectorAll<HTMLElement>("main li[data-slug]")].filter((li) =>
            /^card-away-\d+$/.test(li.style.getPropertyValue("view-transition-name")),
          ).length,
        );
        return start(arg);
      }) as typeof document.startViewTransition;
  });
  await page.goto("/lahore");
  await hydrated(page); // a click is then a client-side move
  const card = page.locator("[data-grid] > li").nth(2);
  await card.evaluate((el) =>
    window.scrollTo({ top: el.getBoundingClientRect().top + scrollY - 120, behavior: "instant" }),
  );
  const box = (await card.locator(".movie-card-poster").boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page).toHaveURL(/\/movies\//);
  await expect(page.locator("html:active-view-transition")).toHaveCount(0);
  const named = await page.evaluate(() => (window as unknown as { __named: number[] }).__named);
  expect(Math.max(0, ...named)).toBeGreaterThan(0);
  // The names come off once it ends.
  await page.goBack();
  await expect(page).toHaveURL(/\/lahore$/);
  await expect(page.locator("html:active-view-transition")).toHaveCount(0);
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          [...document.querySelectorAll<HTMLElement>("main li[data-slug]")].filter((li) =>
            li.style.getPropertyValue("view-transition-name"),
          ).length,
      ),
    )
    .toBe(0);
});

test("the movie page header: Back, title, pills, Showtimes and Share", async ({ page }) => {
  await page.goto("/lahore");
  await hydrated(page);
  const card = page.locator("[data-grid] > li").first();
  const title = (await card.locator(".movie-card-title").textContent())!.trim();
  await card.locator("a").click();
  await expect(page).toHaveURL(/\/movies\//);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(title);
  await expect(page.getByRole("list", { name: "Details" })).toBeVisible();
  await expect(page.getByRole("link", { name: "Showtimes" })).toHaveAttribute("href", "#showtimes");
  await expect(page.getByRole("button", { name: "Share" })).toBeVisible();
  // Back after a move inside the site goes back (and the poster flies home).
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page).toHaveURL(/\/lahore$/);
});

test("Back on a movie page opened directly goes to the home page", async ({ page }) => {
  await page.goto("/lahore");
  const href = await page.locator("[data-grid] > li a").first().getAttribute("href");
  await page.goto(href!);
  await hydrated(page);
  await page.getByRole("link", { name: "Back" }).click();
  await expect(page).toHaveURL(/\/$/);
});
