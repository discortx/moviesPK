import { expect, test, type Page } from "@playwright/test";

/**
 * The hero's 3D projector (HeroProjector.tsx; design.md §0.6, M22). It is off for automated
 * browsers, so these tests hide navigator.webdriver (the intro then plays first, too).
 * - on a wide screen it draws (or, on a machine too slow for it, shows its still picture),
 *   under the site's own CSP, and its code loads only after the page;
 * - a phone never fetches any of it;
 * - reduced motion shows the still picture and never fetches three.js.
 */
const human = async (page: Page) => {
  const problems: string[] = [];
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false });
    document.addEventListener("securitypolicyviolation", (e) => {
      console.error(`CSP-VIOLATION ${e.violatedDirective} ${e.blockedURI}`);
    });
  });
  page.on("console", (m) => {
    if (/CSP-VIOLATION|Content Security Policy/i.test(m.text())) problems.push(m.text());
  });
  page.on("pageerror", (e) => problems.push(String(e)));
  return problems;
};
const machine = (page: Page) => page.locator(".projector");

test("wide: the projector comes on after the page, with no CSP violation", async ({ page }) => {
  const problems = await human(page);
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/lahore");
  await expect(machine(page)).toHaveAttribute("aria-hidden", "true");
  await expect(machine(page)).toHaveAttribute("data-state", /^(3d|still)$/, { timeout: 25_000 });
  await expect(machine(page)).toBeVisible();
  // It never takes a click meant for the card under it.
  expect(await machine(page).evaluate((el) => getComputedStyle(el).pointerEvents)).toBe("none");
  // Moving to another page takes it, and its worker, away.
  await page.locator("[data-grid] a").first().click();
  await expect(page).toHaveURL(/\/movies\//);
  await expect(machine(page)).toHaveCount(0);
  await expect.poll(() => page.workers().length).toBe(0);
  expect(problems).toEqual([]);
});

test("a phone never loads it", async ({ page }) => {
  const problems = await human(page);
  const asked: string[] = [];
  page.on("request", (r) => asked.push(r.url()));
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/lahore");
  await page.waitForLoadState("networkidle");
  await page.waitForTimeout(4000); // past the idle deadline (2.5 s)
  await expect(machine(page)).toHaveAttribute("data-state", "off");
  expect(asked.filter((u) => u.includes("/projector/"))).toEqual([]);
  expect(page.workers()).toHaveLength(0);
  expect(problems).toEqual([]);
});

test("reduced motion: the still picture, and no worker", async ({ page }) => {
  const problems = await human(page);
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/lahore");
  await expect(machine(page)).toHaveAttribute("data-state", "still", { timeout: 10_000 });
  expect(page.workers()).toHaveLength(0);
  expect(problems).toEqual([]);
});
