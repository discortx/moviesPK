import { expect, test, type Page } from "@playwright/test";

/**
 * The opening intro (components/Intro.tsx): marquee lights, then an iris that opens onto the
 * page. It plays on a tab's first load (owner, 2026-12-19), not on a refresh or on moves inside
 * the site, but again in a new tab; never for reduced motion, and never for automated browsers,
 * so other specs never wait for it.
 * Here it is forced by hiding navigator.webdriver.
 * A tap or key press must not skip it (owner, 2026-12-17).
 */

const human = async (page: Page) => {
  await page.addInitScript(() => {
    Object.defineProperty(Navigator.prototype, "webdriver", { get: () => false });
    // Keeps the hero's 3D projector off (HeroProjector.tsx): drawn without a graphics card, it
    // slows the browsers beside it past the intro's 2 seconds. It has its own spec.
    window.requestIdleCallback = () => 0;
  });
};
const playing = (page: Page) => page.locator("html[data-intro]");
const intro = (page: Page) => page.locator("#intro");

test("plays on the first visit, ignores taps and keys, then reveals the page", async ({ page }) => {
  await human(page);
  // Hold the CSS iris and its independent fallback timer while the browser
  // receives the real input events. Slow runners can miss this 1.9s window.
  const start = new Date();
  await page.clock.install({ time: start });
  await page.clock.pauseAt(new Date(start.getTime() + 60_000));
  await page.addInitScript(() => {
    const observer = new MutationObserver(() => {
      const element = document.getElementById("intro");
      if (!element) return;
      element.style.animationPlayState = "paused";
      observer.disconnect();
    });
    observer.observe(document, { childList: true, subtree: true });
  });
  await page.goto("/");
  await expect(playing(page)).toHaveCount(1);
  await expect(intro(page)).toBeVisible();
  await expect(intro(page)).toHaveAttribute("aria-hidden", "true");
  // The page's entrances wait for the iris (globals.css, "Entrances").
  await expect(page.locator("html[data-enter-late]")).toHaveCount(1);

  await page.mouse.click(200, 200);
  await page.keyboard.press("Escape");
  await page.keyboard.press("Enter");
  await expect(intro(page)).toBeVisible();
  await intro(page).evaluate((element) => element.style.removeProperty("animation-play-state"));
  await page.clock.resume();

  await expect(playing(page)).toHaveCount(0, { timeout: 5_000 });
  await expect(intro(page)).toBeHidden();
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await expect(page.locator("html[data-enter-late]")).toHaveCount(0, { timeout: 5_000 });
});

test("plays on a tab's first load only: not on a refresh, not inside the site; again in a new tab", async ({
  page,
  context,
}) => {
  await human(page);
  await page.goto("/lahore");
  await expect(playing(page)).toHaveCount(1);
  await expect(playing(page)).toHaveCount(0, { timeout: 5_000 });
  // A refresh is not the first load.
  await page.reload();
  await expect(page.getByRole("heading", { level: 1 }).first()).toBeVisible();
  await expect(playing(page)).toHaveCount(0);
  await expect(intro(page)).toBeHidden();
  // Nor is a move inside the site, nor a full load of another page in the same tab.
  await page.locator("[data-grid] a").first().click();
  await expect(page).toHaveURL(/\/movies\//);
  await expect(playing(page)).toHaveCount(0);
  await page.goto("/cinemas");
  await expect(playing(page)).toHaveCount(0);
  await expect(intro(page)).toBeHidden();
  // A new tab is a new visit.
  const tab = await context.newPage();
  await human(tab);
  await tab.goto("/");
  await expect(tab.locator("html[data-intro]")).toHaveCount(1);
  await expect(tab.locator("#intro")).toBeVisible();
  await expect(tab.locator("html[data-intro]")).toHaveCount(0, { timeout: 5_000 });
});

test("without sessionStorage it plays on every load rather than never", async ({ page }) => {
  await human(page);
  await page.addInitScript(() => {
    Object.defineProperty(window, "sessionStorage", {
      get() {
        throw new DOMException("denied", "SecurityError");
      },
    });
  });
  await page.goto("/");
  await expect(playing(page)).toHaveCount(1);
  await expect(playing(page)).toHaveCount(0, { timeout: 5_000 });
  await page.reload();
  await expect(playing(page)).toHaveCount(1);
});

for (const path of ["/", "/ur"])
  test(`${path}: the ring opens from the middle and counts as no layout shift`, async ({
    page,
  }) => {
    await human(page);
    await page.addInitScript(() => {
      const seen = { shift: 0, centres: [] as number[] };
      Object.assign(window, { seen });
      new PerformanceObserver((list) => {
        for (const entry of list.getEntries() as (PerformanceEntry & {
          value: number;
          sources: { node: Node | null }[];
        })[])
          // The ring only: the web fonts arriving nudge text all over the page, the name included.
          if (entry.sources.some((s) => (s.node as Element | null)?.matches?.(".intro-ring")))
            seen.shift += entry.value;
      }).observe({ type: "layout-shift", buffered: true });
      const look = () => {
        const ring = document.querySelector(".intro-ring")?.getBoundingClientRect();
        if (ring && ring.width > 20) seen.centres.push(ring.left + ring.width / 2);
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    });
    await page.goto(path);
    await expect(playing(page)).toHaveCount(1);
    await expect(playing(page)).toHaveCount(0, { timeout: 5_000 });
    const { seen, middle } = await page.evaluate(() => ({
      seen: (window as unknown as { seen: { shift: number; centres: number[] } }).seen,
      middle: document.documentElement.clientWidth / 2,
    }));
    expect(seen.centres.length).toBeGreaterThan(0);
    for (const centre of seen.centres) expect(Math.abs(centre - middle)).toBeLessThan(2);
    expect(seen.shift).toBeLessThan(0.01);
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
