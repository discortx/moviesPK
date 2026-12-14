import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** P3-06, UI redesign PR 4 and Figma PR 3: city list, sort and filters, genre chips, day
 * pills, grid (12 + "Show more"), hero slideshow, location bar, cinemas, the city view
 * (plan §9.3, §11.3.4; ui.md §3; figma-redesign-plan.md). */

// --- next/navigation stand-in: a URL the components read and write ----------------------------
const nav = vi.hoisted(() => ({
  search: "",
  path: "/lahore",
  replace: vi.fn(),
  push: vi.fn(),
}));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(nav.search),
  usePathname: () => nav.path,
  useRouter: () => ({
    replace: (url: string) => {
      nav.replace(url);
      nav.search = url.includes("?") ? url.slice(url.indexOf("?") + 1) : "";
    },
    push: nav.push,
  }),
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const { CITIES } = await import("../src/lib/cities");
const { CityView } = await import("../src/components/CityView");
const { LocationBar } = await import("../src/components/LocationBar");
const { LocationProvider } = await import("../src/features/location/LocationProvider");
const { STORAGE_KEY } = await import("../src/features/location/storage");
const filters = await import("../src/features/movies/filters");
const { CityProgramme } = await import("../src/components/CityMovies");
const { Hero } = await import("../src/components/Hero");
const { heroPick } = await import("../src/features/movies/hero");
const { addDays, pktDate } = await import("../src/lib/time");
const cityPage = await import("../src/app/[city]/page");
type MovieListItem = import("../src/lib/types").MovieListItem;

function movie(i: number, extra: Partial<MovieListItem> = {}): MovieListItem {
  return {
    id: i.toString(16).padStart(24, "0"),
    slug: `film-${i}`,
    title: `Film ${String(i).padStart(2, "0")}`,
    genres: ["drama"],
    languages: ["ur"],
    rating: {},
    poster: null,
    matchStatus: "matched",
    nowShowing: true,
    formats: ["2D"],
    cinemaIds: ["cinepax-packages-mall"],
    ...extra,
  };
}

const SAMPLE = [
  movie(1, { title: "Sanjog", genres: ["romance", "comedy"], languages: ["pa"] }),
  movie(2, { title: "Hexed", genres: ["animation"], formats: ["2D", "3D"] }),
  movie(3, { title: "Resident Evil", genres: ["horror"], languages: ["en"] }),
];

const wrap = (ui: ReactNode) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <LocationProvider cities={CITIES}>{ui}</LocationProvider>
  </QueryClientProvider>
);

