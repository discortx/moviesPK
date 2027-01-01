import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { useEffect, type ReactNode } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * The page's state in its address (QA-01 and QA-09, 2026-12-31): links carry the day on show,
 * the server's HTML keeps clean links, and quick choices are all kept.
 *
 * The router here does not draw the page again after a replace, like the real one before its
 * trip to the server ends: a second click finds the page still showing the old query.
 */
const nav = vi.hoisted(() => ({ search: "", path: "/movies", replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(nav.search),
  usePathname: () => nav.path,
  useRouter: () => ({ replace: nav.replace, push: vi.fn() }),
}));

const { CITIES } = await import("../src/lib/cities");
const { LocationProvider } = await import("../src/features/location/LocationProvider");
const { PageScopeProvider, usePageScope } = await import("../src/features/location/PageScope");
const { useUrlQuery } = await import("../src/features/url/useUrlQuery");
const { MoviesBrowser } = await import("../src/components/MoviesBrowser");
const { MovieShowtimes } = await import("../src/components/MovieShowtimes");
const { CinemaShowtimes } = await import("../src/components/CinemaShowtimes");
const { CinemasDirectory } = await import("../src/components/CinemasDirectory");
type Cinema = import("../src/lib/types").Cinema;
type Movie = import("../src/lib/types").Movie;
type MovieListItem = import("../src/lib/types").MovieListItem;
type Showtime = import("../src/lib/types").Showtime;

// 31 December, 3 PM in Pakistan: tomorrow is in the next year.
const NOW = new Date("2026-12-31T10:00:00Z");
const TODAY = "2026-12-31";
const TOMORROW = "2027-01-01";

const movie = (n: number, extra: Partial<MovieListItem> = {}): MovieListItem => ({
  id: String(n).padStart(24, "0"),
  slug: `film-${n}`,
  title: `Film ${n}`,
  genres: ["action"],
  languages: ["en"],
  rating: {},
  poster: null,
  matchStatus: "matched",
  nowShowing: true,
  formats: ["2D"],
  cinemaIds: ["ocean"],
  ...extra,
});
const LIST = [
  movie(1),
  movie(2, { genres: ["horror"], languages: ["ur"], formats: ["3D"] }),
  movie(3, { genres: ["comedy"] }),
];
const OCEAN: Cinema = {
  id: "ocean",
  chain: "x",
  name: "Ocean Mall",
  city: "karachi",
  address: "Clifton",
  websiteUrl: "https://cinema.example",
  facilities: [],
  seatsEnabled: false,
  health: { status: "ok" },
  location: { lat: 24.82, lng: 67.03 },
};
const show = (startsAt: string, n = 1): Showtime => ({
  id: String(n).padStart(40, "0"),
  cinemaId: "ocean",
  movieId: "x",
  startsAt,
  format: "2D",
  language: "en",
  seats: { status: "unknown" },
  status: "active",
  cinema: { name: "Ocean Mall", city: "karachi" },
  movie: { title: "Film 1", slug: "film-1", posterKey: null, genres: [] },
});
const TOMORROW_SHOWS = [1, 2, 3, 4].map((n) => show(`2027-01-01T1${n}:00:00Z`, n));

const wrap = (ui: ReactNode) => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <LocationProvider cities={CITIES}>
      <PageScopeProvider>
        <NavCity />
        {ui}
      </PageScopeProvider>
    </LocationProvider>
  </QueryClientProvider>
);
/** Stands in for the nav's city menu. */
function NavCity() {
  const scope = usePageScope();
  return (
    <button type="button" onClick={() => scope?.onChoose("karachi")}>
      Nav: Karachi
    </button>
  );
}
const draw = async (ui: ReactNode) => {
  await act(async () => void render(wrap(ui)));
};
const envelope = <T,>(data: T) => ({ data, meta: { generatedAt: "x" } });
const hrefs = (start: string, root: ParentNode = document) =>
  [...root.querySelectorAll(`a[href^="${start}"]`)].map((a) => a.getAttribute("href"));
