import { expect, test, type Locator, type Page } from "@playwright/test";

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

type Flight = { old: string[]; new: string[] };

/**
 * Records, for each View Transition, which elements carry a poster name in the old picture
 * (when it starts) and in the new one (once the page is in place). A card is "card N" (its
 * place among the page's `main li[data-slug]` cards); the movie page's poster is "page".
 */
async function trackFlights(page: Page) {
  await page.addInitScript(() => {
    const w = window as unknown as { __flights: { old: string[]; new: string[] }[] };
    w.__flights = [];
    const named = () =>
      [...document.querySelectorAll<HTMLElement>("*")]
        .filter((el) =>
          /^(movie-poster-|cinema-)/.test(el.style.getPropertyValue("view-transition-name")),
        )
        .map((el) => {
          // A cinema's logo or name is its own name ("cinema-logo-{id}", "cinema-name-{id}").
          const own = el.style.getPropertyValue("view-transition-name");
          if (own.startsWith("cinema-")) return own;
          const li = el.closest("main li[data-slug]");
          if (!li) return el.closest(".detail-poster") ? "page" : "other";
          return `card ${[...document.querySelectorAll("main li[data-slug]")].indexOf(li)}`;
        });
    const start = document.startViewTransition?.bind(document);
    if (start)
      document.startViewTransition = ((
        arg?: ViewTransitionUpdateCallback | { update?: ViewTransitionUpdateCallback },
      ) => {
        const entry = { old: named(), new: [] as string[] };
        w.__flights.push(entry);
        const update = typeof arg === "function" ? arg : arg?.update;
        const wrapped = async () => {
          await update?.();
          entry.new = named();
        };
        return start(typeof arg === "function" || !arg ? wrapped : { ...arg, update: wrapped });
      }) as typeof document.startViewTransition;
  });
}
const flightsOf = (page: Page) =>
  page.evaluate(() => (window as unknown as { __flights: Flight[] }).__flights);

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
  // The card that was clicked.
  await expect(card.locator("a")).toBeFocused();
});

test("a movie with cards in two places flies from, and back to, the card that was clicked", async ({
  page,
}) => {
  await trackFlights(page);
  await page.goto("/lahore");
  await hydrated(page);
  // A movie in a row below that is also in the top grid.
  const index = await page.evaluate(() => {
    const cards = [...document.querySelectorAll<HTMLElement>("main li[data-slug]")];
    const top = new Set(
      [...document.querySelectorAll<HTMLElement>(".now-grid > li")].map((li) => li.dataset.slug),
    );
    return cards.findIndex((li) => li.closest(".movie-row") && top.has(li.dataset.slug));
  });
  expect(index).toBeGreaterThan(-1);
  const card = page.locator("main li[data-slug]").nth(index);
  const slug = (await card.getAttribute("data-slug"))!;
  const first = await page.evaluate(
    (s) =>
      [...document.querySelectorAll<HTMLElement>("main li[data-slug]")].findIndex(
        (li) => li.dataset.slug === s,
      ),
    slug,
  );
  expect(first).toBeLessThan(index); // its first card is another one, higher up
  await card.evaluate((el) =>
    el.scrollIntoView({ block: "center", inline: "center", behavior: "instant" }),
  );
  await page.waitForTimeout(300);
  const box = (await card.locator(".movie-card-poster").boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page).toHaveURL(new RegExp(`/movies/${slug}`));
  await expect(page.locator("html:active-view-transition")).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(/\/lahore$/);
  await expect(page.locator("html:active-view-transition")).toHaveCount(0);
  await expect(card.locator("a")).toBeFocused();

  const flights = await flightsOf(page);
  const out = flights.find((f) => f.new.includes("page"));
  const back = flights.find((f) => f.old.includes("page"));
  expect(out?.old).toEqual([`card ${index}`]);
  expect(back?.new).toEqual([`card ${index}`]);
  // Never two at once, and none left afterwards.
  for (const f of flights) {
    expect(f.old.length).toBeLessThanOrEqual(1);
    expect(f.new.length).toBeLessThanOrEqual(1);
  }
  await expect
    .poll(() =>
      page.evaluate(
        () =>
          [...document.querySelectorAll<HTMLElement>("*")].filter((el) =>
            el.style.getPropertyValue("view-transition-name"),
          ).length,
      ),
    )
    .toBe(0);
});