beforeEach(() => {
  nav.search = "";
  nav.path = "/lahore";
  nav.replace.mockClear();
  nav.push.mockClear();
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("cities", () => {
  it("the bundled list equals shared/constants/cities.json", () => {
    const shared = JSON.parse(
      readFileSync(join(__dirname, "..", "..", "shared", "constants", "cities.json"), "utf8"),
    );
    expect(CITIES).toEqual(shared);
  });

  it("/[city] is static for exactly those slugs; others are a 404", async () => {
    expect(cityPage.dynamicParams).toBe(false);
    expect(cityPage.revalidate).toBe(300);
    expect(cityPage.generateStaticParams().map((p) => p.city)).toEqual(CITIES.map((c) => c.slug));
    await expect(
      cityPage.default({ params: Promise.resolve({ city: "not-a-city" }) } as never),
    ).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

describe("filters", () => {
  it("options come from the payload; unknown URL values are ignored", () => {
    const options = filters.filterOptions(SAMPLE);
    expect(options).toEqual({
      genre: ["animation", "comedy", "horror", "romance"],
      lang: ["en", "pa", "ur"],
      format: ["2D", "3D"],
    });
    const parsed = filters.parseFilters(new URLSearchParams("genre=horror&lang=xx&x=1"), options);
    expect(parsed).toEqual({ genre: "horror", lang: null, format: null });
    expect(filters.applyFilters(SAMPLE, parsed).map((m) => m.title)).toEqual(["Resident Evil"]);
    expect(filters.withFilter(new URLSearchParams("a=1&genre=x"), "genre", null)).toBe("?a=1");
  });
});

describe("sort", () => {
  it("most cinemas first by default, newest with unknown dates last, A–Z; ties A–Z", () => {
    const list = [
      movie(1, { title: "Beta", cinemaIds: ["a"], releaseDate: "2026-11-01" }),
      movie(2, { title: "Alpha", cinemaIds: ["a", "b"] }),
      movie(3, { title: "Gamma", cinemaIds: ["a"], releaseDate: "2026-11-20" }),
      movie(4, { title: "Delta", cinemaIds: ["a", "b"], releaseDate: "2026-11-20" }),
    ];
    const titles = (s: Parameters<typeof filters.sortMovies>[1]) =>
      filters.sortMovies(list, s).map((m) => m.title);
    expect(titles("cinemas")).toEqual(["Alpha", "Delta", "Beta", "Gamma"]);
    expect(titles("newest")).toEqual(["Delta", "Gamma", "Beta", "Alpha"]);
    expect(titles("az")).toEqual(["Alpha", "Beta", "Delta", "Gamma"]);
    expect(filters.parseSort(new URLSearchParams("sort=bogus"))).toBe("cinemas");
  });
});

describe("city programme (ui.md §3)", () => {
  const CINEMAS = [
    {
      id: "cinepax-packages-mall",
      chain: "cinepax",
      name: "Cinepax Packages Mall",
      city: "lahore",
      address: "Packages Mall, Walton Road, Lahore",
      websiteUrl: "https://cinepax.com",
      facilities: [],
      seatsEnabled: false,
      health: { status: "ok" },
      location: { lat: 31.47, lng: 74.35 },
    },
    {
      id: "cinestar-township-lahore",
      chain: "cinestar",
      name: "CineStar Township",
      city: "lahore",
      address: "Township",
      websiteUrl: "https://cinestar.com.pk",
      facilities: [],
      seatsEnabled: false,
      health: { status: "ok" },
      location: { lat: 31.45, lng: 74.3 },
    },
  ] as import("../src/lib/types").Cinema[];

  /** The page as CityView lays it out: the hero for the server's day, then the programme. */
  function show(movies: MovieListItem[] | null, serverDate = pktDate()) {
    const picks = heroPick(movies ?? []);
    return render(
      wrap(
        <>
          {picks.length > 0 ? (
            <Hero movies={picks} citySlug="lahore" day={null} serverToday={pktDate()} />
          ) : null}
          <CityProgramme
            renderedAt={Date.now()}
            citySlug="lahore"
            cityName="Lahore"
            serverDate={serverDate}
            movies={movies}
            cinemas={CINEMAS}
          />
        </>,
      ),
    );
  }
  const gridTitles = (c: HTMLElement) =>
    [...c.querySelectorAll("[data-grid] > li a > span:nth-child(2)")].map((e) => e.textContent);

  it("a filter updates the URL and the results; the state comes back from the URL", () => {
    const { container } = show(SAMPLE);
    expect(gridTitles(container)).toHaveLength(3);
    fireEvent.change(screen.getByLabelText("Format"), { target: { value: "3D" } });
    expect(nav.replace).toHaveBeenLastCalledWith("/lahore?format=3D");
    cleanup();
    const again = show(SAMPLE); // the router re-renders with the new URL
    expect(gridTitles(again.container)).toEqual(["Hexed"]);
    expect(screen.getByText("1 of 3 movies match")).toBeTruthy();
    expect((screen.getByLabelText("Format") as HTMLSelectElement).value).toBe("3D");
    fireEvent.click(screen.getByRole("button", { name: "Clear all" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/lahore");
  });

  it("sort is in the URL; the default (most cinemas) leaves it out", () => {
    nav.search = "sort=az";
    const { container } = show(SAMPLE);
    expect(gridTitles(container)).toEqual(["Hexed", "Resident Evil", "Sanjog"]);
    fireEvent.change(screen.getByLabelText("Sort"), { target: { value: "cinemas" } });
    expect(nav.replace).toHaveBeenLastCalledWith("/lahore");
  });

  it("12 grid posters, then 18 more per Show more; the grid lists every movie", () => {
    const many = Array.from({ length: 40 }, (_, i) => movie(i + 1));
    const { container } = show(many);
    const cards = () => container.querySelectorAll("[data-grid] > li").length;
    expect(cards()).toBe(12); // hero movies included: the grid is the full list
    fireEvent.click(screen.getByRole("button", { name: "Show more (28 more)" }));
    expect(cards()).toBe(30);
    fireEvent.click(screen.getByRole("button", { name: "Show more (10 more)" }));
    expect(cards()).toBe(40);
    expect(screen.queryByRole("button", { name: /Show more/ })).toBeNull();
  });

  const key = (n: number, kind: "poster" | "backdrop") =>
    `movies/${n.toString(16).padStart(24, "0")}/${kind}-${n.toString(16).padStart(8, "0")}`;
  /** Film 1 plays at the most cinemas, film n at the fewest; `backdrops` lists who has a sharp
   * (1920px) one, `soft` who has only a 1280px one. */
  const withPosters = (n: number, backdrops: number[] = [], soft: number[] = []) =>
    Array.from({ length: n }, (_, i) =>
      movie(i + 1, {
        cinemaIds: Array.from({ length: n - i }, (_, k) => `c${k}`),
        poster: { key: key(i + 1, "poster"), width: 780, height: 1170 },
        ...(backdrops.includes(i + 1)
          ? { backdrop: { key: key(i + 1, "backdrop"), width: 1920, height: 1080 } }
          : soft.includes(i + 1)
            ? { backdrop: { key: key(i + 1, "backdrop"), width: 1280, height: 720 } }
            : {}),
      }),
    );
  const images = () => {
    vi.stubEnv("NEXT_PUBLIC_IMAGE_BASE", "https://img.example.test/img");
    vi.stubEnv("NEXT_PUBLIC_IMAGES_ENABLED", "true");
  };
  const hero = () => screen.getByRole("region", { name: "Featured movies" });
  const current = () => hero().querySelector("[data-current]")?.getAttribute("aria-label");

  it("hero: 5 movies, those with a backdrop first; slide 1's backdrop is the LCP image", () => {
    images();
    const { container } = show(withPosters(8, [2, 6]));
    const slides = within(hero()).getAllByRole("group", { hidden: true });
    expect(slides.map((s) => s.getAttribute("aria-label"))).toEqual([
      "1 of 5: Film 02",
      "2 of 5: Film 06",
      "3 of 5: Film 01",
      "4 of 5: Film 03",
      "5 of 5: Film 04",
    ]);
    // Only the current slide is visible to assistive tech and in the tab order.
    expect(slides.map((s) => s.getAttribute("aria-hidden"))).toEqual([
      "false",
      "true",
      "true",
      "true",
      "true",
    ]);
    expect(slides.slice(1).every((s) => s.hasAttribute("inert"))).toBe(true);
    const first = slides[0]?.querySelector("img.hero-backdrop");
    expect(first?.getAttribute("srcset")).toBe(
      `https://img.example.test/img/${key(2, "backdrop")}-w780.webp 780w, ` +
        `https://img.example.test/img/${key(2, "backdrop")}-w1280.webp 1280w, ` +
        `https://img.example.test/img/${key(2, "backdrop")}-w1920.webp 1920w`,
    );
    expect(first?.getAttribute("fetchpriority")).toBe("high");
    expect(first?.getAttribute("loading")).toBe("eager");
    expect(first?.getAttribute("sizes")).toMatch(/^\(min-width: 1536px\) 1472px, /); // the card
    // After the page's load, only the next slide's image is fetched; slide 3's waits for slide 2.
    expect(slides[1]?.querySelector("img")).not.toBeNull();
    expect(slides[2]?.querySelector("img")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Next movie" }));
    // No backdrop: the w342 poster over a blurred copy of the same file.
    const fallback = slides[2]?.querySelectorAll("img") ?? [];
    expect([...fallback].map((i) => i.getAttribute("src"))).toEqual([
      `https://img.example.test/img/${key(1, "poster")}-w342.webp`,
      `https://img.example.test/img/${key(1, "poster")}-w342.webp`,
    ]);
    expect(slides[1]?.querySelector("img")).not.toBeNull(); // kept once fetched
    expect(slides[3]?.querySelector("img")).toBeNull();
    expect(container.querySelectorAll('img[fetchpriority="high"]')).toHaveLength(1);
    // The grid lists every movie, hero ones included, and loads lazily.
    expect(gridTitles(container)).toHaveLength(8);
    for (const img of container.querySelectorAll("[data-grid] img"))
      expect(img.getAttribute("loading")).toBe("lazy");
    fireEvent.click(screen.getByRole("button", { name: "Previous movie" }));
    expect(
      within(slides[0] as HTMLElement)
        .getByRole("link", { name: "Showtimes: Film 02" })
        .getAttribute("href"),
    ).toBe("/movies/film-2?city=lahore#showtimes");
  });

  it("hero: a movie with only a soft backdrop gives its place to the next candidate", () => {
    images();
    // Film 1 is at the most cinemas but, like Sanjog, TMDB has only a 1280px backdrop for it.
    show(withPosters(8, [2, 3, 4, 5, 6], [1]));
    const slides = within(hero()).getAllByRole("group", { hidden: true });
    expect(slides.map((s) => s.getAttribute("aria-label"))).toEqual([
      "1 of 5: Film 02",
      "2 of 5: Film 03",
      "3 of 5: Film 04",
      "4 of 5: Film 05",
      "5 of 5: Film 06",
    ]);
  });

  it("hero: too few sharp backdrops: movies without one fill in before a soft one", () => {
    images();
    show(withPosters(8, [3], [1]));
    const slides = within(hero()).getAllByRole("group", { hidden: true });
    expect(slides.map((s) => s.getAttribute("aria-label"))).toEqual([
      "1 of 5: Film 03",
      "2 of 5: Film 02",
      "3 of 5: Film 04",
      "4 of 5: Film 05",
      "5 of 5: Film 06",
    ]);
  });

  it("the page HTML has only slide 1's image; the others wait for the page's load", async () => {
    images();
    const { renderToString } = await import("react-dom/server");
    const html = renderToString(
      <Hero
        movies={heroPick(withPosters(8, [1, 2, 3, 4, 5]))}
        citySlug="lahore"
        day={null}
        serverToday={pktDate()}
      />,
    );
    expect(html.match(/<img[^>]*hero-(backdrop|blur|poster)/g)).toHaveLength(1);
  });

  it("a page left open past midnight: the hero for the server's day steps aside", () => {
    render(
      wrap(
        <Hero
          movies={heroPick(withPosters(8))}
          citySlug="lahore"
          day={null}
          serverToday={addDays(pktDate(), -1)}
        />,
      ),
    );
    expect(screen.queryByRole("region", { name: "Featured movies" })).toBeNull();
  });

  it("a backdrop that fails falls back to the poster", () => {
    images();
    show(withPosters(8, [1]));
    const img = hero().querySelector("img.hero-backdrop") as HTMLImageElement;
    fireEvent.error(img);
    expect(hero().querySelector("img.hero-backdrop")).toBeNull();
    expect(hero().querySelector("img.hero-poster")?.getAttribute("src")).toBe(
      `https://img.example.test/img/${key(1, "poster")}-w342.webp`,
    );
  });

  it("a full day stays within 18 posters and backdrops before Show more", () => {
    images();
    const { container } = show(withPosters(20, [1, 2, 3]));
    expect(gridTitles(container)).toHaveLength(12);
    // A blurred copy is the same file as its poster: one request.
    const urls = new Set([...container.querySelectorAll("img")].map((i) => i.getAttribute("src")));
    expect(urls.size).toBeLessThanOrEqual(18);
  });

  it("with a filter or another sort, the grid shows every match", () => {
    nav.search = "sort=az";
    const { container } = show(withPosters(8));
    expect(gridTitles(container)).toHaveLength(8);
  });

  it("no hero for a day with fewer than 4 movies: the grid's first poster is the LCP one", () => {
    images();
    const { container } = show(withPosters(3));
    expect(screen.queryByRole("region", { name: "Featured movies" })).toBeNull();
    const imgs = [...container.querySelectorAll("[data-grid] img")];
    expect(imgs.map((i) => i.getAttribute("fetchpriority"))).toEqual(["high", null, null]);
    expect(imgs.map((i) => i.getAttribute("loading"))).toEqual(["eager", "eager", "lazy"]);
  });

  it("slideshow: Previous and Next wrap around; the progress line's end moves it on", () => {
    show(withPosters(8));
    expect(current()).toBe("1 of 5: Film 01");
    expect(within(hero()).getByText("01")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Previous movie" }));
    expect(current()).toBe("5 of 5: Film 05");
    fireEvent.click(screen.getByRole("button", { name: "Next movie" }));
    expect(current()).toBe("1 of 5: Film 01");
    fireEvent.animationEnd(hero().querySelector(".hero-progress") as Element);
    expect(current()).toBe("2 of 5: Film 02");
    expect(within(hero()).getByText("02")).toBeTruthy();
  });

  it("slideshow: no Pause button; the mouse or focus inside holds it", () => {
    show(withPosters(8));
    const progress = () => hero().querySelector(".hero-progress");
    expect(hero().querySelector(".hero-slides")?.getAttribute("aria-live")).toBe("off");
    fireEvent.pointerEnter(hero(), { pointerType: "mouse" });
    expect(progress()?.hasAttribute("data-held")).toBe(true);
    fireEvent.pointerLeave(hero(), { pointerType: "mouse" });
    expect(progress()?.hasAttribute("data-held")).toBe(false);
    fireEvent.focus(screen.getByRole("button", { name: "Next movie" }));
    expect(progress()?.hasAttribute("data-held")).toBe(true);
    expect(screen.queryByRole("button", { name: /slideshow/ })).toBeNull();
  });

  it("slideshow: does not start by itself for people who prefer reduced motion", () => {
    vi.stubGlobal("matchMedia", (q: string) => ({
      matches: q.includes("reduce"),
      addEventListener() {},
      removeEventListener() {},
    }));
    show(withPosters(8));
    expect(hero().querySelector(".hero-progress")).toBeNull();
    // Not moving by itself: slide changes are announced; the arrows still work.
    expect(hero().querySelector(".hero-slides")?.getAttribute("aria-live")).toBe("polite");
    fireEvent.click(screen.getByRole("button", { name: "Next movie" }));
    expect(current()).toBe("2 of 5: Film 02");
  });

  it("slideshow: a swipe moves it; a short drag does not", () => {
    show(withPosters(8));
    const swipe = (from: number, to: number) => {
      fireEvent.pointerDown(hero(), { clientX: from, clientY: 100, pointerType: "touch" });
      fireEvent.pointerUp(hero(), { clientX: to, clientY: 104, pointerType: "touch" });
    };
    swipe(300, 180);
    expect(current()).toBe("2 of 5: Film 02");
    swipe(180, 300);
    expect(current()).toBe("1 of 5: Film 01");
    swipe(300, 280);
    expect(current()).toBe("1 of 5: Film 01");
  });

  it("no match → a message, not an empty grid", () => {
    nav.search = "genre=horror&lang=pa";
    show(SAMPLE);
    expect(screen.getByText("No movie matches these filters.")).toBeTruthy();
  });

  it("8 day pills from today; another day loads by its date; the midnight line is always there", async () => {
    const today = pktDate();
    show(SAMPLE, today);
    const pills = within(screen.getByRole("navigation", { name: "Date" })).getAllByRole("button");
    expect(pills).toHaveLength(8);
    // The day's name over its date; Today and Tomorrow are named by the word alone.
    expect(pills.slice(0, 2).map((b) => b.querySelector("span")?.textContent)).toEqual([
      "Today",
      "Tomorrow",
    ]);
    expect(screen.getByRole("button", { name: "Tomorrow" })).toBe(pills[1]);
    expect(pills[2]?.textContent).toMatch(/^[A-Z][a-z]{2} \d{1,2}$/);
    expect(screen.getByText("Shows after midnight are listed under the next day.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Tomorrow" }));
    const tomorrow = nav.replace.mock.lastCall?.[0] as string;
    expect(tomorrow).toMatch(/^\/lahore\?date=\d{4}-\d{2}-\d{2}$/);
    cleanup();

    const fetchMock = vi.fn(() => Promise.resolve(Response.json({ data: [SAMPLE[1]], meta: {} })));
    vi.stubGlobal("fetch", fetchMock);
    nav.search = tomorrow.slice(tomorrow.indexOf("?") + 1);
    const { container } = show(SAMPLE, today);
    await screen.findByText("1 movie tomorrow");
    expect(gridTitles(container)).toEqual(["Hexed"]);
    expect(String((fetchMock.mock.calls[0] as unknown[] | undefined)?.[0])).toBe(
      `/api/v1/movies?city=lahore&${nav.search}`,
    );
  });

  it("cinemas: area label, movies on the chosen day, Directions; the section is #cinemas", () => {
    const list = [
      movie(1, { cinemaIds: ["cinepax-packages-mall", "cinestar-township-lahore"] }),
      movie(2, { cinemaIds: ["cinepax-packages-mall"] }),
    ];
    show(list);
    const section = screen.getByRole("region", { name: "Cinemas" });
    expect(section.id).toBe("cinemas");
    const cards = within(section).getAllByRole("listitem");
    expect(cards.map((c) => c.querySelector("h3")?.textContent)).toEqual([
      "Cinepax Packages Mall",
      "CineStar Township",
    ]);
    expect(cards[0]?.textContent).toContain("Packages Mall");
    expect(cards[0]?.textContent).toContain("Showing 2 movies today");
    expect(cards[1]?.textContent).toContain("Lahore"); // no comma in the address → the city
    expect(cards[1]?.textContent).toContain("Showing 1 movie today");
    expect(
      within(cards[0] as HTMLElement)
        .getByRole("link", { name: /Directions/ })
        .getAttribute("href"),
    ).toMatch(/^https:\/\/www\.openstreetmap\.org\//);
  });

  it("genre chips: only the day's genres, with counts; one filters the grid", () => {
    const list = Array.from({ length: 8 }, (_, i) =>
      movie(i + 1, { genres: i < 3 ? ["horror"] : ["comedy"] }),
    );
    show(list);
    const group = screen.getByRole("group", { name: "Genre" });
    expect(
      within(group)
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual(["All 8 movies", "Comedy 5 movies", "Horror 3 movies"]);
    expect(
      within(group).getByRole("button", { name: "All 8 movies" }).getAttribute("aria-pressed"),
    ).toBe("true");
    fireEvent.click(within(group).getByRole("button", { name: "Horror 3 movies" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/lahore?genre=horror");
    cleanup();
    const { container } = show(list);
    expect(gridTitles(container)).toEqual(["Film 01", "Film 02", "Film 03"]);
    expect(screen.getByText("3 of 8 movies match")).toBeTruthy();
    expect(
      screen.getByRole("button", { name: "Horror 3 movies" }).getAttribute("aria-pressed"),
    ).toBe("true");
    expect(screen.queryByLabelText("Genre", { selector: "select" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "All 8 movies" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/lahore");
  });

  it("card: runtime and top genre, cinema count, New, premium formats; no score", () => {
    const day = pktDate();
    show([
      movie(1, {
        title: "Fresh",
        runtimeMin: 130,
        genres: ["action"],
        cinemaIds: ["a", "b", "c"],
        formats: ["2D", "IMAX"],
        releaseDate: day,
        rating: { certification: "PG", tmdbScore: 7.44 },
      }),
      movie(2, { title: "Old", releaseDate: "2020-01-01" }),
      movie(3, { title: "Misc", runtimeMin: 95, genres: ["other", "drama"] }),
    ]);
    const grid = document.querySelector("[data-grid]") as HTMLElement;
    // "other" is the scraper's catch-all: never shown as a movie's genre
    const misc = within(grid).getByRole("link", { name: /^Misc/ }).textContent;
    expect(misc).toContain("1h 35m, Drama");
    expect(misc).not.toContain("Other");
    const card = within(grid).getByRole("link", { name: /^Fresh/ });
    for (const text of ["2h 10m, Action", "At 3 cinemas", "New", "IMAX", "PG"])
      expect(card.textContent).toContain(text);
    expect(card.textContent).not.toContain("7.4");
    expect(within(grid).getByRole("link", { name: /^Old/ }).textContent).not.toContain("New");
  });
});

describe("CityView (server), Change city and the saved city", () => {
  const lahore = CITIES[0];
  if (!lahore) throw new Error("no cities");

  function api(handler: (url: string) => Response | Error) {
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    const fetchMock = vi.fn((url: string) => {
      const r = handler(url);
      return r instanceof Error ? Promise.reject(r) : Promise.resolve(r);
    });
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  it("renders real-shaped data with the 'Latest update' time; hero and h1 outside Suspense", async () => {
    const fetchMock = api((url) =>
      url.includes("/movies")
        ? Response.json({ data: SAMPLE, meta: { generatedAt: "2026-11-30T14:00:00Z" } })
        : Response.json({
            data: [],
            meta: { generatedAt: "2026-11-30T14:00:00Z", dataAsOf: "2026-11-30T14:08:00Z" },
          }),
    );
    render(wrap(await CityView({ city: lahore, heading: "Now showing in Lahore" })));
    expect(screen.getByRole("heading", { level: 1, name: "Now showing in Lahore" })).toBeTruthy();
    expect(screen.getByText(/^Latest update/).textContent).toBe("Latest update 7:08 PM PKT");
    for (const title of ["Sanjog", "Hexed", "Resident Evil"])
      expect(screen.getAllByText(title).length).toBeGreaterThan(0);
    // The PKT date is in the URL: each day has its own cache entry (the midnight fix).
    expect(fetchMock).toHaveBeenCalledWith(
      `https://api.example.test/api/v1/movies?city=lahore&date=${pktDate()}`,
      { next: { revalidate: 300 } },
    );
  });

  it("API down → a message; empty city → a message", async () => {
    api(() => new Error("down"));
    render(wrap(await CityView({ city: lahore, heading: "x" })));
    expect(screen.getByText(/Showtimes are not available right now/)).toBeTruthy();
    cleanup();
    api(() => Response.json({ data: [], meta: { generatedAt: "2026-11-30T14:00:00Z" } }));
    render(wrap(await CityView({ city: lahore, heading: "x" })));
    expect(screen.getByText(/^No more shows today in Lahore\. Try tomorrow/)).toBeTruthy();
  });

  it("late evening, nothing left today: the page opens on tomorrow, hero included", async () => {
    const tomorrow = addDays(pktDate(), 1);
    const fetchMock = api((url) =>
      url.includes(`/movies?city=lahore&date=${tomorrow}`)
        ? Response.json({ data: SAMPLE, meta: { generatedAt: "x" } })
        : Response.json({ data: [], meta: { generatedAt: "x" } }),
    );
    render(wrap(await CityView({ city: lahore, heading: "x" })));
    expect(
      screen.getByText("No more shows today in Lahore. Showing tomorrow's showtimes."),
    ).toBeTruthy();
    expect(screen.getByRole("button", { name: "Tomorrow" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    expect(screen.getAllByText("Sanjog").length).toBeGreaterThan(0);
    expect(fetchMock.mock.calls.map((c) => c[0]).filter((u) => u.includes("/movies"))).toEqual([
      `https://api.example.test/api/v1/movies?city=lahore&date=${pktDate()}`,
      `https://api.example.test/api/v1/movies?city=lahore&date=${tomorrow}`,
    ]);
  });

  it("the server page renders the hero for its day; after the rollover it links tomorrow", async () => {
    const tomorrow = addDays(pktDate(), 1);
    const eight = Array.from({ length: 8 }, (_, i) => movie(i + 1));
    api((url) =>
      url.includes(`/movies?city=lahore&date=${tomorrow}`)
        ? Response.json({ data: eight, meta: { generatedAt: "x" } })
        : Response.json({ data: [], meta: { generatedAt: "x" } }),
    );
    render(wrap(await CityView({ city: lahore, heading: "Now showing in Lahore" })));
    const hero = screen.getByRole("region", { name: "Featured movies" });
    expect(
      within(hero)
        .getAllByRole("link", { name: /^Showtimes/ })[0]
        ?.getAttribute("href"),
    ).toBe(`/movies/film-1?city=lahore&date=${tomorrow}#showtimes`);
  });

  it("the out-of-date bar is in the server HTML when the data was stale at render", async () => {
    const { renderToString } = await import("react-dom/server");
    const { DataAgeBar } = await import("../src/components/StaleNote");
    const asOf = "2026-11-30T04:10:00Z"; // 9:10 AM PKT
    const stale = Date.parse("2026-11-30T11:00:00Z");
    const text = (html: string) => html.replace(/<[^>]*>/g, "");
    expect(text(renderToString(<DataAgeBar dataAsOf={asOf} renderedAt={stale} />))).toContain(
      "Showtimes may be out of date. Last updated 9:10 AM PKT.",
    );
    const fresh = Date.parse("2026-11-30T05:00:00Z");
    expect(renderToString(<DataAgeBar dataAsOf={asOf} renderedAt={fresh} />)).toBe("");
    expect(renderToString(<DataAgeBar dataAsOf={asOf} />)).toBe(""); // no server clock
  });

  it("the bar has no city picker of its own (that is the nav's), and no saved-city link without one", async () => {
    await act(async () => {
      render(wrap(<LocationBar heading="Now showing in all cities" pageCity={null} />));
    });
    const bar = screen.getByRole("banner");
    expect(within(bar).queryAllByRole("button")).toEqual([]);
    expect(within(bar).queryAllByRole("link")).toEqual([]);
  });

  it("the bar's line: cinemas (and cities on All cities), then the latest update (Δ8, Δ17)", async () => {
    const asOf = "2026-11-30T14:08:00Z";
    await act(async () => {
      render(
        wrap(
          <LocationBar
            heading="Now showing"
            pageCity={null}
            asOf={asOf}
            cinemaCount={24}
            cityCount={9}
          />,
        ),
      );
    });
    expect(screen.getByText(/^At 24 cinemas/).textContent).toBe(
      "At 24 cinemas in 9 cities · Latest update 7:08 PM PKT",
    );
    cleanup();
    await act(async () => {
      render(
        wrap(<LocationBar heading="Now showing in Lahore" pageCity="lahore" cinemaCount={1} />),
      );
    });
    expect(screen.getByText(/^At 1 cinema/).textContent).toBe("At 1 cinema");
  });

  it("a saved city is only offered as a link in the bar, never a redirect", async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        point: { lat: 33.68, lng: 73.05 },
        citySlug: "islamabad",
        source: "gps",
        savedAt: "2026-11-30T10:00:00Z",
      }),
    );
    await act(async () => {
      render(wrap(<LocationBar heading="Now showing in Lahore" pageCity="lahore" />));
    });
    expect(nav.push).not.toHaveBeenCalled();
    const link = screen.getByRole("link", { name: "Show Islamabad, your saved city" });
    expect(link.getAttribute("href")).toBe("/islamabad");
    expect(link.closest("header")?.className).toBe("locbar");
  });
});

describe("CityProgramme: a new PKT day after the page was built", () => {
  const SERVER_DAY = "2026-11-30";
  const AFTER_MIDNIGHT = new Date("2026-12-01T00:05:00+05:00");

  function browserApi(handler: (url: string) => Response | Error) {
    const fetchMock = vi.fn((url: string) => {
      const r = handler(url);
      return r instanceof Error ? Promise.reject(r) : Promise.resolve(r);
    });
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }
  const envelope = (data: unknown) => Response.json({ data, meta: { generatedAt: "x" } });

  afterEach(() => {
    vi.useRealTimers();
  });

  function at(now: Date) {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(now);
  }

  it("same day: shows the server's list and makes no request", async () => {
    at(new Date("2026-11-30T23:50:00+05:00"));
    const fetchMock = browserApi(() => envelope([]));
    await act(async () => {
      render(
        wrap(
          <CityProgramme
            renderedAt={Date.now()}
            citySlug="lahore"
            cityName="Lahore"
            serverDate={SERVER_DAY}
            movies={[]}
            cinemas={[]}
          />,
        ),
      );
    });
    expect(screen.getByText(/^No more shows today in Lahore/)).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("after midnight: loads the new day by its date and replaces the empty list", async () => {
    at(AFTER_MIDNIGHT);
    const fetchMock = browserApi(() => envelope(SAMPLE));
    await act(async () => {
      render(
        wrap(
          <CityProgramme
            renderedAt={Date.now()}
            citySlug="lahore"
            cityName="Lahore"
            serverDate={SERVER_DAY}
            movies={[]}
            cinemas={[]}
          />,
        ),
      );
    });
    expect((await screen.findAllByText("Hexed")).length).toBeGreaterThan(0);
    expect(screen.queryByText(/No showtimes found/)).toBeNull();
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe("/api/v1/movies?city=lahore&date=2026-12-01");
  });

  it("a device clock that is days off keeps the server's list", async () => {
    at(new Date("2026-12-05T12:00:00+05:00"));
    const fetchMock = browserApi(() => envelope([]));
    await act(async () => {
      render(
        wrap(
          <CityProgramme
            renderedAt={Date.now()}
            citySlug="lahore"
            cityName="Lahore"
            serverDate={SERVER_DAY}
            movies={SAMPLE}
            cinemas={[]}
          />,
        ),
      );
    });
    expect(screen.getAllByText("Sanjog").length).toBeGreaterThan(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("if the new day cannot be loaded, the server's list stays", async () => {
    at(AFTER_MIDNIGHT);
    browserApi(() => new Error("offline"));
    await act(async () => {
      render(
        wrap(
          <CityProgramme
            renderedAt={Date.now()}
            citySlug="lahore"
            cityName="Lahore"
            serverDate={SERVER_DAY}
            movies={SAMPLE}
            cinemas={[]}
          />,
        ),
      );
    });
    expect((await screen.findAllByText("Sanjog")).length).toBeGreaterThan(0);
  });
});