const click = (name: string | RegExp) => fireEvent.click(screen.getByRole("button", { name }));
const lastAddress = () => nav.replace.mock.lastCall?.[0] as string;

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(NOW);
  nav.search = "";
  nav.path = "/movies";
  nav.replace.mockClear();
  localStorage.clear();
  vi.stubGlobal(
    "fetch",
    vi.fn((url: string) => {
      const data = url.startsWith("/api/v1/movies?")
        ? LIST
        : url.includes("/showtimes?")
          ? { cinemas: [], movies: [] }
          : [];
      return Promise.resolve(Response.json(envelope(data)));
    }),
  );
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("links carry the day on show (QA-01)", () => {
  const programme = (serverDate = TODAY) => (
    <MoviesBrowser movies={LIST} serverDate={serverDate} serverToday={TODAY} days={null} />
  );
  /** The grid's links, once the day's list has loaded. */
  const cards = async () => {
    await screen.findAllByRole("link", { name: /Film 1/ });
    return hrefs("/movies/", document.querySelector("[data-grid]")!);
  };

  it("/movies: a chosen day and city are on every card; the page's own day is not", async () => {
    await draw(programme());
    expect((await cards())[0]).toBe("/movies/film-1");
    cleanup();
    nav.search = `city=lahore&date=${TOMORROW}`;
    await draw(programme());
    expect(new Set(await cards())).toEqual(
      new Set([1, 2, 3].map((n) => `/movies/film-${n}?city=lahore&date=${TOMORROW}`)),
    );
  });

  it("/movies late in the evening: tomorrow by default is clean, Today chosen is carried", async () => {
    await draw(programme(TOMORROW));
    expect((await cards())[0]).toBe("/movies/film-1");
    cleanup();
    nav.search = `date=${TODAY}`;
    await draw(programme(TOMORROW));
    expect((await cards())[0]).toBe(`/movies/film-1?date=${TODAY}`);
  });

  describe("the movie page", () => {
    const day = (date: string, showtimes: Showtime[]) =>
      envelope({
        movie: {} as Movie,
        date,
        cinemas: showtimes.length ? [{ cinema: OCEAN, showtimes }] : [],
      });
    // Rendered a minute ago, as on the real page: the browser's clock is always later.
    const renderedAt = NOW.getTime() - 60_000;
    const page = (today: Showtime[]) => (
      <MovieShowtimes
        slug="film-1"
        title="Film 1"
        initial={{
          renderedAt,
          days: [day(TODAY, today), day(TOMORROW, TOMORROW_SHOWS)],
          dates: [TODAY, TOMORROW],
        }}
      />
    );
    const more = async () =>
      hrefs("/movies/", await screen.findByRole("region", { name: "More movies showing" }));
    beforeEach(() => {
      nav.path = "/movies/film-1";
    });

    it("today: clean cinema and movie links", async () => {
      await draw(page([show("2026-12-31T14:00:00Z")]));
      expect(hrefs("/cinemas/")).toEqual(["/cinemas/ocean"]);
      expect(await more()).toContain("/movies/film-2");
    });

    it("a chosen day: on the cinema links and on More movies", async () => {
      nav.search = `date=${TOMORROW}`;
      await draw(page([show("2026-12-31T14:00:00Z")]));
      expect(hrefs("/cinemas/")).toEqual([`/cinemas/ocean?date=${TOMORROW}`]);
      expect(await more()).toContain(`/movies/film-2?date=${TOMORROW}`);
    });

    it("moved to tomorrow by itself: clean in the server's HTML, then with the day", async () => {
      const html = renderToString(wrap(page([])));
      expect(html).toContain('href="/cinemas/ocean"');
      expect(html).not.toContain("?date=");
      await draw(page([]));
      expect(hrefs("/cinemas/")).toEqual([`/cinemas/ocean?date=${TOMORROW}`]);
      expect(await more()).toContain(`/movies/film-2?date=${TOMORROW}`);
    });

    it("opened on tomorrow with nothing left today: one tap on Today shows today", async () => {
      nav.search = `date=${TOMORROW}`;
      await draw(page([]));
      click("Today");
      expect(lastAddress()).toBe(`/movies/film-1?date=${TODAY}`);
    });
  });

  describe("the cinema page", () => {
    const renderedAt = NOW.getTime() - 60_000;
    const page = (date: string, showtimes: Showtime[]) => (
      <CinemaShowtimes
        cinema={OCEAN}
        renderedAt={renderedAt}
        today={envelope({ cinema: OCEAN, date, movies: [{ movie: LIST[0]!, showtimes }] })}
      />
    );
    beforeEach(() => {
      nav.path = "/cinemas/ocean";
    });

    it("clean in the server's HTML; in the browser a movie opens in this cinema's city", async () => {
      const ui = page(TODAY, [show("2026-12-31T14:00:00Z")]);
      const html = renderToString(wrap(ui));
      expect(html).toContain('href="/movies/film-1"');
      expect(html).not.toContain("/movies/film-1?");
      await draw(ui);
      expect(new Set(hrefs("/movies/"))).toEqual(new Set(["/movies/film-1?city=karachi"]));
    });

    it("moved to tomorrow by itself: the day is on the card's and the dialog's links", async () => {
      await draw(page(TOMORROW, TOMORROW_SHOWS));
      const links = hrefs("/movies/");
      expect(links).toHaveLength(4); // poster and title, on the card and in "All 4 showtimes"
      expect(new Set(links)).toEqual(new Set([`/movies/film-1?city=karachi&date=${TOMORROW}`]));
    });
  });
});