/**
 * The card's entrance (it rises as it scrolls into view) has played, so it is where it stays:
 * first it is let in (`data-reveal` leaves "wait"; an observer does that a moment after the
 * scroll), then its animations end.
 */
const entranceEnds = async (card: Locator) => {
  await expect(card).not.toHaveAttribute("data-reveal", "wait");
  await card.evaluate((el) =>
    Promise.all(
      el
        .getAnimations({ subtree: true })
        .filter((a) => a.effect?.getComputedTiming().endTime !== Infinity)
        .map((a) => a.finished.catch(() => {})),
    ),
  );
};

/** No element is left carrying a view-transition-name once the move has ended. */
const noNamesLeft = (page: Page) =>
  expect
    .poll(() =>
      page.evaluate(
        () =>
          [...document.querySelectorAll<HTMLElement>("*")].filter((el) =>
            el.style.getPropertyValue("view-transition-name"),
          ).length,
      ),
    )
    .toBe(0);

test("a row's sideways scroll is put back on Back, and its card flies home and has focus", async ({
  page,
}) => {
  await page.setViewportSize({ width: 800, height: 900 });
  await trackFlights(page);
  await page.goto("/lahore");
  await hydrated(page);
  // The widest row, slid to its far end: its last card is off to the right at first.
  const row = page.locator(".movie-row-list").first();
  await expect(row).toBeVisible();
  expect(await row.evaluate((el) => el.scrollWidth - el.clientWidth)).toBeGreaterThan(200);
  await row.evaluate((el) => {
    el.scrollIntoView({ block: "center", behavior: "instant" });
    el.scrollTo({ left: el.scrollWidth, behavior: "instant" });
  });
  await page.waitForTimeout(400);
  const card = row.locator("> li").last();
  const slug = (await card.getAttribute("data-slug"))!;
  await entranceEnds(card); // it rose in as it scrolled into view: measure where it stays
  const left = () => card.evaluate((el) => Math.round(el.getBoundingClientRect().left));
  const seenAt = await left();
  const scrolled = await row.evaluate((el) => el.scrollLeft);
  expect(scrolled).toBeGreaterThan(0);
  const box = (await card.locator(".movie-card-poster").boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page).toHaveURL(new RegExp(`/movies/${slug}`));
  await expect(page.locator("html:active-view-transition")).toHaveCount(0);

  await page.goBack();
  await expect(page).toHaveURL(/\/lahore$/);
  await expect(page.locator("html:active-view-transition")).toHaveCount(0);
  // The row is where it was left: the card is where the reader saw it, and is focused.
  await expect.poll(async () => Math.abs((await left()) - seenAt)).toBeLessThanOrEqual(2);
  await expect(card.locator("a")).toBeFocused();
  const index = await card.evaluate((el) =>
    [...document.querySelectorAll("main li[data-slug]")].indexOf(el),
  );
  const flights = await flightsOf(page);
  expect(flights.find((f) => f.old.includes("page"))?.new).toEqual([`card ${index}`]);
  await noNamesLeft(page);
});

test("the cinema page: the poster flies from the card clicked and back to it, which has focus", async ({
  page,
}) => {
  await trackFlights(page);
  await page.goto("/cinemas/cinestar-township-lahore");
  await hydrated(page);
  const card = page.locator("li.cine-card[data-poster]").nth(2);
  const slug = (await card.getAttribute("data-slug"))!;
  const title = (await card.getByRole("heading").first().textContent())!.trim();
  await card.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await entranceEnds(card);
  const top = () => card.evaluate((el) => Math.round(el.getBoundingClientRect().top));
  const seenAt = await top();
  const index = await card.evaluate((el) =>
    [...document.querySelectorAll("main li[data-slug]")].indexOf(el),
  );
  expect(index).toBeGreaterThan(-1);
  const poster = (await card.locator(".cine-card-poster").boundingBox())!;
  await page.mouse.click(poster.x + poster.width / 2, poster.y + poster.height / 2);
  await expect(page).toHaveURL(new RegExp(`/movies/${slug}`));
  await expect(page.locator("html:active-view-transition")).toHaveCount(0);

  await page.goBack();
  await expect(page).toHaveURL(/\/cinemas\/cinestar-township-lahore$/);
  await expect(page.locator("html:active-view-transition")).toHaveCount(0);
  await expect.poll(async () => Math.abs((await top()) - seenAt)).toBeLessThanOrEqual(2);
  // It came back around the flying poster, so it does not also play its own entrance (that
  // would hide it for half the flight and land the poster tilted).
  await expect(card).toHaveAttribute("data-returned", "");
  await expect(card).toHaveCSS("animation-name", "none");
  await expect(card.locator(".cine-card-poster")).toHaveCSS("animation-name", "none");
  // Focus is on the title's link: the poster's link is hidden from keyboards and readers.
  await expect(card.getByRole("link", { name: title })).toBeFocused();

  const flights = await flightsOf(page);
  const out = flights.find((f) => f.new.includes("page"));
  const back = flights.find((f) => f.old.includes("page"));
  expect(out?.old).toEqual([`card ${index}`]);
  expect(back?.new).toEqual([`card ${index}`]);
  await noNamesLeft(page);
});

