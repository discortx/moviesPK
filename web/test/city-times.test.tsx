import { act, cleanup, render, screen, within } from "@testing-library/react";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Cinema, MovieListItem } from "../src/lib/types";

/** A city page's cinemas with their times, and its description (design.md §0.6, M32). */

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(),
  usePathname: () => "/karachi",
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const { CITIES } = await import("../src/lib/cities");
const { CityView } = await import("../src/components/CityView");
const { LocationProvider } = await import("../src/features/location/LocationProvider");
const { filmTimes, shownFilms } = await import("../src/features/movies/cinemaTimes");
const cityPage = await import("../src/app/[locale]/[city]/page");

const DAY = "2026-12-31";
const NEXT = "2027-01-01";
/** 2:00 PM PKT on 31 Dec. */
const NOW = Date.parse(`${DAY}T09:00:00Z`);
const at = (hhmmZ: string, day = DAY) => `${day}T${hhmmZ}:00.000Z`;

const NAMES = ["Ocean", "Askari", "Defence", "Tower", "Bahria"];
const cinema = (name: string, i: number): Cinema => ({
  id: `c${i}`,
  chain: "x",
  name,
  city: "karachi",
  address: `${name} Mall, Karachi`,
  websiteUrl: "https://cinema.example.test",
  facilities: [],
  seatsEnabled: false,
  lastScrapedAt: at("08:30"),
  health: { status: "ok" },
  location: { lat: 0, lng: 0 },
});
const CINEMAS = NAMES.map(cinema);
const film = (i: number, cinemaIds = CINEMAS.map((c) => c.id)): MovieListItem => ({
  id: `m${i}`,
  slug: `film-${i}`,
  title: `Film ${i}`,
  genres: ["drama"],
  languages: ["ur"],
  rating: {},
  poster: null,
  matchStatus: "matched",
  nowShowing: true,
  formats: ["2D"],
  cinemaIds,
});
const show = (startsAt: string, format = "2D", language = "ur", status = "active" as const) => ({
  startsAt,
  format,
  language,
  status,
});
/** 3:00, 6:00, 9:00 and 11:00 PM PKT. */
const EVENING = ["10:00", "13:00", "16:00", "18:00"].map((t) => show(at(t)));

/** The flag once a cinema was last updated over 6 hours ago. */
const OLD = " (times may be old) Last updated 1:30 PM PKT";

type Handler = (url: string) => unknown;
function api(handler: Handler) {
  vi.stubEnv("API_ORIGIN", "https://api.example.test");
  const mock = vi.fn((url: string) => {
    const data = handler(url);
    return data === undefined
      ? Promise.reject(new Error("down"))
      : Promise.resolve(Response.json({ data, meta: { generatedAt: "x", dataAsOf: at("08:30") } }));
  });
  vi.stubGlobal("fetch", mock);
  return mock;
}
const karachi: Handler = (url) =>
  /\/cinemas\/c\d\/showtimes/.test(url)
    ? { movies: [1, 2].map((i) => ({ movie: film(i), showtimes: EVENING })) }
    : url.includes("/showtimes")
      ? { cinemas: [] }
      : url.includes("/movies?")
        ? [film(1), film(2)]
        : CINEMAS;

const city = CITIES.find((c) => c.slug === "karachi")!;
const page = async (locale: "en" | "ur" = "en") => (
  <QueryClientProvider client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}>
    <LocationProvider cities={CITIES}>
      {await CityView({ city, heading: "Now showing in Karachi", locale })}
    </LocationProvider>
  </QueryClientProvider>
);
const list = () => document.querySelector<HTMLElement>(".cinema-times")!;

