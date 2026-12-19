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
  await slowCinemaPage(page, 900);
  await page.locator("a.ticket").nth(1).click();
  // Keep the wheel turning until the cinema has opened, and a little beyond: however fast or
  // slow this machine is, the gesture runs across the commit.
  await page.mouse.move(600, 200);
  const start = Date.now();
  let openedAt = 0;
  while (Date.now() - start < 8_000) {
    await page.mouse.wheel(0, 150);
    await page.waitForTimeout(20);
    if (!openedAt && /^\/cinemas\/[^/]+$/.test(new URL(page.url()).pathname)) openedAt = Date.now();
    if (openedAt && Date.now() - openedAt > 300) break;
  }
  expect(openedAt, "the cinema opened").toBeGreaterThan(0);
  await page.waitForTimeout(700);
  expect(await scrollY(page)).toBe(0);

  // The reader's next gesture, after a pause, is theirs: it scrolls the new page.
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
  await page.getByRole("button", { name: /Tomorrow/ }).click();
  await expect(page).toHaveURL(/[?&]date=/);
  await page.waitForTimeout(600);
  expect(await scrollY(page)).toBeGreaterThan(0);
});
