import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** P3-07: showtime filters, chips, seat rules, the cinema list and the movie page's client
 * showtimes (plan §9.3, §10.6). */

const nav = vi.hoisted(() => ({ search: "", path: "/movies/sanjog-2026", replace: vi.fn() }));
vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(nav.search),
  usePathname: () => nav.path,
  useRouter: () => ({
    replace: (url: string) => {
      nav.replace(url);
      nav.search = url.includes("?") ? url.slice(url.indexOf("?") + 1) : "";
    },
    push: vi.fn(),
  }),
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const { CITIES } = await import("../src/lib/cities");
const { LocationProvider } = await import("../src/features/location/LocationProvider");
const { STORAGE_KEY } = await import("../src/features/location/storage");
const sf = await import("../src/features/showtimes/filters");
const { ShowtimeChip } = await import("../src/components/ShowtimeChip");
const { SeatLine } = await import("../src/components/SeatLine");
const { StaleNote } = await import("../src/components/StaleNote");
const { CinemaShowtimeList } = await import("../src/components/CinemaShowtimeList");
const { MovieShowtimes } = await import("../src/components/MovieShowtimes");
const { PageScopeProvider, usePageScope } = await import("../src/features/location/PageScope");
const { MIDNIGHT_NOTE } = await import("../src/components/DateTabs");
const { addDays, pktDate } = await import("../src/lib/time");
const { TIME_WINDOWS } = await import("../src/features/showtimes/filters");
const moviePage = await import("../src/app/movies/[slug]/page");
type Showtime = import("../src/lib/types").Showtime;
type Cinema = import("../src/lib/types").Cinema;

function cinema(id: string, lat: number, lng: number, extra: Partial<Cinema> = {}): Cinema {
  return {
    id,
    chain: "x",
    name: id.replace(/-/g, " "),
    city: "lahore",
    address: "Lahore",
    websiteUrl: "https://example.pk",
    facilities: [],
    seatsEnabled: false,
    health: { status: "ok" },
    location: { lat, lng },
    ...extra,
  };
}

let n = 0;
function show(startsAt: string, extra: Partial<Showtime> = {}): Showtime {
  n += 1;
  return {
    id: n.toString(16).padStart(40, "0"),
    cinemaId: "x",
    movieId: "6b08dee190bcf1349ae4a3f2",
    startsAt,
    format: "2D",
    language: "ur",
    seats: { status: "unknown" },
    status: "active",
    cinema: { name: "x", city: "lahore" },
    movie: { title: "Sanjog", slug: "sanjog-2026", posterKey: null, genres: [] },
    ...extra,
  };
}

const PACKAGES = cinema("cinepax-packages-mall", 31.4717, 74.3569);
const TOWNSHIP = cinema("cinestar-township-lahore", 31.4504, 74.3108, { seatsEnabled: true });