beforeEach(() => {
  vi.useFakeTimers({ now: NOW });
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("shownFilms", () => {
  it("most coming shows first, three movies, three times of one variant, the rest as numbers", () => {
    const films = filmTimes(
      {
        movies: [
          { movie: { id: "a", title: "One show" }, showtimes: [show(at("10:00"))] },
          {
            movie: { id: "b", title: "Two languages" },
            showtimes: [
              show(at("10:00"), "3D", "en"),
              show(at("11:00")),
              show(at("11:00")), // another hall
              show(at("12:00")),
              show(at("08:00")), // started
              show(at("13:00"), "2D", "ur", "cancelled" as never),
            ],
          },
          { movie: { id: "c", title: "Busy" }, showtimes: EVENING },
          { movie: { id: "d", title: "Another" }, showtimes: [show(at("10:00"))] },
          { movie: { id: "e", title: "Over" }, showtimes: [show(at("08:00"))] },
        ],
      },
      NOW,
    );
    expect(films.map((f) => f.id)).toEqual(["a", "b", "c", "d"]);
    const shown = shownFilms(films, NOW);
    expect(shown.films.map((f) => [f.title, f.format, f.language, f.times.length, f.more])).toEqual(
      [
        ["Busy", "2D", "ur", 3, 1],
        ["Two languages", "2D", "ur", 2, 1],
        ["Another", "2D", "ur", 1, 0],
      ],
    );
    expect(shown.more).toBe(1);
    // Hours later the same data still has the later times.
    const later = shownFilms(films, Date.parse(at("17:00")));
    expect(later.films.map((f) => [f.title, f.times])).toEqual([["Busy", [at("18:00")]]]);
    expect(filmTimes({}, NOW)).toEqual([]); // an answer of another shape
  });
});

describe("a city with several cinemas", () => {
  it("has more than 20 dated times in the server's HTML; the names are the only links", async () => {
    api(karachi);
    const html = renderToString(await page());
    document.body.innerHTML = html;
    expect(list().querySelectorAll("time").length).toBeGreaterThanOrEqual(20);
    expect([...list().querySelectorAll("time")].every((t) => t.dateTime.startsWith(DAY))).toBe(
      true,
    );
    expect(screen.getByRole("heading", { name: "Cinemas · Thu, 31 Dec" })).toBeTruthy();
    expect(document.querySelector(".locbar-line")?.textContent).toBe(
      "2 movies at 5 cinemas today · Updated 1:30 PM PKT",
    );
    const links = within(list()).getAllByRole("link");
    expect(links.map((a) => a.getAttribute("href"))).toEqual(
      ["c1", "c4", "c2", "c0", "c3"].map((id) => `/cinemas/${id}`), // tied: A–Z
    );
    expect(list().querySelector("li")?.textContent).toBe(
      "AskariAskari MallFilm 1 2D · Urdu3:00 PM, 6:00 PM, 9:00 PM, 1 more" +
        "Film 2 2D · Urdu3:00 PM, 6:00 PM, 9:00 PM, 1 more",
    );
    document.body.innerHTML = "";
  });

  it("times drop out as they start; at the end of the day a line says so", async () => {
    api(karachi);
    render(await page());
    act(() => void vi.setSystemTime(new Date(at("16:30"))));
    act(() => void window.dispatchEvent(new Event("focus")));
    const first = () => within(list()).getAllByRole("listitem")[0]?.textContent;
    expect(first()).toBe(`AskariAskari Mall${OLD}Film 1 2D · Urdu11:00 PMFilm 2 2D · Urdu11:00 PM`);
    act(() => void vi.setSystemTime(new Date(at("18:30"))));
    act(() => void window.dispatchEvent(new Event("focus")));
    expect(first()).toBe(`AskariAskari Mall${OLD}No more shows today.`);
  });

  it("a copy opened days later keeps its dated times", async () => {
    api(karachi);
    const ui = await page();
    vi.setSystemTime(new Date("2027-01-05T12:00:00+05:00"));
    await act(async () => void render(ui));
    expect(screen.getByRole("heading", { name: "Cinemas · Thu, 31 Dec" })).toBeTruthy();
    expect(list().querySelectorAll("time").length).toBeGreaterThanOrEqual(20);
    // Those counts are not "today" any more.
    expect(document.querySelector(".locbar-line")?.textContent).toBe("Updated 1:30 PM PKT");
  });

  it("the age shown is that of the times, not of the longer-cached cinema list", async () => {
    vi.setSystemTime(new Date(at("08:00"))); // 1:00 PM
    const old = CINEMAS.map((c) => ({ ...c, lastScrapedAt: at("01:00") })); // 6:00 AM
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        const times = /\/cinemas\/c\d\/showtimes/.test(url);
        const data = times
          ? { ...(karachi(url) as object), cinema: { lastScrapedAt: at("07:30") } }
          : url.includes("/cinemas")
            ? old
            : karachi(url);
        return Response.json({ data, meta: { generatedAt: "x", dataAsOf: at("01:00") } });
      }),
    );
    render(await page());
    expect(document.querySelector(".locbar-line")?.textContent).toMatch(/Updated 12:30 PM PKT$/);
    expect(screen.queryByText(/times may be old|may be out of date/)).toBeNull();
  });

  it("the home page's age is that of the featured movies' times too", async () => {
    vi.setSystemTime(new Date(at("08:00")));
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) => {
        const data = url.includes("/showtimes")
          ? {
              cinemas: ["07:10", "07:30"].map((t, i) => ({
                cinema: { ...CINEMAS[i], lastScrapedAt: at(t) },
                showtimes: EVENING,
              })),
            }
          : url.includes("/cinemas")
            ? CINEMAS.map((c) => ({ ...c, lastScrapedAt: at("01:00") }))
            : karachi(url);
        return Response.json({ data, meta: { generatedAt: "x", dataAsOf: at("01:00") } });
      }),
    );
    render(
      <QueryClientProvider client={new QueryClient()}>
        <LocationProvider cities={CITIES}>
          {await CityView({ city: null, heading: "Now showing" })}
        </LocationProvider>
      </QueryClientProvider>,
    );
    expect(document.querySelector(".locbar-line")?.textContent).toMatch(/Updated 12:30 PM PKT$/);
    expect(screen.queryByText(/may be out of date/)).toBeNull();
  });

  it("just after midnight: the old day's list until the new day has loaded, then tickets", async () => {
    api(karachi);
    const ui = await page();
    vi.useRealTimers();
    vi.useFakeTimers({ toFake: ["Date"], now: new Date(`${NEXT}T00:05:00+05:00`) });
    let answer: (r: Response) => void = () => {};
    vi.stubGlobal(
      "fetch",
      vi.fn(() => new Promise<Response>((resolve) => (answer = resolve))),
    );
    await act(async () => void render(ui));
    expect(list().querySelectorAll("time").length).toBeGreaterThanOrEqual(20);
    // The old day's counts are not called today's.
    expect(document.querySelector(".locbar-line")?.textContent).toBe("Updated 1:30 PM PKT");
    await act(async () => answer(Response.json({ data: [film(3, ["c2"])], meta: {} })));
    expect(await screen.findByRole("heading", { name: "Cinemas" })).toBeTruthy();
    expect(list()).toBeNull();
    expect(document.querySelectorAll(".home-tickets a.ticket")).toHaveLength(1);
    expect(document.querySelector(".locbar-line")?.textContent).toBe(
      "1 movie at 1 cinema today · Updated 1:30 PM PKT",
    );
  });

  it("late evening, on tomorrow's list: a show after midnight names its night", async () => {
    vi.setSystemTime(new Date(at("18:45"))); // 11:45 PM
    api((url) =>
      url.includes(`/movies?city=karachi&date=${DAY}`)
        ? []
        : /\/cinemas\/c\d\/showtimes/.test(url)
          ? {
              movies: [{ movie: film(1), showtimes: [show(at("19:30")), show(at("10:00", NEXT))] }],
            }
          : karachi(url),
    );
    render(await page());
    expect(screen.getByRole("heading", { name: "Cinemas · Fri, 1 Jan" })).toBeTruthy();
    expect(within(list()).getAllByRole("listitem")[0]?.textContent).toBe(
      `AskariAskari Mall${OLD}Film 1 2D · Urdu12:30 AM (Thu night), 3:00 PM`,
    );
    expect(document.querySelector(".locbar-line")?.textContent).toContain("cinemas tomorrow");
  });

  it("one cinema's times fail: its number of movies; all fail: the tickets", async () => {
    api((url) => (url.includes("/cinemas/c1/showtimes") ? undefined : karachi(url)));
    render(await page());
    expect(within(list()).getAllByRole("listitem")[0]?.textContent).toBe(
      "AskariAskari Mall2 movies",
    );
    cleanup();
    api((url) => (/\/cinemas\/c\d\/showtimes/.test(url) ? undefined : karachi(url)));
    render(await page());
    expect(list()).toBeNull();
    expect(document.querySelectorAll(".home-tickets a.ticket")).toHaveLength(5);
  });

  it("a single cinema keeps its ticket and asks for no times", async () => {
    const mock = api((url) =>
      url.includes("/cinemas") && !url.includes("showtimes") ? CINEMAS.slice(0, 1) : karachi(url),
    );
    render(await page());
    expect(list()).toBeNull();
    expect(document.querySelectorAll(".home-tickets a.ticket")).toHaveLength(1);
    expect(mock.mock.calls.some((c) => /\/cinemas\/c\d/.test(String(c[0])))).toBe(false);
  });
});