test("the cinema page: a click on the title (not the poster) flies the same poster", async ({
  page,
}) => {
  await trackFlights(page);
  await page.goto("/cinemas/cinestar-township-lahore");
  await hydrated(page);
  const card = page.locator("li.cine-card[data-poster]").nth(1);
  const slug = (await card.getAttribute("data-slug"))!;
  const index = await card.evaluate((el) =>
    [...document.querySelectorAll("main li[data-slug]")].indexOf(el),
  );
  await card.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await page.waitForTimeout(1500);
  await card.getByRole("heading").first().getByRole("link").click();
  await expect(page).toHaveURL(new RegExp(`/movies/${slug}`));
  await expect(page.locator("html:active-view-transition")).toHaveCount(0);
  const out = (await flightsOf(page)).find((f) => f.new.includes("page"));
  expect(out?.old).toEqual([`card ${index}`]);
  await noNamesLeft(page);
});

/**
 * Opens a cinema from `start` by clicking `link`, then goes Back. The pieces of the cinema's
 * card (`parts`: its surface and body, its logo and name; a row has only its name) fly from
 * where they were clicked into the page's header and home again, never two with one name, and
 * focus is back on the link that was used.
 */
async function cinemaFlight(
  page: Page,
  start: string,
  link: (page: Page) => Locator,
  parts: ("surface" | "body" | "logo" | "name")[],
) {
  await trackFlights(page);
  await page.goto(start);
  await hydrated(page);
  const target = link(page);
  const href = (await target.getAttribute("href"))!;
  const id = /^\/cinemas\/([^/?]+)/.exec(href)![1]!;
  await target.evaluate((el) => el.scrollIntoView({ block: "center", behavior: "instant" }));
  await page.waitForTimeout(1500); // entrances end
  const box = (await target.boundingBox())!;
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
  await expect(page).toHaveURL(new RegExp(`/cinemas/${id}`));
  await expect(page.locator("html:active-view-transition")).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL((u) => u.pathname + u.search === start);
  await expect(page.locator("html:active-view-transition")).toHaveCount(0);
  await expect(
    page.locator(`main :is(a[href="/cinemas/${id}"], a[href^="/cinemas/${id}?"])`).first(),
  ).toBeFocused();

  const want = parts.map((p) => `cinema-${p}-${id}`).sort();
  const flights = await flightsOf(page);
  const out = flights.find((f) => f.new.some((n) => n.startsWith("cinema-")));
  const back = flights.find((f) => f.old.some((n) => n.startsWith("cinema-")) && f !== out);
  expect([...(out?.old ?? [])].sort()).toEqual(want);
  expect([...(out?.new ?? [])].sort()).toEqual(want);
  expect([...(back?.old ?? [])].sort()).toEqual(want);
  expect([...(back?.new ?? [])].sort()).toEqual(want);
  await noNamesLeft(page);
}

test("the home page's cinema ticket grows into the cinema page's header and shrinks home again", async ({
  page,
}) => {
  await cinemaFlight(
    page,
    "/lahore",
    (p) => p.locator('.home-tickets a.ticket[href="/cinemas/cinestar-township-lahore"]'),
    ["surface", "body", "logo", "name"],
  );
});

test("a ticket on /cinemas grows into the cinema page's header and shrinks home again", async ({
  page,
}) => {
  await cinemaFlight(
    page,
    "/cinemas",
    (p) => p.locator('a.ticket[href^="/cinemas/cinestar-township-lahore"]'),
    ["surface", "body", "logo", "name"],
  );
});