describe("quick choices are all kept (QA-09)", () => {
  const movies = () => (
    <MoviesBrowser movies={LIST} serverDate={TODAY} serverToday={TODAY} days={null} />
  );
  const pick = (group: string, name: string) => {
    const box = [...document.querySelectorAll("dialog.sheet fieldset")].find(
      (f) => f.querySelector("legend")?.textContent === group,
    ) as HTMLElement;
    const role = group === "Sort" ? "radio" : "checkbox";
    fireEvent.click(within(box).getByRole(role, { name: new RegExp(`^${name}`), hidden: true }));
  };

  it("four filters before the page draws again", async () => {
    await draw(movies());
    pick("Genre", "Action");
    pick("Language", "English");
    pick("Format", "2D");
    pick("Sort", "Newest");
    expect(lastAddress()).toBe("/movies?format=2D&genre=action&lang=en&sort=newest");
  });

  it("an undo before the page draws again", async () => {
    await draw(movies());
    pick("Language", "English");
    pick("Genre", "Action");
    pick("Genre", "Action");
    expect(lastAddress()).toBe("/movies?lang=en");
  });

  it("two genres, and one taken out again", async () => {
    await draw(movies());
    pick("Genre", "Action");
    pick("Genre", "Comedy");
    expect(lastAddress()).toBe("/movies?genre=action%2Ccomedy");
    pick("Genre", "Action");
    expect(lastAddress()).toBe("/movies?genre=comedy");
  });

  it("Clear all, then a new choice", async () => {
    nav.search = "genre=horror&lang=ur";
    await draw(movies());
    fireEvent.click(screen.getAllByRole("button", { name: "Clear all" })[0]!);
    pick("Format", "3D");
    expect(lastAddress()).toBe("/movies?format=3D");
  });

  it("/movies: a day, a city from the nav, then a genre", async () => {
    await draw(movies());
    click("Tomorrow");
    click("Nav: Karachi");
    pick("Genre", "Horror");
    expect(lastAddress()).toBe(`/movies?city=karachi&date=${TOMORROW}&genre=horror`);
  });

  it("the movie page and /cinemas: a city from the nav, then a day", async () => {
    nav.path = "/movies/film-1";
    await draw(<MovieShowtimes slug="film-1" title="Film 1" />);
    click("Nav: Karachi");
    click("Tomorrow");
    expect(lastAddress()).toBe(`/movies/film-1?city=karachi&date=${TOMORROW}`);
    cleanup();
    nav.path = "/cinemas";
    await draw(<CinemasDirectory cinemas={[OCEAN]} movies={LIST} serverToday={TODAY} />);
    click("Nav: Karachi");
    click("Tomorrow");
    expect(lastAddress()).toBe(`/cinemas?city=karachi&date=${TOMORROW}`);
  });
});

describe("useUrlQuery", () => {
  let url: ReturnType<typeof useUrlQuery>;
  function Page() {
    const state = useUrlQuery();
    useEffect(() => {
      url = state;
    });
    return state.reader;
  }
  const set = (key: string, value: string) =>
    url.ask((p) => {
      p.set(key, value);
      return p;
    });
  /** The router arrives at `search` and draws the page. */
  let arrive: (search: string) => void;
  beforeEach(() => {
    nav.search = "a=1";
    const { rerender } = render(<Page />);
    arrive = (search) => {
      nav.search = search;
      rerender(<Page />);
    };
  });

  it("an early arrival of the first choice keeps the second", () => {
    set("b", "2");
    set("c", "3");
    arrive("a=1&b=2");
    expect(url.query).toBe("a=1&b=2");
    expect(url.latest).toBe("a=1&b=2&c=3");
    act(() => void expect(set("d", "4")).toBe("?a=1&b=2&c=3&d=4"));
    expect(url.latest).toBe("a=1&b=2&c=3&d=4");
  });

  it("an address from elsewhere wins over what was pending", () => {
    set("b", "2");
    arrive("z=9");
    expect(set("c", "3")).toBe("?z=9&c=3");
  });

  it("Back forgets a pending choice, also when it arrives at the query already shown", () => {
    set("b", "2");
    window.dispatchEvent(new PopStateEvent("popstate"));
    expect(set("c", "3")).toBe("?a=1&c=3");
  });

  it("a followed link forgets a pending choice; a booking link in a new tab does not", () => {
    const follow = (target?: string) => {
      const { unmount } = render(
        <a href="#x" target={target}>
          link
        </a>,
      );
      fireEvent.click(screen.getByRole("link"));
      unmount();
    };
    set("b", "2");
    follow("_blank");
    expect(set("c", "3")).toBe("?a=1&b=2&c=3");
    follow();
    expect(set("d", "4")).toBe("?a=1&d=4");
    // A quick undo, then a link to the address that was undone: the link's address is the base.
    set("d", "5");
    url.ask(() => "a=1");
    follow();
    arrive("a=1&d=5");
    expect(set("e", "6")).toBe("?a=1&d=5&e=6");
  });

  it("no query left is an empty string", () => {
    expect(url.ask(() => "")).toBe("");
  });
});