describe("the city page's description", () => {
  const meta = async (locale = "en") =>
    cityPage.generateMetadata({ params: Promise.resolve({ city: "karachi", locale }) } as never);

  it("names the day's cinemas, as many as fit, in each language", async () => {
    api(karachi);
    expect((await meta()).title).toBe("Movies in Karachi Today · Cinema Timings");
    expect((await meta()).description).toBe(
      "Movies today at Askari, Bahria, Defence, Ocean, Tower in Karachi, with showtimes and timings.",
    );
    expect((await meta("ur")).description).toContain("Askari، Bahria");
    const long = CINEMAS.map((c) => ({ ...c, name: `${c.name} Cinema With A Rather Long Name` }));
    api((url) => (/\/cinemas\?/.test(url) ? long : karachi(url)));
    const text = (await meta()).description!;
    expect(text.length).toBeLessThanOrEqual(160);
    expect(text).toMatch(/^Movies today at Askari Cinema .+ and [34] more cinemas in Karachi/);
  });

  it("speaks of tomorrow when the page does, and falls back when the API is down", async () => {
    api((url) => (url.includes(`date=${DAY}`) ? [] : karachi(url)));
    expect((await meta()).description).toMatch(/^Movies tomorrow at /);
    api(() => undefined);
    expect((await meta()).description).toBe(
      "Movies playing today at every cinema in Karachi, with showtimes and timings for the next two weeks.",
    );
  });
});