test("a cinema row on a movie page: its name flies into the cinema page and back", async ({
  page,
}) => {
  await cinemaFlight(
    page,
    "/movies/hexed?city=lahore",
    (p) => p.locator('.showtime-card-name a[href="/cinemas/cinestar-township-lahore"]'),
    ["name"],
  );
});

test("search results: a cinema's name and a movie's poster fly from the row clicked", async ({
  page,
}) => {
  await cinemaFlight(
    page,
    "/search?q=township",
    (p) => p.locator('.result-row a[href="/cinemas/cinestar-township-lahore"]'),
    ["name"],
  );
  // A movie row: its thumbnail's poster, to the movie page and back.
  const page2 = page;
  await page2.goto("/search?q=sanjog");
  await hydrated(page2);
  const row = page2.locator("li.result-row[data-slug]").first();
  const slug = (await row.getAttribute("data-slug"))!;
  const index = await row.evaluate((el) =>
    [...document.querySelectorAll("main li[data-slug]")].indexOf(el),
  );
  await row.getByRole("link").first().click();
  await expect(page2).toHaveURL(new RegExp(`/movies/${slug}`));
  await expect(page2.locator("html:active-view-transition")).toHaveCount(0);
  await page2.goBack();
  await expect(page2).toHaveURL(/\/search\?q=sanjog/);
  await expect(page2.locator("html:active-view-transition")).toHaveCount(0);
  await expect(row.getByRole("link").first()).toBeFocused();
  const flights = await flightsOf(page2);
  const out = flights.find(
    (f) => f.new.includes("page") && !f.new.some((n) => n.startsWith("cinema-")),
  );
  expect(out?.old).toEqual([`card ${index}`]);
  await noNamesLeft(page2);
});

/**
 * The Filters sheet and the date calendar are containers that grow out of their buttons and
 * shrink back into them (useMorphDialog.ts, cardMorph.ts): the dialog's first frame is the
 * button's own box, the button is hidden while it is "in" the dialog, Escape plays the motion
 * in reverse, and focus returns to the button.
 */
for (const [width, height, where] of [
  [1280, 800, "wide"],
  [390, 844, "phone"],
] as const) {
  for (const [name, button] of [
    ["the Filters sheet", ".filters-btn"],
    ["the date calendar", ".day-tab-more"],
  ] as const) {
    test(`${name} grows out of its button and shrinks back into it (${where})`, async ({
      page,
    }) => {
      await page.setViewportSize({ width, height });
      await page.goto("/movies?city=lahore");
      await hydrated(page);
      await page.waitForLoadState("networkidle");
      // By class: the button is hidden (and so out of the accessibility tree) while it is "in" the dialog.
      const trigger = page.locator(button);
      const from = (await trigger.boundingBox())!;

      // Opening, in the click's own task: the dialog's motion has started from the button.
      const opened = await trigger.evaluate((el: HTMLElement) => {
        el.click();
        const dialog = document.querySelector<HTMLDialogElement>("dialog[open]");
        const a = dialog?.getAnimations().find((x) => x instanceof CSSAnimation === false);
        const frames = (a?.effect as KeyframeEffect | undefined)?.getKeyframes() ?? [];
        return {
          open: !!dialog,
          lifted: el.hasAttribute("data-lifted"),
          running: dialog ? dialog.getAnimations().length : 0,
          first: String(frames[0]?.transform ?? ""),
        };
      });
      expect(opened.open).toBe(true);
      expect(opened.lifted).toBe(true);
      expect(opened.running).toBeGreaterThan(0);
      // The start is the button's place, much smaller than the dialog: translated, scaled down.
      expect(opened.first).toMatch(/translate\(.*\) scale\(0\.\d+/);
      const dialog = page.locator("dialog[open]");
      await expect(dialog).toBeVisible();
      await expect.poll(() => dialog.evaluate((d) => d.getAnimations().length)).toBe(0);
      await expect(trigger).toHaveAttribute("data-lifted", "");

      // The panel ends where it rests, not at the button.
      const rest = (await dialog.locator(".sheet-panel").boundingBox())!;
      expect(rest.width).toBeGreaterThan(from.width);

      // Escape plays it back into the button, and focus returns there.
      await page.keyboard.press("Escape");
      await expect(dialog).toBeHidden();
      await expect(trigger).not.toHaveAttribute("data-lifted", "");
      await expect(trigger).toBeFocused();
    });
  }
}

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
