import { expect, test, type Page } from "@playwright/test";

/**
 * The opening intro (components/Intro.tsx): marquee lights, then an iris that opens onto the
 * page. It plays once per visit (per tab), never for reduced motion, and never for automated
 * browsers, so other specs never wait for it. Here it is forced by hiding navigator.webdriver.
 * A tap or key press must not skip it (owner, 2026-12-17).
 */

const human = async (page: Page) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false });
  });
};
const playing = (page: Page) => page.locator("html[data-intro]");
const intro = (page: Page) => page.locator("#intro");

test("plays on the first visit, ignores taps and keys, then reveals the page", async ({ page }) => {
  await human(page);
  await page.goto("/");
  await expect(playing(page)).toHaveCount(1);
  await expect(intro(page)).toBeVisible();
  await expect(intro(page)).toHaveAttribute("aria-hidden", "true");

  await page.mouse.click(200, 200);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Enter");
  await expect(intro(page)).toBeVisible();

  await expect(playing(page)).toHaveCount(0, { timeout: 5_000 });
  await expect(intro(page)).toBeHidden();
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
});

test("plays once per visit: a reload in the same tab goes straight to the page", async ({
  page,
}) => {
  await human(page);
  await page.goto("/");
  await expect(playing(page)).toHaveCount(1);
  await expect(playing(page)).toHaveCount(0, { timeout: 5_000 });
  await page.reload();
  await expect(playing(page)).toHaveCount(0);
  await expect(intro(page)).toBeHidden();
});

test("never plays with reduced motion", async ({ page }) => {
  await human(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  await expect(playing(page)).toHaveCount(0);
  await expect(intro(page)).toBeHidden();
});

test("never plays for automated browsers, so other specs don't wait", async ({ page }) => {
  await page.goto("/");
  await expect(playing(page)).toHaveCount(0);
  await expect(intro(page)).toBeHidden();
});