beforeEach(() => {
  nav.search = "";
  nav.replace.mockClear();
  localStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("showtime filters", () => {
  it("time windows use the PKT hour", () => {
    expect(sf.pktHour("2026-11-30T14:30:00Z")).toBe(19); // 7:30 PM PKT
    expect(sf.pktHour("2026-11-30T19:15:00Z")).toBe(0); // 00:15 PKT next day
    const evening = sf.parseShowtimeFilters(new URLSearchParams("time=evening"));
    expect(sf.matchesShowtime(show("2026-11-30T14:30:00Z"), evening)).toBe(true);
    expect(sf.matchesShowtime(show("2026-11-30T16:30:00Z"), evening)).toBe(false); // 21:30
    expect(sf.parseShowtimeFilters(new URLSearchParams("time=dawn")).time).toBeNull();
  });

  it("format and language", () => {
    const f = sf.parseShowtimeFilters(new URLSearchParams("format=3D&lang=en"));
    expect(
      sf.matchesShowtime(show("2026-11-30T14:30:00Z", { format: "3D", language: "en" }), f),
    ).toBe(true);
    expect(
      sf.matchesShowtime(show("2026-11-30T14:30:00Z", { format: "2D", language: "en" }), f),
    ).toBe(false);
  });
});

describe("ShowtimeChip and seat rules (§9.3, §10.6)", () => {
  it("PKT time and a booking link in a new tab", () => {
    render(
      <ul>
        <ShowtimeChip
          show={show("2026-11-30T14:30:00Z", {
            format: "3D",
            hall: "Screen 2",
            bookingUrl: "https://cinema.example/book/1",
          })}
          bookOn="Cinepax"
        />
      </ul>,
    );
    const link = screen.getByRole("link", {
      name: "7:30 PM, 3D, Urdu, Screen 2, book on Cinepax, opens in new tab",
    });
    expect(link.getAttribute("href")).toBe("https://cinema.example/book/1");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
  });

  it("unknown seats: no badge, never 'sold out'", () => {
    const { container } = render(
      <ul>
        <ShowtimeChip
          show={show("2026-11-30T14:30:00Z", { seats: { status: "unknown" } })}
          bookOn="Cinepax"
        />
      </ul>,
    );
    expect(container.textContent).not.toMatch(/sold out|available|filling/i);
  });

  it("sold out: the words on the chip, and it is still a booking link", () => {
    render(
      <ul>
        <ShowtimeChip
          show={show("2026-11-30T14:30:00Z", {
            seats: { status: "sold_out", asOf: "2026-11-30T13:05:00Z" },
            bookingUrl: "https://cinema.example/book/2",
          })}
          bookOn="CineStar"
          seatsShown
        />
      </ul>,
    );
    expect(screen.getByText("Sold out")).toBeTruthy();
    expect(
      screen
        .getByRole("link", { name: "7:30 PM, Urdu, sold out, book on CineStar, opens in new tab" })
        .getAttribute("href"),
    ).toBe("https://cinema.example/book/2");
  });

  it("available: a dot on the chip and the status in its name, not a badge", () => {
    render(
      <ul>
        <ShowtimeChip
          show={show("2026-11-30T14:30:00Z", {
            seats: { status: "available", asOf: "2026-11-30T13:05:00Z" },
            bookingUrl: "https://cinema.example/book/3",
          })}
          bookOn="Cinepax"
          seatsShown
        />
      </ul>,
    );
    expect(
      screen.getByRole("link", {
        name: "7:30 PM, Urdu, seats available, book on Cinepax, opens in new tab",
      }),
    ).toBeTruthy();
    expect(screen.queryByText("Seats available")).toBeNull(); // the words live in the seat line
  });

  it("filling: 'Few seats left' on the chip and in its name (Δ9)", () => {
    render(
      <ul>
        <ShowtimeChip
          show={show("2026-11-30T14:30:00Z", {
            seats: { status: "filling", asOf: "2026-11-30T13:05:00Z" },
            bookingUrl: "https://cinema.example/book/4",
          })}
          bookOn="Cinepax"
          seatsShown
        />
      </ul>,
    );
    expect(screen.getByText("Few seats left")).toBeTruthy();
    expect(
      screen.getByRole("link", {
        name: "7:30 PM, Urdu, few seats left, book on Cinepax, opens in new tab",
      }),
    ).toBeTruthy();
  });

  it("seats switched off for the site (the default): no seat words, dots or names at all", () => {
    const { container } = render(
      <ul>
        {(["sold_out", "filling", "available"] as const).map((status, i) => (
          <ShowtimeChip
            key={status}
            show={show(`2026-11-30T1${4 + i}:30:00Z`, {
              id: status,
              seats: { status, asOf: "2026-11-30T13:05:00Z" },
              bookingUrl: `https://cinema.example/book/${status}`,
            })}
            bookOn="Cinepax"
          />
        ))}
      </ul>,
    );
    expect(container.textContent).not.toMatch(/sold out|seats|available/i);
    expect(container.querySelector(".rounded-full")).toBeNull(); // no seat dot
    expect(container.querySelector(".time-chip-soldout")).toBeNull();
    for (const link of screen.getAllByRole("link"))
      expect(link.getAttribute("aria-label")).not.toMatch(/sold out|seats/i);
    const shows = [show("2026-11-30T14:30:00Z", { seats: { status: "available" } })];
    const line = render(<SeatLine seatsEnabled showtimes={shows} />);
    expect(line.container.textContent).toBe("");
  });

  it("a show from 00:00 to 04:59 PKT names its night: 'Fri night' (Δ10)", () => {
    render(
      <ul>
        {/* Sat 5 Dec 2026, 1:30 AM PKT; and 5:00 AM, which is morning. */}
        <ShowtimeChip
          show={show("2026-12-04T20:30:00Z", { bookingUrl: "https://cinema.example/book/5" })}
          bookOn="Cinepax"
        />
        <ShowtimeChip
          show={show("2026-12-05T00:00:00Z", {
            id: "morning",
            bookingUrl: "https://cinema.example/book/6",
          })}
          bookOn="Cinepax"
        />
      </ul>,
    );
    expect(
      screen.getByRole("link", {
        name: "1:30 AM, Fri night, Urdu, book on Cinepax, opens in new tab",
      }),
    ).toBeTruthy();
    expect(screen.getByText("Fri night · Urdu")).toBeTruthy();
    expect(
      screen.getByRole("link", { name: "5:00 AM, Urdu, book on Cinepax, opens in new tab" }),
    ).toBeTruthy();
  });

  it("the seat line: legend and the newest 'as of'; unknown-only means not available", () => {
    const shows = [
      show("2026-11-30T14:30:00Z", {
        seats: { status: "available", asOf: "2026-11-30T12:05:00Z" },
      }),
      show("2026-11-30T16:30:00Z", { seats: { status: "sold_out", asOf: "2026-11-30T13:05:00Z" } }),
      show("2026-11-30T18:30:00Z", { seats: { status: "unknown" } }),
    ];
    const { container, rerender } = render(<SeatLine seatsEnabled showtimes={shows} shown />);
    expect(screen.getByText("Seats available")).toBeTruthy();
    expect(screen.getByText("Seat info as of 6:05 PM PKT")).toBeTruthy();
    rerender(<SeatLine seatsEnabled showtimes={[show("2026-11-30T18:30:00Z")]} shown />);
    expect(container.textContent).toBe("Seat status not available");
    rerender(<SeatLine seatsEnabled={false} showtimes={shows} shown />);
    expect(container.textContent).toBe("Seat status not available");
  });

  it("cinema rows: no seat line while seats are off; area, distance and links", () => {
    render(
      <CinemaShowtimeList
        groups={[
          { cinema: PACKAGES, showtimes: [show("2026-11-30T14:30:00Z")] },
          {
            cinema: TOWNSHIP,
            showtimes: [
              show("2026-11-30T15:30:00Z", {
                seats: { status: "available", asOf: "2026-11-30T13:05:00Z" },
              }),
            ],
            distanceKm: 1.04,
          },
        ]}
        cityName="Lahore"
      />,
    );
    const [first, second] = screen.getAllByRole("listitem").filter((li) => li.querySelector("h3"));
    // Seats are off for the site (SEATS_ENABLED): neither cinema has a seat line.
    for (const row of [first, second])
      expect((row as HTMLElement).textContent).not.toMatch(/seat/i);
    // Area label (the address's first part, else the city), distance, Directions (ui.md §4.1).
    // The qualifier is in the text, not a tooltip (design.md §F.12).
    expect(within(second as HTMLElement).getByText("1.0 km").parentElement?.textContent).toBe(
      "1.0 km · approx. straight-line distance",
    );
    expect(within(first as HTMLElement).getByRole("link", { name: "Directions" })).toBeTruthy();
  });
});

describe("StaleNote (ui.md §5.5)", () => {
  it("says when a cinema's showtimes are more than 6 hours old, and nothing otherwise", () => {
    const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
    const { container, rerender } = render(<StaleNote lastScrapedAt={hoursAgo(1)} />);
    expect(container.textContent).toBe("");
    rerender(<StaleNote lastScrapedAt={hoursAgo(7)} />);
    expect(screen.getByRole("note").textContent).toMatch(
      /^Last updated .*PKT. Times may have changed, so check the cinema's website.$/,
    );
    rerender(<StaleNote />);
    expect(container.textContent).toBe("");
  });
});

describe("MovieShowtimes (client)", () => {
  const OTHERS = [
    { id: "m1", slug: "sanjog-2026", title: "Sanjog" },
    { id: "m2", slug: "dune-part-three", title: "Dune: Part Three" },
    { id: "m3", slug: "jawan-2", title: "Jawan 2" },
  ];
  // These tests show one chosen city (no GPS point); "All cities" has its own test.
  beforeEach(() => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        point: { lat: 31.5204, lng: 74.3587 },
        citySlug: "lahore",
        source: "city",
        savedAt: "x",
      }),
    );
  });

  function setup(payload: object) {
    const fetchMock = vi.fn<(url: string) => Promise<Response>>((url) =>
      Promise.resolve(
        Response.json(url.startsWith("/api/v1/movies?") ? { data: OTHERS, meta: {} } : payload),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    const ui = (node: ReactNode) => (
      <QueryClientProvider client={client}>
        <LocationProvider cities={CITIES}>{node}</LocationProvider>
      </QueryClientProvider>
    );
    return { fetchMock, ui };
  }

  const payload = {
    data: {
      movie: {},
      city: "lahore",
      date: "x",
      cinemas: [
        {
          cinema: PACKAGES,
          showtimes: [show("2026-11-30T14:30:00Z"), show("2026-11-30T17:00:00Z")],
        },
        {
          cinema: TOWNSHIP,
          showtimes: [show("2026-11-30T13:30:00Z", { seats: { status: "unknown" } })],
        },
      ],
    },
    meta: { generatedAt: "2026-11-30T12:00:00Z" },
  };

  it("loads from the same-origin API for the city and date; sorts by the user's distance", async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        point: { lat: 31.45, lng: 74.3 },
        citySlug: "lahore",
        source: "gps",
        savedAt: "x",
      }),
    );
    const { fetchMock, ui } = setup(payload);
    render(ui(<MovieShowtimes slug="sanjog-2026" title="Sanjog" />));
    const headings = await screen.findAllByRole("heading", { level: 3 });
    expect(headings.map((h) => h.textContent)).toEqual([
      "cinestar township lahore", // 1.0 km
      "cinepax packages mall", // 5.9 km
    ]);
    const url = String(fetchMock.mock.calls.find((c) => c[0].includes("/showtimes?"))?.[0]);
    expect(url).toMatch(
      /^\/api\/v1\/movies\/sanjog-2026\/showtimes\?city=lahore&date=\d{4}-\d{2}-\d{2}$/,
    );
    expect(url).not.toMatch(/lat|lng|31\.45|74\.3/); // the location never leaves the browser
    expect(screen.queryByText(/sold out/i)).toBeNull(); // unknown seats
  });

  it("All cities: no city in the request, one heading per city, Karachi after Lahore", async () => {
    localStorage.clear();
    const OCEAN = cinema("nueplex-ocean-mall", 24.82, 67.03, {
      city: "karachi",
      address: "Clifton",
    });
    const { fetchMock, ui } = setup({
      ...payload,
      data: {
        ...payload.data,
        city: undefined,
        cinemas: [
          { cinema: OCEAN, showtimes: [show("2026-11-30T12:00:00Z")] },
          ...payload.data.cinemas,
        ],
      },
    });
    render(ui(<MovieShowtimes slug="sanjog-2026" title="Sanjog" />));
    expect(
      await screen.findByRole("heading", { level: 2, name: "Showtimes in all cities" }),
    ).toBeTruthy();
    expect((await screen.findAllByRole("heading", { level: 3 })).map((h) => h.textContent)).toEqual(
      ["Lahore", "Karachi"],
    );
    expect(screen.getAllByRole("heading", { level: 4 }).map((h) => h.textContent)).toEqual([
      "cinestar township lahore",
      "cinepax packages mall",
      "nueplex ocean mall",
    ]);
    const url = String(fetchMock.mock.calls.find((c) => c[0].includes("/showtimes?"))?.[0]);
    expect(url).toMatch(/^\/api\/v1\/movies\/sanjog-2026\/showtimes\?date=\d{4}-\d{2}-\d{2}$/);
    // The nav's city menu is the only city selector (design.md §0.3, Δ2).
    expect(screen.queryByLabelText("City")).toBeNull();
    expect(screen.queryByRole("button", { name: "Use my location" })).toBeNull();
  });

  it("the nav's city menu changes the section's city in place, and focus goes to its heading", async () => {
    const { ui } = setup(payload);
    function NavChoice() {
      const scope = usePageScope();
      return (
        <button type="button" onClick={() => scope?.onChoose("karachi")}>
          Nav: {scope ? `scope ${scope.city ?? "all"}` : "no scope"}
        </button>
      );
    }
    render(
      ui(
        <PageScopeProvider>
          <NavChoice />
          <MovieShowtimes slug="sanjog-2026" title="Sanjog" />
        </PageScopeProvider>,
      ),
    );
    // The section tells the nav which city it shows (here the saved one, Lahore).
    const navButton = await screen.findByRole("button", { name: "Nav: scope lahore" });
    fireEvent.click(navButton);
    expect(nav.replace).toHaveBeenLastCalledWith("/movies/sanjog-2026?city=karachi");
    expect(document.activeElement?.textContent).toBe("Showtimes in Lahore");
  });

  it("without a location: earliest show first; a time window filters; a date tab updates the URL", async () => {
    const { ui } = setup(payload);
    const { rerender } = render(ui(<MovieShowtimes slug="sanjog-2026" title="Sanjog" />));
    await screen.findAllByRole("heading", { level: 3 });
    expect(screen.getAllByRole("heading", { level: 3 }).map((h) => h.textContent)).toEqual([
      "cinestar township lahore", // 6:30 PM
      "cinepax packages mall", // 7:30 PM
    ]);
    // Only the filters whose values vary that day (ui.md §4.1): every show is 2D in Urdu.
    expect(screen.queryByLabelText("Format")).toBeNull();
    expect(screen.queryByLabelText("Language")).toBeNull();
    expect(screen.getByText(MIDNIGHT_NOTE)).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Time"), { target: { value: "night" } });
    expect(nav.replace).toHaveBeenLastCalledWith("/movies/sanjog-2026?time=night");
    rerender(ui(<MovieShowtimes slug="sanjog-2026" title="Sanjog" />));
    expect(await screen.findByText("10:00 PM")).toBeTruthy(); // 17:00Z
    expect(screen.queryByText("7:30 PM")).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Tomorrow" }));
    expect(nav.replace).toHaveBeenLastCalledWith(
      expect.stringMatching(/[?&]date=\d{4}-\d{2}-\d{2}/),
    );
  });

  it("no showtimes → the empty-day message, with no filters", async () => {
    const { ui } = setup({ data: { ...payload.data, cinemas: [] }, meta: payload.meta });
    render(ui(<MovieShowtimes slug="sanjog-2026" title="Sanjog" />));
    expect(
      await screen.findByText(
        "Sanjog has no showtimes listed in Lahore today. Cinemas publish their schedules at different times, so try another day.",
      ),
    ).toBeTruthy();
    expect(screen.queryByRole("form", { name: "Filter showtimes" })).toBeNull();
  });

  it("a filter that matches nothing offers Clear filters; a window not in the day is ignored", async () => {
    nav.search = "city=lahore&format=3D&time=evening";
    const { ui } = setup({
      data: {
        ...payload.data,
        cinemas: [
          {
            cinema: PACKAGES,
            showtimes: [
              show("2026-11-30T14:30:00Z"), // 7:30 PM, 2D
              show("2026-11-30T17:00:00Z", { format: "3D" }), // 10:00 PM, 3D
            ],
          },
        ],
      },
      meta: payload.meta,
    });
    render(ui(<MovieShowtimes slug="sanjog-2026" title="Sanjog" />));
    expect(await screen.findByText(/^No showtimes match these filters\./)).toBeTruthy();
    expect(screen.getByLabelText("Format")).toBeTruthy(); // 2D and 3D that day
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/movies/sanjog-2026?city=lahore");

    cleanup();
    nav.search = "time=morning"; // no morning shows: ignored, everything listed
    render(ui(<MovieShowtimes slug="sanjog-2026" title="Sanjog" />));
    expect(await screen.findByText("7:30 PM")).toBeTruthy();
    expect(screen.queryByRole("option", { name: TIME_WINDOWS.morning.label })).toBeNull();
  });

  it("late evening, nothing left today: tomorrow's showtimes, and Today still selectable", async () => {
    const today = pktDate();
    const tomorrow = addDays(today, 1);
    const fetchMock = vi.fn<(url: string) => Promise<Response>>((url) =>
      Promise.resolve(
        Response.json(
          url.startsWith("/api/v1/movies?")
            ? { data: OTHERS, meta: {} }
            : url.endsWith(`date=${tomorrow}`)
              ? payload
              : { data: { ...payload.data, cinemas: [] }, meta: payload.meta },
        ),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <LocationProvider cities={CITIES}>
          <MovieShowtimes slug="sanjog-2026" title="Sanjog" />
        </LocationProvider>
      </QueryClientProvider>,
    );
    expect(
      await screen.findByText("No more shows of Sanjog today in Lahore. Showing tomorrow's."),
    ).toBeTruthy();
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(2);
    expect(screen.getByRole("button", { name: "Tomorrow" }).getAttribute("aria-pressed")).toBe(
      "true",
    );
    fireEvent.click(screen.getByRole("button", { name: "Today" }));
    expect(nav.replace).toHaveBeenLastCalledWith(`/movies/sanjog-2026?date=${today}`);
  });

  it("server data (SEO-05): All cities renders at once from it, with no request", () => {
    localStorage.clear();
    const { fetchMock, ui } = setup(payload);
    const today = pktDate();
    const initial = {
      days: [{ data: { ...payload.data, city: undefined, date: today }, meta: payload.meta }],
      others: { date: today, list: { data: OTHERS, meta: payload.meta } },
    };
    render(ui(<MovieShowtimes slug="sanjog-2026" title="Sanjog" initial={initial as never} />));
    // Synchronous: in the first render, as in the server's HTML.
    expect(screen.getByRole("heading", { level: 2, name: "Showtimes in all cities" })).toBeTruthy();
    expect(screen.getAllByRole("heading", { level: 4 }).map((h) => h.textContent)).toEqual([
      "cinestar township lahore",
      "cinepax packages mall",
    ]);
    expect(screen.getByRole("heading", { name: "Also showing today" })).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("server data is for All cities only: a saved city loads its own showtimes", async () => {
    const { fetchMock, ui } = setup(payload);
    const today = pktDate();
    const initial = {
      days: [{ data: { ...payload.data, city: undefined, date: today }, meta: payload.meta }],
      others: null,
    };
    render(ui(<MovieShowtimes slug="sanjog-2026" title="Sanjog" initial={initial as never} />));
    expect(
      await screen.findByRole("heading", { level: 2, name: "Showtimes in Lahore" }),
    ).toBeTruthy();
    const url = String(fetchMock.mock.calls.find((c) => c[0].includes("/showtimes?"))?.[0]);
    expect(url).toBe(`/api/v1/movies/sanjog-2026/showtimes?city=lahore&date=${today}`);
  });

  it("'Also showing': the city's other movies that day, as text links", async () => {
    const { ui } = setup(payload);
    render(ui(<MovieShowtimes slug="sanjog-2026" title="Sanjog" />));
    const heading = await screen.findByRole("heading", { name: "Also showing today" });
    const list = heading.closest("section") as HTMLElement;
    expect(
      within(list)
        .getAllByRole("link")
        .map((a) => a.getAttribute("href")),
    ).toEqual(["/movies/dune-part-three?city=lahore", "/movies/jawan-2?city=lahore"]);
    expect(list.querySelector("img")).toBeNull();
  });
});

/** The fields the movie page reads. */
const MOVIE = {
  slug: "sanjog-2026",
  title: "Sanjog",
  languages: ["ur"],
  genres: [],
  rating: {},
  poster: null,
};

describe("movie page (server)", () => {
  it("an unknown slug is the custom 404; a malformed one never calls the API", async () => {
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    const fetchMock = vi.fn(() => Promise.resolve(new Response("", { status: 404 })));
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      moviePage.default({ params: Promise.resolve({ slug: "nope" }) } as never),
    ).rejects.toThrow("NEXT_NOT_FOUND");
    fetchMock.mockClear();
    await expect(
      moviePage.default({ params: Promise.resolve({ slug: "Bad_Slug" }) } as never),
    ).rejects.toThrow("NEXT_NOT_FOUND");
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("an API failure is an error, not a 404 (ISR keeps the last good page)", async () => {
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response("", { status: 503 }))),
    );
    await expect(
      moviePage.default({ params: Promise.resolve({ slug: "sanjog-2026" }) } as never),
    ).rejects.toThrow("API 503");
  });

  it("a showtimes failure still renders the page (the browser loads them instead)", async () => {
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    const fetchMock = vi.fn((url: string) =>
      Promise.resolve(
        url.includes("/showtimes?")
          ? new Response("", { status: 503 })
          : Response.json({ data: MOVIE, meta: {} }),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    await expect(
      moviePage.default({ params: Promise.resolve({ slug: "sanjog-2026" }) } as never),
    ).resolves.toBeTruthy();
    expect(fetchMock.mock.calls.map((c) => String(c[0]))).toContain(
      `https://api.example.test/api/v1/movies/sanjog-2026/showtimes?date=${pktDate()}`,
    );
  });

  it("nothing left today: the server loads tomorrow's showtimes and that day's movies", async () => {
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    const today = pktDate();
    const tomorrow = addDays(today, 1);
    const fetchMock = vi.fn((url: string) => {
      const date = /date=([\d-]+)/.exec(url)?.[1];
      if (url.includes("/showtimes?"))
        return Promise.resolve(
          Response.json({
            data: {
              movie: {},
              date,
              cinemas:
                date === tomorrow
                  ? [{ cinema: PACKAGES, showtimes: [show(`${tomorrow}T15:30:00Z`)] }]
                  : [],
            },
            meta: {},
          }),
        );
      if (url.includes("/movies?")) return Promise.resolve(Response.json({ data: [], meta: {} }));
      return Promise.resolve(Response.json({ data: MOVIE, meta: {} }));
    });
    vi.stubGlobal("fetch", fetchMock);
    await moviePage.default({ params: Promise.resolve({ slug: "sanjog-2026" }) } as never);
    const urls = fetchMock.mock.calls.map((c) =>
      String(c[0]).replace("https://api.example.test", ""),
    );
    expect(urls).toEqual(
      expect.arrayContaining([
        `/api/v1/movies/sanjog-2026/showtimes?date=${today}`,
        `/api/v1/movies/sanjog-2026/showtimes?date=${tomorrow}`,
        `/api/v1/movies?date=${tomorrow}`,
      ]),
    );
  });

  it("ISR 300 s, like the city and cinema pages (the HTML carries showtimes)", () => {
    expect(moviePage.revalidate).toBe(300);
  });
});
