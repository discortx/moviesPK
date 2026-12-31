import { expect, test, type Page } from "@playwright/test";

/** The language switch (design.md §0.6, M29): same page, same place, choice remembered. */

const pick = (page: Page) => page.locator(".lang-switch a");
/** A press where the switch is, as a finger or mouse does it: `click()` may scroll the page first. */
const press = async (page: Page) => {
  // On a phone it is in the menu.
  const menu = page.locator(".nav-menu-btn");
  if (await menu.isVisible()) {
    const at = (await menu.boundingBox())!;
    await page.mouse.click(at.x + 22, at.y + 22);
    await page.waitForTimeout(400);
  }
  const box = (await pick(page).boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
};
/** The page has stopped changing height for a moment (showtimes come after the page). */
const settled = async (page: Page) => {
  const tall = () => page.evaluate(() => document.documentElement.scrollHeight);
  let last = await tall();
  for (let same = 0; same < 8;) {
    await page.waitForTimeout(200);
    const now = await tall();
    same = now === last ? same + 1 : 0;
    last = now;
  }
};
const urdu = (page: Page) => expect(page.locator("html")).toHaveAttribute("dir", "rtl");
const english = (page: Page) => expect(page.locator("html")).toHaveAttribute("dir", "ltr");
const choice = async (page: Page) =>
  (await page.context().cookies()).find((c) => c.name === "wadi_lang")?.value;
/** What the reader sees at the top of the screen: the block there and how far down it is. */
const seen = (page: Page) =>
  page.evaluate(() => {
    // Positions by layout: entrance animations move only the paint.
    const depth = (el: Element | null) => {
      let y = 0;
      for (let e = el; e instanceof HTMLElement; e = e.offsetParent) y += e.offsetTop;
      return y - scrollY;
    };
    const all = [
      ...document.querySelectorAll<HTMLElement>(":is(main,footer) :is(section,li,h1,h2,h3)"),
    ];
    const at = all.findLastIndex((el) => el.offsetHeight > 1 && depth(el) <= innerHeight * 0.3);
    return { at, top: depth(all[at] ?? null) };
  });

for (const path of ["/", "/lahore", "/movies/sanjog", "/cinemas", "/about", "/not-a-page"])
  test(`${path}: there and back again`, async ({ page }) => {
    await page.goto(path);
    expect(await choice(page)).toBeUndefined();
    await pick(page).click();
    await expect(page).toHaveURL(new RegExp(`/ur${path === "/" ? "" : path}$`));
    await urdu(page);
    expect(await choice(page)).toBe("ur");
    await pick(page).click();
    await expect(page).toHaveURL(new RegExp(`:\\d+${path}$`));
    await english(page);
    expect(await choice(page)).toBe("en");
  });

test("the city, day, filters and search words come along", async ({ page }) => {
  for (const path of [
    "/movies?city=lahore&genre=drama",
    "/search?q=sanjog&city=karachi",
    "/cinemas?city=lahore",
  ]) {
    await page.goto(path);
    await expect(pick(page)).toHaveAttribute("href", `/ur${path}`);
    await pick(page).click();
    await expect(page).toHaveURL((u) => u.pathname + u.search === `/ur${path}`);
    await urdu(page);
  }
  // A filter pressed just now, not only one the page opened with.
  await page.goto("/movies");
  await page.locator("main button[aria-pressed=false], main [role=tab]").first().click();
  await expect(page).toHaveURL(/\?/);
  const query = new URL(page.url()).search;
  await pick(page).click();
  await expect(page).toHaveURL((u) => u.pathname === "/ur/movies" && u.search === query);
});

for (const width of [390, 1440])
  test(`the page stays where it was (${width}px)`, async ({ page }) => {
    test.slow(); // three pages
    await page.setViewportSize({ width, height: 800 });
    for (const path of ["/", "/movies/sanjog", "/about"]) {
      await page.goto(path);
      await settled(page);
      await page.evaluate(() => {
        const room = document.documentElement.scrollHeight - innerHeight;
        scrollTo({ top: Math.round(room * 0.5), behavior: "instant" });
      });
      await page.waitForTimeout(500);
      const before = await seen(page);
      await press(page);
      await urdu(page);
      await settled(page);
      // Once its showtimes are in (a busy machine takes a while), it is at the same block.
      await expect.poll(async () => (await seen(page)).at, path).toBe(before.at);
      const after = await seen(page);
      expect(Math.abs(after.top - before.top), path).toBeLessThan(4);
    }
  });

test("Back goes to the page before, not to the same page in the other language", async ({
  page,
}) => {
  await page.goto("/cinemas");
  await page.goto("/");
  await pick(page).click();
  await expect(page).toHaveURL(/\/ur$/);
  await page.goBack();
  await expect(page).toHaveURL(/\/cinemas$/);
});

/** Notes, on every page that opens, whether the browser carried the page before over to it. */
const watchCarried = (page: Page) =>
  page.addInitScript(() => {
    addEventListener("pagereveal", (e) => {
      const vt = (e as Event & { viewTransition: { types: Set<string> } | null }).viewTransition;
      document.documentElement.dataset.carried = vt ? [...vt.types].join() : "no";
    });
  });

test("one language fades into the other; no other page load does", async ({ page }) => {
  const faults: string[] = [];
  page.on("pageerror", (e) => faults.push(String(e)));
  await watchCarried(page);
  const html = page.locator("html");
  await page.goto("/movies/sanjog");
  // Firefox has no transitions between pages yet: there the language simply changes.
  test.skip(!(await page.evaluate(() => "onpagereveal" in window)), "no cross-page transitions");
  await expect(html).toHaveAttribute("data-carried", "no");
  await press(page);
  await urdu(page);
  await expect(html).toHaveAttribute("data-carried", "language");
  // The reader is already on this page: nothing makes its entrance again.
  const entrances = await page.evaluate(
    () =>
      document
        .getAnimations()
        .filter(
          (a) =>
            a.timeline === document.timeline &&
            /^(enter|detail)-/.test((a as CSSAnimation).animationName ?? "") &&
            a.playState !== "finished",
        ).length,
  );
  expect(entrances).toBe(0);
  await page.goto("/ur/about");
  await expect(page).toHaveURL(/\/ur\/about$/);
  await expect(html).toHaveAttribute("data-carried", "no");
  expect(faults).toEqual([]);
});

test("a headline on screen is simply there in the other language", async ({ page }) => {
  await page.goto("/");
  const headline = page.locator(".tagline-top");
  await headline.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await expect(headline).toHaveAttribute("data-in", "go");
  await press(page);
  await urdu(page);
  await expect(headline).toHaveAttribute("data-in", "go");
  await page.waitForLoadState("networkidle");
  await expect(headline).toHaveAttribute("data-in", "go");
});

test("a reader who starts scrolling at once is not pulled back", async ({ page }) => {
  await page.goto("/about");
  await page.evaluate(() => scrollTo({ top: 1200, behavior: "instant" }));
  await page.waitForTimeout(500);
  await press(page);
  await urdu(page);
  await page.mouse.move(400, 400);
  await page.mouse.wheel(0, 600);
  await page.waitForTimeout(400);
  const y = await page.evaluate(() => scrollY);
  await page.waitForTimeout(2000);
  expect(Math.abs((await page.evaluate(() => scrollY)) - y)).toBeLessThan(5);
});

test("only opening the home address directly follows the choice", async ({ page, request }) => {
  await page.goto("/about");
  await pick(page).click();
  await urdu(page);
  await page.goto("/"); // typed: Sec-Fetch-Site is none
  await expect(page).toHaveURL(/\/ur$/);
  await page.goto("/movies"); // any other address keeps its language
  await expect(page).toHaveURL(/\/movies$/);
  await page.locator(".site-brand").click(); // and so does a link on an English page
  await expect(page).toHaveURL(/:\d+\/$/);
  await english(page);
  const home = (cookie: string, site: string) =>
    request.get("/", { maxRedirects: 0, headers: { cookie, "sec-fetch-site": site } });
  expect((await home("wadi_lang=ur", "none")).status()).toBe(307);
  expect((await home("wadi_lang=ur", "cross-site")).status()).toBe(200);
  expect((await home("wadi_lang=en", "none")).status()).toBe(200);
});

test("with the keyboard: Enter switches, and focus stays on the switch", async ({ page }) => {
  await page.goto("/about");
  await pick(page).focus();
  await page.keyboard.press("Enter");
  await urdu(page);
  await expect(pick(page)).toBeFocused();
});

test("the footer has the other language too", async ({ page }) => {
  await page.goto("/terms");
  await page.locator("footer [data-language]").click();
  await expect(page).toHaveURL(/\/ur\/terms$/);
  await urdu(page);
});

test.describe("without JavaScript", () => {
  test.use({ javaScriptEnabled: false });
  test("the switch is still a link to the same page", async ({ page }) => {
    await page.goto("/movies/sanjog");
    await pick(page).click();
    await expect(page).toHaveURL(/\/ur\/movies\/sanjog$/);
    await urdu(page);
  });
});

test("the bar holds everything on one line at every width", async ({ page }) => {
  for (const path of ["/gujranwala", "/ur/gujranwala"]) {
    await page.goto(path);
    // Playwright hides scrollbars: 305 and 308 stand in for a 320px window with one.
    for (const width of [305, 308, 320, 359, 360, 375, 390, 430, 768, 900, 1000, 1160, 1440]) {
      await page.setViewportSize({ width, height: 800 });
      const crowded = await page.evaluate(() => {
        const box = [
          ...document.querySelectorAll(
            ".nav-menu-btn,.site-brand,.nav-tabs,.nav-search-pill,.nav-tools .lang-switch,.nav-tools .nav-city",
          ),
        ]
          .filter((el) => el.checkVisibility())
          .map((el) => el.getBoundingClientRect())
          .sort((a, b) => a.left - b.left);
        const bar = document.querySelector(".site-bar")!.getBoundingClientRect();
        return (
          box.some((b, i) => i > 0 && b.left < box[i - 1]!.right - 1) ||
          box.some((b) => b.left < bar.left || b.right > bar.right)
        );
      });
      expect(crowded, `${path} at ${width}px`).toBe(false);
      if (width >= 900) continue;
      for (const button of [".nav-menu-btn", ".nav-search-pill"]) {
        const box = (await page.locator(button).boundingBox())!;
        expect([box.width, box.height], `${button}, ${path} at ${width}px`).toEqual([44, 44]);
      }
    }
  }
});
