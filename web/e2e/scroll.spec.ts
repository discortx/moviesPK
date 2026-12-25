import { expect, test, type Page } from "@playwright/test";

/**
 * A page opened by a link starts at its top (HistoryTransition.tsx, `holdTop`).
 *
 * The cinema page is rendered on demand, so for a moment after the click the old page is still
 * on screen. A wheel or touchpad gesture still running when the new page commits used to carry
 * on into it and, the page being short, leave it at its very bottom. The cinema page is slowed
 * here so the gesture runs across the commit.
 */

test.use({ viewport: { width: 1280, height: 400 } });

const slowCinemaPage = (page: Page, ms: number) =>
  page.route(
    (u) => /^\/cinemas\/[^/]+$/.test(u.pathname),
    async (route) => {
      await new Promise((r) => setTimeout(r, ms));
      await route.continue();
    },
  );

const scrollY = (page: Page) => page.evaluate(() => Math.round(window.scrollY));

/** `notches` wheel ticks, one every `every` ms, over the page. */
async function wheel(page: Page, notches: number, every = 40) {
  await page.mouse.move(600, 200);
  for (let i = 0; i < notches; i++) {
    await page.mouse.wheel(0, 150);
    await page.waitForTimeout(every);
  }
}

/**
 * Keeps a wheel turning at a mouse's steady rate until `stop` is called. `page.mouse.wheel` waits
 * for the page to handle each tick, so a page busy opening would put a pause in the gesture that
 * no hand made; these ticks are sent without waiting, as a real mouse's are. Each carries the
 * time it was due, and late ones are caught up, so a busy test machine makes no pause either.
 */
async function turnWheel(page: Page) {
  const cdp = await page.context().newCDPSession(page);
  await page.mouse.move(600, 200);
  const sent: Promise<unknown>[] = [];
  let due = Date.now();
  const timer = setInterval(() => {
    for (; due <= Date.now(); due += 20)
      sent.push(
        cdp.send("Input.dispatchMouseEvent", {
          type: "mouseWheel",
          x: 600,
          y: 200,
          deltaX: 0,
          deltaY: 150,
          timestamp: due / 1000,
        }),
      );
  }, 20);
  return async () => {
    clearInterval(timer);
    await Promise.all(sent);
  };
}

/** Opens the second cinema with the wheel turning across the commit, and 300 ms beyond. */
async function openWhileScrolling(page: Page) {
  await slowCinemaPage(page, 900);
  await page.locator("a.ticket").nth(1).click();
  const stop = await turnWheel(page);
  // Not `toHaveURL`: it checks every second or so, and the wheel would turn on past the time a
  // page is held at its top (HOLD_TOP_MS).
  await page.waitForURL(/\/cinemas\/[^/]+$/, { timeout: 8_000, waitUntil: "commit" });
  await page.waitForTimeout(300);
  await stop();
  await page.waitForTimeout(700);
}

async function openList(page: Page) {
  await page.goto("/cinemas");
  await expect(page.locator("a.ticket").first()).toBeVisible();
  await page.waitForTimeout(1500); // the entrances
  await page.evaluate(() => window.scrollTo({ top: 300, behavior: "instant" }));
}

test("a cinema opens at its top although the wheel is still turning when it commits", async ({
  page,
}) => {
  await openList(page);
  await openWhileScrolling(page);
  expect(await scrollY(page)).toBe(0);

  // The reader's next gesture, after a pause, is theirs: it scrolls the new page.
  await wheel(page, 4);
  await page.waitForTimeout(500);
  expect(await scrollY(page)).toBeGreaterThan(0);
});

test("a cinema opens at its top although the page froze as it committed (a slow phone or laptop)", async ({
  page,
}) => {
  // Next writes the new URL during the commit: a second of work there leaves the wheel's ticks
  // queued, so the page has not heard from the wheel for a second when it opens.
  await page.addInitScript(() => {
    const push = history.pushState;
    history.pushState = function (...args) {
      const end = performance.now() + 1000;
      while (performance.now() < end);
      return push.apply(this, args);
    };
  });
  await openList(page);
  await openWhileScrolling(page);
  expect(await scrollY(page)).toBe(0);
  await wheel(page, 4);
  await page.waitForTimeout(500);
  expect(await scrollY(page)).toBeGreaterThan(0);
});

test("a cinema opens at its top when nothing is scrolling, and then scrolls as usual", async ({
  page,
}) => {
  await openList(page);
  await page.locator("a.ticket").nth(1).click();
  await expect(page).toHaveURL(/\/cinemas\/[^/]+$/);
  await page.waitForTimeout(600);
  expect(await scrollY(page)).toBe(0);
  await wheel(page, 4);
  await page.waitForTimeout(500);
  expect(await scrollY(page)).toBeGreaterThan(0);
});

test("the same page with another query keeps its place (the date tabs do not jump to the top)", async ({
  page,
}) => {
  await openList(page);
  const before = await scrollY(page);
  expect(before).toBeGreaterThan(0);
  await wheel(page, 3, 20); // a gesture running as the query changes
  await page.waitForTimeout(200);
  const at = await scrollY(page);
  // Pressed from here: `click()` would first scroll the page to bring the button into the middle.
  await page.getByRole("button", { name: /Tomorrow/ }).evaluate((b: HTMLElement) => b.click());
  await expect(page).toHaveURL(/[?&]date=/);
  await page.waitForTimeout(600);
  expect(await scrollY(page)).toBe(at);
});
