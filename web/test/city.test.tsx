import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** P3-06 and UI redesign PR 4: city list, sort and filters, day pills, grid (12 + "Show
 * more"), cinemas, genre tiles, rail, the city view (plan §9.3, §11.3.4; ui.md §3). */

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
const { ChangeCity, SavedCityNote, CHOOSE_CITY_EVENT } =
  await import("../src/components/ChangeCity");
const { LocationProvider } = await import("../src/features/location/LocationProvider");
const { STORAGE_KEY } = await import("../src/features/location/storage");
const filters = await import("../src/features/movies/filters");
const { CityProgramme } = await import("../src/components/CityMovies");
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

  function show(movies: MovieListItem[] | null, serverDate = pktDate()) {
    return render(
      wrap(
        <CityProgramme
          renderedAt={Date.now()}
          citySlug="lahore"
          cityName="Lahore"
          serverDate={serverDate}
          movies={movies}
          cinemas={CINEMAS}
        />,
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

  it("12 grid posters after the hero's 3, then 18 more per Show more", () => {
    const many = Array.from({ length: 40 }, (_, i) => movie(i + 1));
    const { container } = show(many);
    const cards = () => container.querySelectorAll("[data-grid] > li").length;
    expect(cards()).toBe(12); // 37 left after the hero's 3
    fireEvent.click(screen.getByRole("button", { name: "Show more (25 more)" }));
    expect(cards()).toBe(30);
    fireEvent.click(screen.getByRole("button", { name: "Show more (7 more)" }));
    expect(cards()).toBe(37);
    expect(screen.queryByRole("button", { name: /Show more/ })).toBeNull();
  });

  const withPosters = (n: number) =>
    Array.from({ length: n }, (_, i) =>
      movie(i + 1, {
        cinemaIds: Array.from({ length: n - i }, (_, k) => `c${k}`), // film 1 at the most cinemas
        poster: {
          key: `movies/${(i + 1).toString(16).padStart(24, "0")}/poster-0000000${i}`,
          width: 780,
          height: 1170,
        },
      }),
    );

  it("hero: the day's top 3 at w342 only, slide 1 high priority; the grid loads lazily", () => {
    vi.stubEnv("NEXT_PUBLIC_IMAGE_BASE", "https://img.example.test/img");
    vi.stubEnv("NEXT_PUBLIC_IMAGES_ENABLED", "true");
    const { container } = show(withPosters(8));
    const hero = screen.getByRole("region", { name: "Featured movies" });
    const slides = within(hero).getAllByRole("group");
    expect(slides.map((s) => s.getAttribute("aria-label"))).toEqual([
      "1 of 3: Film 01",
      "2 of 3: Film 02",
      "3 of 3: Film 03",
    ]);
    const posters = [...hero.querySelectorAll('img[alt^="Poster:"]')];
    for (const img of posters) expect(img.getAttribute("srcset")).toMatch(/^\S+-w342\.webp 342w$/);
    expect(posters.map((i) => i.getAttribute("fetchpriority"))).toEqual(["high", null, null]);
    expect(posters.map((i) => i.getAttribute("loading"))).toEqual(["eager", "lazy", "lazy"]);
    // The backdrop is the same w342 file, so it costs no request of its own.
    const backdrop = hero.querySelector('img[alt=""]');
    expect(backdrop?.getAttribute("src")).toBe(posters[0]?.getAttribute("src"));

    // A small day (8 movies): the grid lists every movie, hero ones included.
    expect(gridTitles(container)).toHaveLength(8);
    const grid = [...container.querySelectorAll("[data-grid] img")];
    for (const img of grid) {
      expect(img.getAttribute("srcset")).toMatch(/-w185\.webp 185w, .*-w342\.webp 342w$/);
      expect(img.getAttribute("loading")).toBe("lazy");
    }
    expect(container.querySelectorAll('img[fetchpriority="high"]')).toHaveLength(1);
    // Showtimes goes to this city's showtimes on the movie page.
    expect(
      within(slides[0] as HTMLElement)
        .getByRole("link", { name: "Showtimes: Film 01" })
        .getAttribute("href"),
    ).toBe("/movies/film-1?city=lahore#showtimes");
  });

  it("a full day: the grid skips the hero's 3 and the page stays within 18 posters", () => {
    vi.stubEnv("NEXT_PUBLIC_IMAGE_BASE", "https://img.example.test/img");
    vi.stubEnv("NEXT_PUBLIC_IMAGES_ENABLED", "true");
    const { container } = show(withPosters(20));
    expect(gridTitles(container)[0]).toBe("Film 04");
    expect(gridTitles(container)).toHaveLength(12);
    expect(container.querySelectorAll('img[alt^="Poster:"]').length).toBeLessThanOrEqual(18);
  });

  it("a small day stays within 18 posters too (the rail gives up posters)", () => {
    vi.stubEnv("NEXT_PUBLIC_IMAGE_BASE", "https://img.example.test/img");
    vi.stubEnv("NEXT_PUBLIC_IMAGES_ENABLED", "true");
    const { container } = show(withPosters(14));
    expect(gridTitles(container)).toHaveLength(12); // first page of all 14
    expect(container.querySelectorAll('img[alt^="Poster:"]').length).toBeLessThanOrEqual(18);
  });

  it("with a filter or another sort, the grid shows every match, hero movies included", () => {
    nav.search = "sort=az";
    const { container } = show(withPosters(8));
    expect(gridTitles(container)).toHaveLength(8);
  });

  it("no hero for a day with fewer than 4 movies: the grid's first poster is the LCP one", () => {
    vi.stubEnv("NEXT_PUBLIC_IMAGE_BASE", "https://img.example.test/img");
    vi.stubEnv("NEXT_PUBLIC_IMAGES_ENABLED", "true");
    const { container } = show(withPosters(3));
    expect(screen.queryByRole("region", { name: "Featured movies" })).toBeNull();
    const imgs = [...container.querySelectorAll("[data-grid] img")];
    expect(imgs.map((i) => i.getAttribute("fetchpriority"))).toEqual(["high", null, null]);
    expect(imgs.map((i) => i.getAttribute("loading"))).toEqual(["eager", "eager", "lazy"]);
  });

  it("Previous and Next scroll by one slide; the counter follows the scroll", () => {
    show(withPosters(8));
    const hero = screen.getByRole("region", { name: "Featured movies" });
    const track = hero.querySelector("ul") as HTMLUListElement;
    const scrollBy = vi.fn();
    Object.assign(track, { scrollBy });
    Object.defineProperty(track, "clientWidth", { value: 800 });
    expect(
      (screen.getByRole("button", { name: "Previous movie" }) as HTMLButtonElement).disabled,
    ).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Next movie" }));
    expect(scrollBy).toHaveBeenCalledWith({ left: 800, behavior: "smooth" });
    track.scrollLeft = 1600;
    fireEvent.scroll(track);
    expect(within(hero).getByText("3 of 3")).toBeTruthy();
    expect((screen.getByRole("button", { name: "Next movie" }) as HTMLButtonElement).disabled).toBe(
      true,
    );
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
    expect(pills.slice(0, 2).map((b) => b.textContent)).toEqual(["Today", "Tomorrow"]);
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
    const section = screen.getByRole("region", { name: "Cinemas in Lahore" });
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

  it("a genre tile filters the grid; the rail shows at most 3 posters and no hero movie", () => {
    const list = Array.from({ length: 8 }, (_, i) =>
      movie(i + 1, { genres: i < 3 ? ["horror"] : ["comedy"] }),
    );
    show(list);
    fireEvent.click(screen.getByRole("button", { name: "Horror, 3 movies" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/lahore?genre=horror");
    const rail = screen.getByRole("region", { name: "Showing at one cinema only" });
    expect(rail.querySelectorAll("ul > li")).toHaveLength(3);
    expect(rail.textContent).toContain("Also:");
    for (const heroTitle of ["Film 01", "Film 02", "Film 03"])
      expect(rail.textContent).not.toContain(heroTitle);
  });

  it("card: runtime and top genre, cinema count, New, premium formats and TMDB score", () => {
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
    ]);
    const grid = document.querySelector("[data-grid]") as HTMLElement;
    const card = within(grid).getByRole("link", { name: /^Fresh/ });
    for (const text of ["2h 10m, Action", "At 3 cinemas", "New", "IMAX", "PG", "TMDB 7.4"])
      expect(card.textContent).toContain(text);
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

  it("renders real-shaped data with the 'Showtimes updated' time", async () => {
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
    expect(screen.getByText(/Showtimes updated/).textContent).toBe("Showtimes updated 7:08 PM PKT");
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

  it("Change city asks the nav to open its city list", () => {
    const heard = vi.fn();
    window.addEventListener(CHOOSE_CITY_EVENT, heard);
    render(<ChangeCity />);
    fireEvent.click(screen.getByRole("button", { name: "Change city" }));
    expect(heard).toHaveBeenCalledTimes(1);
    window.removeEventListener(CHOOSE_CITY_EVENT, heard);
  });

  it("a saved city is only offered as a link, never a redirect", async () => {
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
      render(wrap(<SavedCityNote pageCity="lahore" />));
    });
    expect(nav.push).not.toHaveBeenCalled();
    expect(screen.getByRole("link", { name: "Show Islamabad" }).getAttribute("href")).toBe(
      "/islamabad",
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
