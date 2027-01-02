import en from "../src/messages/en";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** P3-06, UI redesign PR 4, Figma PR 3 and the minimal pass (design.md §0.6, M5–M9): city list,
 * sort and the filter sheet, genre chips, the day strip, grid (12 + "Show more"), the featured
 * movie, the heading line, the link to /cinemas and the city view (plan §9.3, §11.3.4). */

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
const filters = await import("../src/features/movies/filters");
const { CityProgramme } = await import("../src/components/CityMovies");
const { Hero } = await import("../src/components/Hero");
const { featuredPick, featuredPicks, nextShows, HERO_SLIDES, NEXT_SHOWS } =
  await import("../src/features/movies/hero");
const { addDays, formatPktDay, pktDate } = await import("../src/lib/time");
const cityPage = await import("../src/app/[locale]/[city]/page");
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
    expect(cityPage.revalidate).toBe(300);
    expect(cityPage.generateStaticParams().map((p) => p.city)).toEqual(CITIES.map((c) => c.slug));
    await expect(
      cityPage.default({ params: Promise.resolve({ city: "not-a-city" }) } as never),
    ).rejects.toThrow("NEXT_NOT_FOUND");
  });
});

describe("filters", () => {
  it("options come from the payload; unknown URL values are ignored", () => {
    const options = filters.filterOptions(SAMPLE, en);
    expect(options).toEqual({
      genre: ["animation", "comedy", "horror", "romance"],
      lang: ["en", "pa", "ur"],
      format: ["2D", "3D"],
    });
    const parsed = filters.parseFilters(new URLSearchParams("genre=horror&lang=xx&x=1"), options);
    expect(parsed).toEqual({ genre: ["horror"], lang: [], format: [] });
    expect(filters.applyFilters(SAMPLE, parsed).map((m) => m.title)).toEqual(["Resident Evil"]);
    // A filter can be a list: a movie with any of them (the "In Urdu and Punjabi" row's button).
    const both = filters.parseFilters(new URLSearchParams("lang=ur,pa,xx"), options);
    expect(both.lang).toEqual(["ur", "pa"]);
    expect(filters.applyFilters(SAMPLE, both).map((m) => m.title)).toEqual(["Sanjog", "Hexed"]);
    expect(filters.label("lang", "ur,pa", en)).toBe("Urdu or Punjabi");
    expect(filters.withFilter(new URLSearchParams("a=1&genre=x"), "genre", null)).toBe("?a=1");
  });

  it("several values widen one filter; each other filter narrows the list", () => {
    const options = filters.filterOptions(SAMPLE, en);
    const titles = (q: string) =>
      filters
        .applyFilters(SAMPLE, filters.parseFilters(new URLSearchParams(q), options))
        .map((m) => m.title);
    expect(titles("genre=horror,comedy")).toEqual(["Sanjog", "Resident Evil"]);
    expect(titles("genre=horror,comedy&lang=pa")).toEqual(["Sanjog"]);
    expect(titles("genre=horror,comedy&lang=ur")).toEqual([]);
  });

  it("toggleFilter adds a value, then takes it out; the last one out drops the parameter", () => {
    const toggle = (q: string, v: string) =>
      new URLSearchParams(filters.toggleFilter(new URLSearchParams(q), "genre", v)).toString();
    expect(toggle("a=1", "horror")).toBe("a=1&genre=horror");
    expect(toggle("genre=horror", "comedy")).toBe("genre=horror%2Ccomedy");
    expect(toggle("genre=horror,comedy", "horror")).toBe("genre=comedy");
    expect(toggle("a=1&genre=comedy", "comedy")).toBe("a=1");
  });

  it("counts follow the other filters, not the filter's own choices", () => {
    const options = filters.filterOptions(SAMPLE, en);
    const counts = (q: string, key: "genre" | "lang") =>
      Object.fromEntries(
        filters.valueCounts(SAMPLE, filters.parseFilters(new URLSearchParams(q), options), key),
      );
    const all = { animation: 1, comedy: 1, horror: 1, romance: 1 };
    expect(counts("", "genre")).toEqual(all);
    expect(counts("genre=horror", "genre")).toEqual(all);
    expect(counts("genre=horror", "lang")).toEqual({ en: 1 });
    expect(counts("lang=pa", "genre")).toEqual({ comedy: 1, romance: 1 });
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

describe("featuredPick (design.md M5)", () => {
  it("the movie at the most cinemas; ties: earliest next show, then the title A–Z", () => {
    const at = (n: number) => Array.from({ length: n }, (_, k) => `c${k}`);
    const pick = (list: MovieListItem[]) => featuredPick(list)?.title ?? null;
    expect(pick([movie(1, { cinemaIds: at(2) }), movie(2, { cinemaIds: at(3) })])).toBe("Film 02");
    expect(
      pick([
        movie(1, { cinemaIds: at(3), nextStartsAt: "2026-12-15T15:00:00.000Z" }),
        movie(2, { cinemaIds: at(3), nextStartsAt: "2026-12-15T13:00:00.000Z" }),
      ]),
    ).toBe("Film 02");
    // A movie without a next show time comes after one with it.
    expect(
      pick([
        movie(1, { cinemaIds: at(3) }),
        movie(2, { cinemaIds: at(3), nextStartsAt: "2026-12-15T23:00:00.000Z" }),
      ]),
    ).toBe("Film 02");
    // Same count, same time: the title decides, whatever the API's order.
    const tie = { cinemaIds: at(2), nextStartsAt: "2026-12-15T13:00:00.000Z" };
    expect(pick([movie(1, { ...tie, title: "Zeta" }), movie(2, { ...tie, title: "Alpha" })])).toBe(
      "Alpha",
    );
    expect(pick([movie(2, { ...tie, title: "Alpha" }), movie(1, { ...tie, title: "Zeta" })])).toBe(
      "Alpha",
    );
  });

  it("no eligible movie, no pick", () => {
    expect(featuredPick([])).toBeNull();
    expect(featuredPick([movie(1, { cinemaIds: [] })])).toBeNull();
  });
});

const key = (n: number, kind: "poster" | "backdrop") =>
  `movies/${n.toString(16).padStart(24, "0")}/${kind}-${n.toString(16).padStart(8, "0")}`;
/** Film 1 plays at the most cinemas, film n at the fewest; `backdrops` lists who has one. */
const withPosters = (n: number, backdrops: number[] = []) =>
  Array.from({ length: n }, (_, i) =>
    movie(i + 1, {
      cinemaIds: Array.from({ length: n - i }, (_, k) => `c${k}`),
      poster: { key: key(i + 1, "poster"), width: 780, height: 1170 },
      ...(backdrops.includes(i + 1)
        ? { backdrop: { key: key(i + 1, "backdrop"), width: 1920, height: 1080 } }
        : {}),
    }),
  );
const images = () => {
  vi.stubEnv("NEXT_PUBLIC_IMAGE_BASE", "https://img.example.test/img");
  vi.stubEnv("NEXT_PUBLIC_IMAGES_ENABLED", "true");
};
describe("the hero (design.md M22)", () => {
  const NOW = Date.parse("2026-12-24T10:00:00Z");
  const at = (h: string) => `2026-12-24T${h}:00.000Z`;
  const region = () => screen.getByRole("region", { name: "Featured movies" });
  const draw = (movies: MovieListItem[], extra: Partial<Parameters<typeof Hero>[0]> = {}) =>
    render(<Hero movies={movies} citySlug="lahore" day={null} renderedAt={NOW} {...extra} />);

  beforeEach(() => {
    vi.useFakeTimers({ now: NOW });
  });
  afterEach(() => {
    vi.useRealTimers();
  });

  it("slides: the featured movie first, then those with a sharp backdrop; at most four", () => {
    const picks = featuredPicks(withPosters(8, [2, 3, 5, 6, 7]));
    expect(picks.map((m) => m.slug)).toEqual(["film-1", "film-2", "film-3", "film-5"]);
    expect(picks).toHaveLength(HERO_SLIDES);
    const soft = withPosters(2, [2]).map((m) =>
      m.backdrop ? { ...m, backdrop: { ...m.backdrop, width: 1280 } } : m,
    );
    expect(featuredPicks(soft)).toHaveLength(1);
    expect(featuredPicks([])).toEqual([]);
  });

  it("nextShows: every cinema's shows in order of time, only the first few", () => {
    const shows = nextShows([
      {
        cinema: { name: "B", city: "lahore" },
        showtimes: Array.from({ length: 9 }, (_, i) => ({
          startsAt: at(`1${i}:30`),
          format: "2D",
        })),
      },
      {
        cinema: { name: "A", city: "karachi" },
        showtimes: [{ startsAt: at("09:00"), format: "3D" }],
      },
    ]);
    expect(shows[0]).toEqual({ startsAt: at("09:00"), cinema: "A", city: "karachi", format: "3D" });
    expect(shows).toHaveLength(NEXT_SHOWS);
  });

  it("the first movie's picture is the only one loaded, and the LCP image", () => {
    images();
    draw(withPosters(4, [1, 2, 3]));
    const imgs = region().querySelectorAll("img");
    expect(imgs).toHaveLength(1);
    const img = imgs[0]!;
    expect(img.getAttribute("srcset")).toBe(
      [780, 1280, 1920]
        .map((w) => `https://img.example.test/img/${key(1, "backdrop")}-w${w}.webp ${w}w`)
        .join(", "),
    );
    expect(img.getAttribute("fetchpriority")).toBe("high");
    expect(img.getAttribute("loading")).toBe("eager");
    expect(img.getAttribute("sizes")).toMatch(/^\(min-width: 1024px\) calc\(100vw - 64px\), /);
    // A phone's portrait card shows the movie's poster instead: one <picture> source.
    const phone = region().querySelector("picture > source");
    expect(phone?.getAttribute("media")).toBe("(max-width: 639px)");
    expect(phone?.getAttribute("srcset")).toContain(`${key(1, "poster")}-w780.webp 780w`);
  });

  it.each([[[1]], [[]]])(
    "a poster with a phone copy: a phone gets only that (backdrops %j)",
    (b) => {
      images();
      const [first] = withPosters(1, b);
      draw([{ ...first!, poster: { ...first!.poster!, phone: true } }]);
      const phone = region().querySelector("picture > source");
      expect(phone?.getAttribute("media")).toBe("(max-width: 639px)");
      expect(phone?.getAttribute("srcset")).toBe(
        `https://img.example.test/img/${key(1, "poster")}-w640.webp 640w`,
      );
    },
  );

  it("no backdrop, or a failed one: the poster over its blurred copy", () => {
    images();
    const poster = `https://img.example.test/img/${key(1, "poster")}-w342.webp`;
    draw(withPosters(1));
    expect([...region().querySelectorAll("img")].map((i) => i.getAttribute("src"))).toEqual([
      poster,
      poster,
    ]);
    cleanup();
    draw(withPosters(1, [1]));
    fireEvent.error(region().querySelector("img.hero-backdrop") as HTMLImageElement);
    expect(region().querySelector("img.hero-backdrop")).toBeNull();
    expect(region().querySelector("img.hero-poster")?.getAttribute("src")).toBe(poster);
  });

  it("the movie's facts; its next real show; passed shows are skipped", () => {
    const m = movie(1, {
      runtimeMin: 130,
      genres: ["other", "action", "drama", "comedy"],
      languages: ["en", "other", "ur"],
      formats: ["2D", "3D"],
      cinemaIds: ["a", "b"],
      rating: { certification: "PG" },
    });
    const show = (h: string, cinema: string) => ({
      startsAt: at(h),
      cinema,
      city: "lahore",
      format: "3D",
    });
    draw([m], { shows: { [m.id]: [show("09:59", "Gone"), show("14:30", "CUE Gulberg")] } });
    const text = region().textContent ?? "";
    expect(text).toContain("Rated PGPGActionDrama2h 10m2 cinemas"); // two genres
    expect(text).toContain("Next show · Thu, 24 Dec7:30 PMCUE GulbergLahore3D");
    expect(text).not.toContain("Gone");
    // One movie: no slideshow.
    expect(within(region()).queryAllByRole("button")).toEqual([]);
    expect(
      within(region())
        .getAllByRole("link")
        .map((a) => a.getAttribute("href")),
    ).toEqual(["/movies/film-1?city=lahore", "/movies/film-1?city=lahore#showtimes"]);
  });

  it("without the shows: the list's own next time; with none left, how many cinemas", () => {
    draw([movie(1, { nextStartsAt: at("14:30") })]);
    expect(region().textContent).toContain("Next show · Thu, 24 Dec7:30 PMShowtimes");
    cleanup();
    draw([movie(1, { nextStartsAt: at("09:00") })], { day: "2026-12-25" });
    expect(region().textContent).toContain("Showing tomorrow1 cinema");
    expect(
      within(region())
        .getByRole("link", { name: /^Showtimes/ })
        .getAttribute("href"),
    ).toBe("/movies/film-1?city=lahore&date=2026-12-25#showtimes");
  });

  it("the server's HTML has the next show, with its date (search engines read that)", async () => {
    const { renderToString } = await import("react-dom/server");
    const m = movie(1, { nextStartsAt: at("14:30") });
    const show = { startsAt: at("14:30"), cinema: "CUE Gulberg", city: "lahore", format: "3D" };
    const html = renderToString(
      <Hero
        movies={[m]}
        shows={{ [m.id]: [show] }}
        citySlug="lahore"
        day={null}
        renderedAt={NOW}
      />,
    );
    expect(html.replace(/<[^>]*>/g, "")).toContain(
      "Next show · Thu, 24 Dec7:30 PMCUE GulbergLahore3D",
    );
  });

  it("a progress line opens its movie; the running line's end moves on; it can be paused", () => {
    images();
    draw(withPosters(3, [1, 2, 3]));
    const title = () => within(region()).getByRole("heading", { level: 2 }).textContent;
    const button = (name: string) => within(region()).getByRole("button", { name });
    fireEvent.click(button("Film 03"));
    expect(button("Film 03").getAttribute("aria-current")).toBe("true");
    act(() => void vi.advanceTimersByTime(400)); // the words follow after their fade
    expect(title()).toBe("Film 03");
    expect(region().querySelectorAll("img")).toHaveLength(2); // 1 and 3, never 2
    // jsdom has no AnimationEvent, so React listens for the prefixed name; the animation's own
    // name goes on a plain event. React hears one of the two.
    const line = button("Film 03").querySelector("i")!;
    for (const type of ["animationend", "webkitAnimationEnd"])
      fireEvent(
        line,
        Object.assign(new Event(type, { bubbles: true }), { animationName: "hero-fill" }),
      );
    act(() => void vi.advanceTimersByTime(400));
    expect(title()).toBe("Film 01"); // round to the first
    fireEvent.click(button("Pause the slideshow"));
    expect(button("Play the slideshow")).toBeTruthy();
    expect(region().hasAttribute("data-play")).toBe(false);
  });
});

describe("city programme (design.md §0.6)", () => {
  /** The programme as /movies lays it out: the heading, the toolbar, the grid. */
  function show(
    movies: MovieListItem[] | null,
    serverDate = pktDate(),
    extra: { days?: string[] | null; citySlug?: string | null; cinemaCount?: number } = {},
  ) {
    return render(
      wrap(
        <CityProgramme
          citySlug={extra.citySlug === undefined ? "lahore" : extra.citySlug}
          cityName="Lahore"
          serverDate={serverDate}
          movies={movies}
          days={extra.days ?? null}
          cinemaCount={extra.cinemaCount ?? 2}
          header={<h1>Now showing in Lahore</h1>}
        />,
      ),
    );
  }
  const gridTitles = (c: HTMLElement) =>
    [...c.querySelectorAll("[data-grid] > li a > span:nth-child(2)")].map((e) => e.textContent);
  // The Filters dialog (the date picker is a dialog.sheet too).
  const sheet = () =>
    [...document.querySelectorAll("dialog.sheet")].find(
      (d) => d.querySelector("h2")?.textContent === "Filters",
    ) as HTMLDialogElement;
  const activeChips = () =>
    within(screen.getByRole("group", { name: "Active filters" }))
      .getAllByRole("button")
      .map((b) => b.textContent);

  it("Filters opens the sheet; a choice updates the URL; it comes back as a removable chip", () => {
    const { container } = show(SAMPLE);
    expect(gridTitles(container)).toHaveLength(3);
    expect(screen.queryByRole("group", { name: "Active filters" })).toBeNull();
    expect(screen.queryByLabelText("Format", { selector: "select" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Filters" }));
    expect(sheet().hasAttribute("open")).toBe(true);
    const format = within(sheet()).getByRole("group", { name: "Format" });
    fireEvent.click(within(format).getByRole("checkbox", { name: "3D, 1 movie" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/lahore?format=3D");
    cleanup();
    const again = show(SAMPLE); // the router re-renders with the new URL
    expect(gridTitles(again.container)).toEqual(["Hexed"]);
    expect(screen.getByText("1 of 3 movies match")).toBeTruthy();
    expect(screen.getByRole("button", { name: "Filters, 1 active" })).toBeTruthy();
    expect(activeChips()).toEqual(["3D", "Clear all"]);
    fireEvent.click(screen.getByRole("button", { name: "Remove 3D" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/lahore");
  });

  it("the button at the foot says how many movies are left, closes, and returns focus", () => {
    show(SAMPLE);
    const button = screen.getByRole("button", { name: "Filters" });
    fireEvent.click(button);
    expect(sheet().hasAttribute("open")).toBe(true);
    fireEvent.click(within(sheet()).getByRole("button", { name: "Show 3 movies" }));
    expect(sheet().hasAttribute("open")).toBe(false);
    expect(document.activeElement).toBe(button);
    fireEvent.click(button);
    fireEvent.click(within(sheet()).getByRole("button", { name: "Close" }));
    expect(sheet().hasAttribute("open")).toBe(false);
    expect(document.activeElement).toBe(button);
  });

  it("sort is in the sheet and the URL; the default (most cinemas) leaves it out", () => {
    nav.search = "sort=az";
    const { container } = show(SAMPLE);
    expect(gridTitles(container)).toEqual(["Hexed", "Resident Evil", "Sanjog"]);
    expect(activeChips()).toEqual(["A–Z", "Clear all"]);
    fireEvent.click(screen.getByRole("button", { name: "Filters, 1 active" }));
    const sort = within(sheet()).getByRole("group", { name: "Sort" });
    expect((within(sort).getByRole("radio", { name: "A–Z" }) as HTMLInputElement).checked).toBe(
      true,
    );
    fireEvent.click(within(sort).getByRole("radio", { name: "Most cinemas" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/lahore");
  });

  it("no genre buttons on the toolbar; several genres at once in the card, each a chip", () => {
    const g = (genres: string[], languages = ["ur"]) => ({ genres, languages });
    const list = [
      movie(1, g(["horror"])),
      movie(2, g(["horror", "action"])),
      movie(3, g(["comedy"], ["pa"])),
      movie(4, g(["drama"])),
    ];
    const { container } = show(list);
    const toolbar = container.querySelector(".city-filters") as HTMLElement;
    expect(
      within(toolbar)
        .getAllByRole("button")
        .map((b) => b.textContent),
    ).toEqual(["Filters"]);

    fireEvent.click(screen.getByRole("button", { name: "Filters" }));
    const box = (name: string) =>
      within(sheet()).getByRole("checkbox", { name }) as HTMLInputElement;
    fireEvent.click(box("Horror, 2 movies"));
    fireEvent.click(box("Comedy, 1 movie"));
    expect(nav.replace).toHaveBeenLastCalledWith("/lahore?genre=horror%2Ccomedy");
    // Drawn at once, before the address has changed.
    expect(box("Horror, 2 movies").checked).toBe(true);
    expect(box("Comedy, 1 movie").checked).toBe(true);
    expect(gridTitles(container)).toEqual(["Film 01", "Film 02", "Film 03"]);
    expect(within(sheet()).getByRole("button", { name: "Show 3 movies" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Filters, 2 active" })).toBeTruthy();
    expect(activeChips()).toEqual(["Horror", "Comedy", "Clear all"]);

    // Punjabi leaves one comedy: the genres with none are switched off, the chosen ones stay.
    fireEvent.click(box("Punjabi, 1 movie"));
    expect(box("Drama, 0 movies").getAttribute("aria-disabled")).toBe("true");
    expect(box("Horror, 0 movies").getAttribute("aria-disabled")).toBeNull();
    nav.replace.mockClear();
    fireEvent.click(box("Drama, 0 movies"));
    expect(nav.replace).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole("button", { name: "Remove Horror" }));
    expect(activeChips()).toEqual(["Comedy", "Punjabi", "Clear all"]);
    fireEvent.click(within(sheet()).getByRole("button", { name: "Clear all" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/lahore");
    expect(screen.queryByRole("group", { name: "Active filters" })).toBeNull();
  });

  it("no match → a message and Clear filters, not an empty grid", () => {
    nav.search = "genre=horror&lang=pa";
    show(SAMPLE);
    expect(screen.getByText("No movies match these filters.")).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/lahore");
  });

  it("12 grid posters, then 18 more per Show more; the grid lists every movie", () => {
    const many = Array.from({ length: 40 }, (_, i) => movie(i + 1));
    const { container } = show(many);
    const cards = () => container.querySelectorAll("[data-grid] > li").length;
    expect(cards()).toBe(12); // the featured movie included: the grid is the full list
    fireEvent.click(screen.getByRole("button", { name: "Show more (28 more)" }));
    expect(cards()).toBe(30);
    fireEvent.click(screen.getByRole("button", { name: "Show more (10 more)" }));
    expect(cards()).toBe(40);
    expect(screen.queryByRole("button", { name: /Show more/ })).toBeNull();
  });

  it("with a filter or another sort, the grid shows every match", () => {
    nav.search = "sort=az";
    const { container } = show(withPosters(14));
    expect(gridTitles(container)).toHaveLength(12);
    cleanup();
    nav.search = "sort=az";
    show(withPosters(8));
    expect(document.querySelectorAll("[data-grid] > li")).toHaveLength(8);
  });

  it("the grid's first poster is the LCP one", () => {
    images();
    const { container } = show(withPosters(3));
    const imgs = [...container.querySelectorAll("[data-grid] img")];
    expect(imgs.map((i) => i.getAttribute("fetchpriority"))).toEqual(["high", null, null]);
  });

  it("a full day stays within 18 posters and backdrops before Show more", () => {
    images();
    const { container } = show(withPosters(20, [1, 2, 3]));
    expect(gridTitles(container)).toHaveLength(12);
    // A blurred copy is the same file as its poster: one request.
    const urls = new Set([...container.querySelectorAll("img")].map((i) => i.getAttribute("src")));
    expect(urls.size).toBeLessThanOrEqual(18);
  });

  it("without the days list: Today and Tomorrow, then the calendar; no midnight line", async () => {
    const today = pktDate();
    show(SAMPLE, today);
    const buttons = within(screen.getByRole("navigation", { name: "Date" })).getAllByRole("button");
    expect(buttons).toHaveLength(3);
    expect(buttons[2]?.getAttribute("aria-label")).toBe("More dates"); // an icon
    expect(buttons[2]?.textContent).toBe("");
    expect(buttons.slice(0, 2).map((b) => b.querySelector("span")?.textContent)).toEqual([
      "Today",
      "Tomorrow",
    ]);
    // The list reaches the second week and marks nothing: the dates with shows are unknown.
    fireEvent.click(screen.getByRole("button", { name: "More dates" }));
    const every = within(screen.getByRole("list", { name: "Every date" })).getAllByRole("button");
    expect(every).toHaveLength(15);
    expect(every.some((b) => b.textContent?.includes("no shows listed yet"))).toBe(false);
    fireEvent.click(screen.getByRole("button", { name: "Close" }));
    expect(screen.queryByText(/listed under the next day/)).toBeNull();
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

  it("with the days list: only Today and Tomorrow; the calendar's dialog reaches every day", () => {
    const today = pktDate();
    const d = (n: number) => addDays(today, n);
    show(SAMPLE, today, { days: [today, d(4)] });
    const strip = within(screen.getByRole("navigation", { name: "Date" }));
    const choose = strip.getByRole("button", { name: "More dates" });
    const picker = () => screen.getByText("Choose a date").closest("dialog") as HTMLDialogElement;
    expect(strip.getAllByRole("button")).toHaveLength(3); // Today, Tomorrow, the calendar
    expect(choose.getAttribute("aria-haspopup")).toBe("dialog");
    expect(picker().hasAttribute("open")).toBe(false);
    fireEvent.click(choose);
    expect(picker().hasAttribute("open")).toBe(true);
    const every = within(screen.getByRole("list", { name: "Every date" })).getAllByRole("button");
    expect(every).toHaveLength(15); // today to today + 14
    expect(every[0]?.textContent).toBe("Today");
    expect(every[1]?.textContent).toBe("Tomorrowno shows listed yet");
    expect(every[4]?.textContent).not.toContain("no shows listed yet");
    // Picking a date chooses it, closes the dialog and returns focus to the calendar.
    fireEvent.click(every[2] as HTMLElement);
    expect(nav.replace).toHaveBeenLastCalledWith(`/lahore?date=${d(2)}`);
    expect(picker().hasAttribute("open")).toBe(false);
    expect(document.activeElement).toBe(choose);
    // Escape (the dialog's cancel) closes it and returns to the button.
    fireEvent.click(choose);
    fireEvent(picker(), new Event("cancel", { cancelable: true }));
    expect(picker().hasAttribute("open")).toBe(false);
    expect(document.activeElement).toBe(choose);
  });

  it("days with shows later stay out of the strip; the calendar reaches them, up to today + 14", () => {
    const today = pktDate();
    const d = (n: number) => addDays(today, n);
    show(SAMPLE, today, { days: [today, d(1), d(7), d(8), d(14)] });
    const strip = within(screen.getByRole("navigation", { name: "Date" }));
    // Today, Tomorrow, the calendar: + 7, + 8 and + 14 stay out of the row.
    expect(strip.getAllByRole("button")).toHaveLength(3);
    fireEvent.click(strip.getByRole("button", { name: "More dates" }));
    const every = within(screen.getByRole("list", { name: "Every date" })).getAllByRole("button");
    expect(every[14]?.textContent).not.toContain("no shows listed yet");
    fireEvent.click(every[14] as HTMLElement);
    expect(nav.replace).toHaveBeenLastCalledWith(`/lahore?date=${d(14)}`);
    cleanup();
    // The chosen later day shows in the strip, pressed, after Today and Tomorrow.
    nav.search = `date=${d(14)}`;
    show(SAMPLE, today, { days: [today, d(1), d(7), d(8), d(14)] });
    const row = within(screen.getByRole("navigation", { name: "Date" })).getAllByRole("button");
    expect(row).toHaveLength(4);
    expect(row[2]?.getAttribute("aria-pressed")).toBe("true");
  });

  it("a chosen day with no shows: the message and Back to today; the day stays in the strip", async () => {
    const today = pktDate();
    const d2 = addDays(today, 2);
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(Response.json({ data: [], meta: {} }))),
    );
    nav.search = `date=${d2}`;
    show(SAMPLE, today, { days: [today] });
    await screen.findByText(/^No showtimes are listed for .+ yet\./);
    const strip = within(screen.getByRole("navigation", { name: "Date" }));
    expect(strip.getAllByRole("button")).toHaveLength(4); // Today, Tomorrow, the chosen day, Choose
    fireEvent.click(screen.getByRole("button", { name: "Back to today" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/lahore");
  });

  it("one link to the scope's cinemas, on the chosen day; no cinema list on the page", async () => {
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(Response.json({ data: SAMPLE, meta: {} }))),
    );
    show(SAMPLE);
    const link = screen.getByRole("link", { name: "All 2 cinemas" });
    expect(link.getAttribute("href")).toBe("/cinemas?city=lahore");
    expect(screen.queryByRole("region", { name: "Cinemas" })).toBeNull();
    cleanup();
    const tomorrow = addDays(pktDate(), 1);
    nav.path = "/";
    nav.search = `date=${tomorrow}`;
    show(SAMPLE, pktDate(), { citySlug: null, cinemaCount: 1 });
    expect((await screen.findByRole("link", { name: "All 1 cinema" })).getAttribute("href")).toBe(
      `/cinemas?date=${tomorrow}`,
    );
    cleanup();
    show(SAMPLE, pktDate(), { cinemaCount: 0 });
    expect(screen.queryByRole("link", { name: /^All \d/ })).toBeNull();
  });

  it("card: two chips (top genre, cinemas) and New; no certificate, formats or score", () => {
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
    expect(misc).toMatch(/Misc(Drama, 1 cinema)$/); // after the poster's placeholder
    const card = within(grid).getByRole("link", { name: /^Fresh/ });
    // The hover line (runtime, language) is for mouse users only, hidden from the link's name.
    const hover = card.querySelector(".movie-card-hover");
    expect(hover?.getAttribute("aria-hidden")).toBe("true");
    expect(hover?.textContent).toMatch(/^2h 10m/);
    hover?.remove();
    expect(card.textContent).toMatch(/NewFreshAction, 3 cinemas$/);
    expect(within(grid).getByRole("link", { name: /^Old/ }).textContent).not.toContain("New");
  });
});

describe("CityView (server) and the heading", () => {
  const lahore = CITIES[0];
  if (!lahore) throw new Error("no cities");
  const CINEMA = {
    chain: "cinepax",
    city: "lahore",
    address: "Lahore",
    facilities: [],
    seatsEnabled: false,
    health: { status: "ok" },
  };

  function api(handler: (url: string) => Response | Error) {
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    const fetchMock = vi.fn((url: string) => {
      const r = handler(url);
      return r instanceof Error ? Promise.reject(r) : Promise.resolve(r);
    });
    vi.stubGlobal("fetch", fetchMock);
    return fetchMock;
  }

  it("renders the rows: Now showing, the themed rows that add movies, and the cinemas", async () => {
    const today = pktDate();
    // Four at more cinemas push Sanjog past the six always on screen.
    const drama = { languages: ["en"], cinemaIds: ["cinepax-packages-mall", "x"] };
    const LIST = [...SAMPLE, movie(4, drama), movie(5, drama), movie(6, drama), movie(7, drama)];
    const fetchMock = api((url) =>
      url.includes("/showtimes")
        ? Response.json({
            data: {
              // The same answer serves /cinemas/:id/showtimes.
              movies: [
                {
                  movie: { id: "h", title: "Hexed" },
                  showtimes: [
                    {
                      startsAt: `${addDays(today, 1)}T14:30:00.000Z`,
                      format: "3D",
                      language: "ur",
                      status: "active",
                    },
                  ],
                },
              ],
              cinemas: [
                {
                  cinema: { id: "cinepax-packages-mall", name: "Cinepax", city: "lahore" },
                  showtimes: [
                    { id: "s", startsAt: `${addDays(today, 1)}T14:30:00.000Z`, format: "3D" },
                  ],
                },
              ],
            },
            meta: { generatedAt: "x" },
          })
        : url.includes("/movies")
          ? Response.json({ data: LIST, meta: { generatedAt: "2026-11-30T14:00:00Z" } })
          : Response.json({
              data: [
                { ...CINEMA, id: "cinepax-packages-mall", name: "Cinepax" },
                { ...CINEMA, id: "other", name: "Other" },
              ],
              meta: { generatedAt: "2026-11-30T14:00:00Z", dataAsOf: "2026-11-30T14:08:00Z" },
            }),
    );
    render(wrap(await CityView({ city: lahore, heading: "Now showing in Lahore" })));
    expect(screen.getByRole("heading", { level: 1, name: "Now showing in Lahore" })).toBeTruthy();
    // One of the two cinemas shows something today.
    expect(document.querySelector(".locbar-line")?.textContent).toBe(
      "7 movies at 1 cinema today · Updated 7:08 PM PKT",
    );
    // Now showing: every movie, then the full list on /movies.
    const now = screen.getByRole("region", { name: "Now showing" });
    expect(
      within(now)
        .getAllByRole("listitem")
        .map((li) => li.dataset.slug),
    ).toHaveLength(7);
    expect(within(now).getByRole("link", { name: "See all movies" }).getAttribute("href")).toBe(
      "/movies?city=lahore",
    );
    // Sanjog, in Punjabi, is beyond the first six. Horror only repeats what is on screen, and
    // Action has none: both are left out.
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Film 04", // the featured movie's title
      "All of Lahore's showtimes, in one place",
      "In Urdu and Punjabi",
      "Find the screen closest to you",
      `Cinemas · ${formatPktDay(today, en)}`,
    ]);
    // The hero's next show is the movie's real one.
    const hero = screen.getByRole("region", { name: "Featured movies" });
    expect(hero.textContent).toContain(
      `Next show · ${formatPktDay(addDays(today, 1), en)}7:30 PMCinepaxLahore3D`,
    );
    expect(fetchMock).toHaveBeenCalledWith(
      `https://api.example.test/api/v1/movies/film-4/showtimes?city=lahore&date=${today}`,
      { next: { revalidate: 300 } },
    );
    // Each row's button opens its full list.
    expect(screen.getByRole("link", { name: /^All Urdu and Punjabi/ }).getAttribute("href")).toBe(
      "/movies?city=lahore&lang=ur,pa",
    );
    const local = screen.getByRole("region", { name: "In Urdu and Punjabi" });
    expect(
      within(local)
        .getAllByRole("listitem")
        .map((li) => li.dataset.slug),
    ).toEqual(["film-2", "film-1"]); // tied on cinemas: A–Z (Hexed, Sanjog)
    // The cinemas with shows today and their times; then all of them on /cinemas.
    const cinemas = screen.getByRole("region", { name: /^Cinemas · / });
    const cards = within(cinemas).getAllByRole("link");
    expect(cards.map((a) => a.getAttribute("href"))).toEqual([
      "/cinemas?city=lahore",
      "/cinemas/cinepax-packages-mall",
    ]);
    expect(cards[0]?.textContent).toBe("All 2 cinemas");
    expect(within(cinemas).getByRole("listitem").textContent).toBe(
      "CinepaxLahoreHexed 3D · Urdu7:30 PM",
    );
    expect(fetchMock).toHaveBeenCalledWith(
      `https://api.example.test/api/v1/cinemas/cinepax-packages-mall/showtimes?date=${today}`,
      { next: { revalidate: 900 } },
    );
    // No day strip or filters here: those are on /movies.
    expect(screen.queryByRole("navigation", { name: "Date" })).toBeNull();
    expect(screen.queryByRole("button", { name: /Filters/ })).toBeNull();
    // The PKT date is in the URL: each day has its own cache entry (the midnight fix).
    expect(fetchMock).toHaveBeenCalledWith(
      `https://api.example.test/api/v1/movies?city=lahore&date=${today}`,
      { next: { revalidate: 300 } },
    );
    expect(fetchMock.mock.calls.some((c) => String(c[0]).includes("/days"))).toBe(false);
  });

  it("API down → a message; empty city → a message and tomorrow's movies", async () => {
    api(() => new Error("down"));
    render(wrap(await CityView({ city: lahore, heading: "x" })));
    expect(screen.getByText(/Showtimes are not available right now/)).toBeTruthy();
    cleanup();
    api(() => Response.json({ data: [], meta: { generatedAt: "2026-11-30T14:00:00Z" } }));
    render(wrap(await CityView({ city: lahore, heading: "x" })));
    expect(screen.getByText(/^No more shows today in Lahore\./)).toBeTruthy();
    expect(screen.getByRole("link", { name: "See tomorrow's movies" }).getAttribute("href")).toBe(
      `/movies?city=lahore&date=${addDays(pktDate(), 1)}`,
    );
  });

  it("late evening, nothing left today: the page shows tomorrow, featured movie included", async () => {
    const tomorrow = addDays(pktDate(), 1);
    const fetchMock = api((url) =>
      url.includes("/showtimes")
        ? new Error("down") // the hero still opens, with less on its card
        : url.includes(`/movies?city=lahore&date=${tomorrow}`)
          ? Response.json({ data: SAMPLE, meta: { generatedAt: "x" } })
          : Response.json({ data: [], meta: { generatedAt: "x" } }),
    );
    render(wrap(await CityView({ city: lahore, heading: "x" })));
    expect(
      screen.getByText("No more shows today in Lahore, so these are tomorrow's."),
    ).toBeTruthy();
    expect(screen.getAllByText("Sanjog").length).toBeGreaterThan(0);
    const hero = within(screen.getByRole("region", { name: "Featured movies" }));
    expect(hero.getByText("Showing tomorrow")).toBeTruthy();
    expect(hero.getByRole("link", { name: /^Showtimes/ }).getAttribute("href")).toBe(
      `/movies/film-2?city=lahore&date=${tomorrow}#showtimes`,
    );
    expect(fetchMock.mock.calls.map((c) => c[0]).filter((u) => u.includes("/movies?"))).toEqual([
      `https://api.example.test/api/v1/movies?city=lahore&date=${pktDate()}`,
      `https://api.example.test/api/v1/movies?city=lahore&date=${tomorrow}`,
    ]);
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

  it("the heading has no control of its own (the city is the nav's)", () => {
    render(<LocationBar msg={en} heading="Now showing in all cities" when="today" />);
    const bar = screen.getByRole("banner");
    expect(within(bar).queryAllByRole("button")).toEqual([]);
    expect(within(bar).queryAllByRole("link")).toEqual([]);
    expect(bar.querySelector("p")).toBeNull(); // nothing to say: no line
  });

  it("the heading's line: movies at cinemas (and cities on All cities), then the update time", () => {
    const asOf = "2026-11-30T14:08:00Z";
    render(
      <LocationBar
        msg={en}
        heading="Now showing"
        asOf={asOf}
        movieCount={22}
        cinemaCount={24}
        cityCount={9}
        when="today"
      />,
    );
    expect(document.querySelector(".locbar-line")?.textContent).toBe(
      "22 movies at 24 cinemas in 9 cities today · Updated 7:08 PM PKT",
    );
    cleanup();
    render(
      <LocationBar msg={en} heading="Lahore" movieCount={3} cinemaCount={1} when="tomorrow" />,
    );
    expect(document.querySelector(".locbar-line")?.textContent).toBe(
      "3 movies at 1 cinema tomorrow",
    );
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

  const programme = (movies: MovieListItem[]) =>
    wrap(
      <CityProgramme
        citySlug="lahore"
        cityName="Lahore"
        serverDate={SERVER_DAY}
        movies={movies}
        days={null}
        cinemaCount={0}
        header={null}
      />,
    );

  it("same day: shows the server's list and makes no request", async () => {
    at(new Date("2026-11-30T23:50:00+05:00"));
    const fetchMock = browserApi(() => envelope([]));
    await act(async () => {
      render(programme([]));
    });
    expect(screen.getByText(/^No more shows today in Lahore/)).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("after midnight: loads the new day by its date and replaces the empty list", async () => {
    at(AFTER_MIDNIGHT);
    const fetchMock = browserApi(() => envelope(SAMPLE));
    await act(async () => {
      render(programme([]));
    });
    expect((await screen.findAllByText("Hexed")).length).toBeGreaterThan(0);
    expect(fetchMock).toHaveBeenCalledTimes(1);
    expect(String(fetchMock.mock.calls[0]?.[0])).toBe("/api/v1/movies?city=lahore&date=2026-12-01");
  });

  it("a device clock that is days off keeps the server's list", async () => {
    at(new Date("2026-12-05T12:00:00+05:00"));
    const fetchMock = browserApi(() => envelope([]));
    await act(async () => {
      render(programme(SAMPLE));
    });
    expect(screen.getAllByText("Sanjog").length).toBeGreaterThan(0);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("if the new day cannot be loaded, the server's list stays", async () => {
    at(AFTER_MIDNIGHT);
    browserApi(() => new Error("offline"));
    await act(async () => {
      render(programme(SAMPLE));
    });
    expect((await screen.findAllByText("Sanjog")).length).toBeGreaterThan(0);
  });
});

describe("/movies (owner, 2026-12-17)", () => {
  const envelope = (data: unknown) => Response.json({ data, meta: { generatedAt: "x" } });

  const browser = async () => {
    const { MoviesBrowser } = await import("../src/components/MoviesBrowser");
    const today = pktDate();
    return wrap(
      <MoviesBrowser movies={SAMPLE} serverDate={today} serverToday={today} days={null} />,
    );
  };

  it("all cities: the server's list with the toolbar, no featured movie, no request", async () => {
    nav.path = "/movies";
    const fetchMock = vi.fn(() => Promise.resolve(envelope([])));
    vi.stubGlobal("fetch", fetchMock);
    const ui = await browser();
    await act(async () => {
      render(ui);
    });
    expect(screen.getByRole("heading", { level: 1, name: "Movies" })).toBeTruthy();
    expect(screen.getAllByText("Resident Evil").length).toBeGreaterThan(0);
    expect(screen.getByRole("button", { name: "Filters" })).toBeTruthy();
    expect(screen.getByRole("button", { name: "Today" })).toBeTruthy();
    expect(document.querySelector(".hero")).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("?city=: that city's list and days load in the browser", async () => {
    nav.path = "/movies";
    nav.search = "city=lahore";
    const lahore = [movie(9, { title: "Only In Lahore" })];
    const fetchMock = vi.fn((url: string) =>
      Promise.resolve(envelope(url.includes("/days") ? [] : lahore)),
    );
    vi.stubGlobal("fetch", fetchMock);
    const ui = await browser();
    await act(async () => {
      render(ui);
    });
    expect(screen.getByRole("heading", { level: 1, name: "Movies in Lahore" })).toBeTruthy();
    expect((await screen.findAllByText("Only In Lahore")).length).toBeGreaterThan(0);
    expect(screen.queryByText("Resident Evil")).toBeNull();
    const urls = fetchMock.mock.calls.map((c) => String(c[0]));
    expect(urls).toContain(`/api/v1/movies?city=lahore&date=${pktDate()}`);
    expect(urls).toContain("/api/v1/days?city=lahore");
  });

  it("posters past Show more: one button, their links already in the page", async () => {
    nav.path = "/movies";
    const { MoviesBrowser } = await import("../src/components/MoviesBrowser");
    const today = pktDate();
    const many = Array.from({ length: 15 }, (_, i) => movie(i + 1));
    render(
      wrap(<MoviesBrowser movies={many} serverDate={today} serverToday={today} days={null} />),
    );
    const cards = () => [...document.querySelectorAll("[data-grid] > li")];
    const waiting = () => cards().filter((li) => li.classList.contains("movie-later"));
    expect(cards()).toHaveLength(15);
    expect(waiting()).toHaveLength(3);
    expect(waiting().every((li) => li.querySelector('a[href^="/movies/film-"]'))).toBe(true);
    expect(document.querySelector("details")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Show more (3 more)" }));
    expect(waiting()).toHaveLength(0);
    expect(screen.queryByRole("button", { name: /^Show more/ })).toBeNull();
  });

  it("movies that start tomorrow: a row of posters, under today's full list only", async () => {
    nav.path = "/movies";
    const today = pktDate();
    const tomorrow = addDays(today, 1);
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) =>
        Promise.resolve(
          envelope(
            url.includes("/days")
              ? []
              : url.includes(tomorrow)
                ? [SAMPLE[0], movie(9, { title: "Clayface" })]
                : SAMPLE,
          ),
        ),
      ),
    );
    const { default: Page } = await import("../src/app/[locale]/movies/page");
    const at = async (search: string, locale = "en") => {
      cleanup();
      nav.search = search;
      const ui = await Page({
        params: Promise.resolve({ locale }),
        searchParams: Promise.resolve({}),
      });
      await act(async () => void render(wrap(ui)));
    };
    const title = `More movies on ${formatPktDay(tomorrow, en).replaceAll(" ", "\u00a0")}`;
    await at("");
    const row = screen.getByRole("region", { name: title });
    const cards = within(row).getAllByRole("listitem");
    expect(cards.map((li) => li.dataset.slug)).toEqual(["film-9"]); // Sanjog is on today
    expect(cards[0]!.querySelector(".movie-card-poster")).toBeTruthy();
    expect(
      within(row)
        .getAllByRole("link")
        .map((a) => a.getAttribute("href")),
    ).toEqual([`/movies?date=${tomorrow}`, "/movies/film-9"]);
    for (const search of [`date=${tomorrow}`, "genre=horror", "city=lahore"]) {
      await at(search);
      expect(screen.queryByRole("region", { name: title }), search).toBeNull();
    }
  });

  it("is ISR with one canonical", async () => {
    const page = await import("../src/app/[locale]/movies/page");
    expect(page.revalidate).toBe(300);
    const props = { params: Promise.resolve({ locale: "en" }), searchParams: Promise.resolve({}) };
    expect((await page.generateMetadata(props)).alternates?.canonical).toBe("/movies");
  });
});

describe("home rows (design.md M19)", () => {
  it("Now showing: most cinemas first, at most 12", async () => {
    const { nowShowing, NOW_SHOWING_MAX } = await import("../src/features/movies/rows");
    const many = Array.from({ length: 20 }, (_, i) =>
      movie(i + 1, { cinemaIds: Array.from({ length: (i % 5) + 1 }, (_, j) => `c${j}`) }),
    );
    const shown = nowShowing(many);
    expect(shown).toHaveLength(NOW_SHOWING_MAX);
    expect(shown[0]?.cinemaIds).toHaveLength(5);
  });

  it("themed rows: Urdu or Punjabi, horror, action; a movie can be in two; none that only repeats", async () => {
    const { themeRows } = await import("../src/features/movies/rows");
    // Six bigger films hold the places that are on screen at every width.
    const big = Array.from({ length: 6 }, (_, i) =>
      movie(i + 10, { languages: ["en"], cinemaIds: ["a", "b", "c"] }),
    );
    const rows = [
      movie(1, { languages: ["ur"], genres: ["action"] }),
      movie(2, { languages: ["pa"], genres: ["comedy"] }),
      movie(3, { languages: ["en"], genres: ["horror", "action"], cinemaIds: ["a", "b"] }),
      movie(4, { languages: ["en"], genres: ["drama"] }),
    ];
    expect(themeRows(rows)).toEqual([]); // all four are already under Now showing
    expect(themeRows([...big, ...rows]).map((r) => [r.key, r.movies.map((m) => m.slug)])).toEqual([
      ["urdu-punjabi", ["film-1", "film-2"]],
      ["horror", ["film-3"]],
      ["action", ["film-3", "film-1"]],
    ]);
    expect(themeRows([movie(4, { languages: ["en"], genres: ["drama"] })])).toEqual([]);
  });

  it("cinema tickets: most movies that day first, then A–Z; at most 6; none without shows", async () => {
    const { topCinemas } = await import("../src/features/movies/rows");
    const c = (id: string, name: string) =>
      ({ id, name, chain: "x", city: "lahore", address: "" }) as never;
    const cinemas = ["a", "b", "c", "d", "e", "f"].map((id) => c(id, id.toUpperCase()));
    const list = [
      movie(1, { cinemaIds: ["b", "c", "d", "e", "f"] }),
      movie(2, { cinemaIds: ["c"] }),
      movie(3, { cinemaIds: ["f"] }),
    ];
    expect(topCinemas(cinemas, list).map((x) => [x.cinema.id, x.count])).toEqual([
      ["c", 2],
      ["f", 2],
      ["b", 1],
      ["d", 1],
      ["e", 1],
    ]);
    // Never more than six: the rest are on /cinemas.
    const many = Array.from({ length: 9 }, (_, i) => c(`x${i}`, `X${i}`));
    const everywhere = [
      movie(1, { cinemaIds: many.map((m) => (m as unknown as { id: string }).id) }),
    ];
    expect(topCinemas(many, everywhere)).toHaveLength(6);
    expect(topCinemas(cinemas, null)).toEqual([]);
    // All cities: each city's first cinema before any city's second.
    const inCity = (id: string, city: string) => ({ ...(c(id, id) as object), city }) as never;
    const spread = [inCity("l1", "lahore"), inCity("l2", "lahore"), inCity("k1", "karachi")];
    const shows = [
      movie(1, { cinemaIds: ["l1", "l2", "k1"] }),
      movie(2, { cinemaIds: ["l1", "l2"] }),
    ];
    expect(topCinemas(spread, shows, true).map((x) => x.cinema.id)).toEqual(["l1", "k1", "l2"]);
    expect(topCinemas(spread, shows).map((x) => x.cinema.id)).toEqual(["l1", "l2", "k1"]);
    // As many movies each: the city with more cinemas first, not A–Z.
    const tied = [inCity("a", "gujrat"), inCity("y", "karachi"), inCity("z", "karachi")];
    const one = [movie(1, { cinemaIds: ["a", "y", "z"] })];
    expect(topCinemas(tied, one, true).map((x) => x.cinema.id)).toEqual(["y", "a", "z"]);
  });
});
