import AxeBuilder from "@axe-core/playwright";
import { expect, test, type Page } from "@playwright/test";

/**
 * UI redesign PR 3 (ui.md §2): the pull-tab nav in a real browser, where the Web Animations
 * run. Each animation must end in the CSS resting state (no clip-path or transform left
 * inline), the open bar must pass axe in both schemes, and the breakpoints must hold.
 */

const tab = (page: Page) => page.getByRole("button", { name: "MoviesPK, open navigation" });
const bar = (page: Page) => page.getByRole("navigation", { name: "Primary" });
/** The capsule; the page has its own city select and links with the same names. */
const nav = (page: Page) => page.locator(".nav-header");

async function settled(page: Page) {
  await expect
    .poll(() =>
      page.locator(".nav-header").evaluate((h) => h.getAnimations({ subtree: true }).length),
    )
    .toBe(0);
}

test("opens with motion, ends at rest, and collapses back to the tab", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/lahore");
  await expect(tab(page)).toBeVisible();
  await expect(bar(page)).toHaveCount(0); // inert and aria-hidden while collapsed

  // The capsule animates (clip-path, transform, the items' stagger) rather than appearing at
  // once. Counted one frame after the click, well inside the 480 ms expand.
  await page.waitForFunction(() =>
    Object.keys(document.querySelector(".nav-tab") ?? {}).some((k) => k.startsWith("__react")),
  );
  const started = await tab(page).evaluate(async (b: HTMLElement) => {
    b.click();
    await new Promise(requestAnimationFrame);
    return document.querySelector(".nav-header")!.getAnimations({ subtree: true }).length;
  });
  expect(started).toBeGreaterThan(3);
  await settled(page);
  await expect(bar(page)).toBeVisible();
  await expect(page.getByRole("link", { name: "MoviesPK, home" })).toBeFocused();
  const rest = await page.locator(".nav-header").evaluate((h) => ({
    inline: h.getAttribute("style"),
    anim: h.dataset.anim,
    clip: getComputedStyle(h).clipPath,
  }));
  expect(rest).toEqual({ inline: null, anim: undefined, clip: "none" });

  await expect(
    bar(page).locator(".nav-tabs").getByRole("link", { name: "Movies" }),
  ).toHaveAttribute("aria-current", "page");
  await page.keyboard.press("Escape"); // never collapses the bar
  await expect(bar(page)).toBeVisible();

  await page.getByRole("button", { name: "Collapse navigation" }).click();
  await settled(page);
  await expect(bar(page)).toHaveCount(0);
  await expect(tab(page)).toBeFocused();
});

test("typing straight after `/` keeps every key while the bar opens", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "no-preference" });
  await page.goto("/lahore");
  await page.waitForLoadState("networkidle"); // hydrated
  await page.locator("body").press("/");
  await page.keyboard.type("sanj", { delay: 30 });
  const box = page.getByRole("combobox", { name: "Search movies or cinemas" });
  await expect(box).toHaveValue("sanj");
  await expect(page.getByRole("option", { name: /Sanjog/ })).toBeVisible();
});

test("`/` opens straight into search; results are text links to the city's movies", async ({
  page,
}) => {
  await page.goto("/lahore");
  await page.locator("body").press("/");
  const box = page.getByRole("combobox", { name: "Search movies or cinemas" });
  await expect(box).toBeFocused();
  await settled(page);
  await box.fill("zz");
  await expect(page.getByRole("listbox", { name: "Search results" })).toBeVisible();
  await expect(page.getByRole("option", { name: "See all results" })).toHaveAttribute(
    "href",
    "/search?q=zz",
  );
  await expect(page.getByRole("listbox", { name: "Search results" }).locator("img")).toHaveCount(0);
  await box.press("Escape");
  await box.press("Escape");
  await expect(box).toHaveCount(0);
  await expect(nav(page).getByRole("button", { name: "Search" })).toBeFocused();
});

test("the city pill goes to the chosen city's page", async ({ page }) => {
  await page.goto("/lahore");
  await tab(page).click();
  await settled(page);
  await page.getByRole("button", { name: "City: Lahore" }).click();
  await nav(page).getByRole("option", { name: "Karachi" }).click();
  await expect(page).toHaveURL(/\/karachi$/);
  await expect(page.getByRole("button", { name: "City: Karachi" })).toBeVisible();
});

for (const scheme of ["light", "dark"] as const) {
  test(`open bar and menus: AA contrast (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    await page.goto("/lahore");
    await tab(page).click();
    await settled(page);
    await nav(page).getByRole("button", { name: "More" }).click();
    await expect(page.getByRole("menu", { name: "More" })).toBeVisible();
    const r = await new AxeBuilder({ page }).include(".nav-header").analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target).join(" ")}`)).toEqual(
      [],
    );
  });
}

test("breakpoints: tabs move into More below 900px, and search takes the bar on a phone", async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 900 });
  await page.goto("/lahore");
  await tab(page).click();
  await settled(page);
  await expect(bar(page).locator(".nav-tabs").getByRole("link", { name: "Movies" })).toBeVisible();
  await expect(bar(page).locator(".nav-tabs").getByRole("link", { name: "Cinemas" })).toBeHidden();
  await nav(page).getByRole("button", { name: "More" }).click();
  await expect(nav(page).getByRole("menuitem", { name: "Cinemas" })).toBeVisible();
  await expect(nav(page).getByRole("menuitem", { name: "Movies" })).toBeHidden();

  await page.setViewportSize({ width: 375, height: 800 });
  await page.keyboard.press("Escape");
  await expect(
    page.getByRole("link", { name: "MoviesPK, home" }).locator(".nav-wordmark"),
  ).toBeHidden();
  await nav(page).getByRole("button", { name: "Search" }).click();
  await settled(page);
  const header = await page.locator(".nav-header").boundingBox();
  expect(header?.width).toBeGreaterThan(375 - 20);
  await expect(page.getByRole("button", { name: "City: Lahore" })).toBeHidden();
  await page.getByRole("button", { name: "Close search" }).first().click();
  await expect(page.getByRole("button", { name: "City: Lahore" })).toBeVisible();
});

// Playwright cannot render <noscript> (its parser runs with scripting on even when scripts
// are disabled), so this checks the served HTML instead.
test("without JavaScript a plain bar of links replaces the capsule", async ({ request }) => {
  const html = await (await request.get("/lahore")).text();
  const block = html.match(/<noscript>([\s\S]*?)<\/noscript>/)?.[1] ?? "";
  expect(block).toContain(".nav-header,.nav-shadow{display:none}");
  for (const href of ["/search", "/near-me", "/about"]) expect(block).toContain(`href="${href}"`);
});

test("city hero: 3 slides, Next scrolls one slide, the counter follows; one high-priority image", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/lahore");
  const hero = page.getByRole("region", { name: "Featured movies" });
  await expect(hero.getByRole("group")).toHaveCount(3);
  await expect(hero.getByText("1 of 3")).toBeVisible();
  await hero.getByRole("button", { name: "Next movie" }).click();
  await expect(hero.getByText("2 of 3")).toBeVisible();
  await expect(hero.getByRole("button", { name: "Previous movie" })).toBeEnabled();
  expect(await page.locator('img[fetchpriority="high"]').count()).toBeLessThanOrEqual(1);
  // The grid starts after the hero's 3 movies.
  const heroTitles = await hero.getByRole("heading", { level: 2 }).allTextContents();
  const gridTitles = await page.locator("[data-grid] > li a > span:nth-child(2)").allTextContents();
  for (const t of heroTitles) expect(gridTitles).not.toContain(t);
});
