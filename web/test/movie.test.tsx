import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { isValidElement, type ReactElement, type ReactNode } from "react";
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
const { ShowtimeChip } = await import("../src/components/ShowtimeChip");
const { SeatLine } = await import("../src/components/SeatLine");
const { StaleNote, StaleFlag } = await import("../src/components/StaleNote");
const { ShowtimeGroups, byVariant } = await import("../src/components/ShowtimeGroups");
const { CinemaShowtimeList } = await import("../src/components/CinemaShowtimeList");
const { MovieShowtimes } = await import("../src/components/MovieShowtimes");
const { PageScopeProvider, usePageScope } = await import("../src/features/location/PageScope");
const { LocaleProvider } = await import("../src/features/locale/LocaleProvider");
const { default: en } = await import("../src/messages/en");
const { default: ur } = await import("../src/messages/ur");
const { addDays, pktDate } = await import("../src/lib/time");
const { DetailBackdrop } = await import("../src/components/DetailBackdrop");
const moviePage = await import("../src/app/[locale]/movies/[slug]/page");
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
          cinemaName="Cinepax Packages Mall"
        />
      </ul>,
    );
    const link = screen.getByRole("link", {
      name: "7:30 PM, Screen 2, 3D, Urdu, Cinepax Packages Mall, opens the cinema's site in a new tab",
    });
    expect(link.getAttribute("href")).toBe("https://cinema.example/book/1");
    expect(link.getAttribute("target")).toBe("_blank");
    expect(link.getAttribute("rel")).toBe("noopener noreferrer");
    // On the chip: the time and the hall; the variant is the label over its group.
    expect(link.textContent).toBe("7:30 PM Screen 2 ↗");
  });

  it("no booking URL: plain text, no link, no ↗; a blank hall is left out", () => {
    const { container } = render(
      <ul>
        <ShowtimeChip
          show={show("2026-11-30T14:30:00Z", { hall: "  " })}
          cinemaName="Cinepax Packages Mall"
        />
      </ul>,
    );
    expect(screen.queryByRole("link")).toBeNull();
    expect(container.textContent).toBe("7:30 PM  ");
    expect(container.querySelector(".time-chip-static")).not.toBeNull();
  });

  it("unknown seats: no badge, never 'sold out'", () => {
    const { container } = render(
      <ul>
        <ShowtimeChip
          show={show("2026-11-30T14:30:00Z", { seats: { status: "unknown" } })}
          cinemaName="Cinepax Packages Mall"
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
          cinemaName="CineStar Township"
          seatsShown
        />
      </ul>,
    );
    expect(screen.getByText("Sold out")).toBeTruthy();
    expect(
      screen
        .getByRole("link", {
          name: "7:30 PM, Sold out, 2D, Urdu, CineStar Township, opens the cinema's site in a new tab",
        })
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
          cinemaName="Cinepax Packages Mall"
          seatsShown
        />
      </ul>,
    );
    expect(
      screen.getByRole("link", {
        name: "7:30 PM, seats available, 2D, Urdu, Cinepax Packages Mall, opens the cinema's site in a new tab",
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
          cinemaName="Cinepax Packages Mall"
          seatsShown
        />
      </ul>,
    );
    expect(screen.getByText("Few seats left")).toBeTruthy();
    expect(
      screen.getByRole("link", {
        name: "7:30 PM, Few seats left, 2D, Urdu, Cinepax Packages Mall, opens the cinema's site in a new tab",
      }),
    ).toBeTruthy();
  });

  it("the name starts with the chip's own words, in their order (QA-07, WCAG 2.5.3)", () => {
    // 1:30 AM with a night, a hall and a seat state: everything the chip can show.
    for (const [locale, messages] of [
      ["en", en],
      ["ur", ur],
    ] as const) {
      const { container, unmount } = render(
        <LocaleProvider locale={locale} messages={messages}>
          <ul>
            <ShowtimeChip
              show={show("2026-12-04T20:30:00Z", {
                hall: "Screen 2",
                seats: { status: "sold_out", asOf: "2026-12-04T13:05:00Z" },
                bookingUrl: "https://cinema.example/book/7",
              })}
              cinemaName="Cinepax Packages Mall"
              seatsShown
            />
          </ul>
        </LocaleProvider>,
      );
      const link = container.querySelector("a")!;
      const words = (s: string) => s.replace(/[^\p{L}\p{M}\p{N}]+/gu, " ").trim();
      const seen = words(link.textContent!);
      expect(seen).toContain("Screen 2 " + messages.chip.soldOutLabel);
      expect(words(link.getAttribute("aria-label")!).startsWith(seen + " 2D "), seen).toBe(true);
      unmount();
    }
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
            cinemaName="Cinepax Packages Mall"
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
          cinemaName="Cinepax Packages Mall"
        />
        <ShowtimeChip
          show={show("2026-12-05T00:00:00Z", {
            id: "morning",
            bookingUrl: "https://cinema.example/book/6",
          })}
          cinemaName="Cinepax Packages Mall"
        />
      </ul>,
    );
    expect(
      screen.getByRole("link", {
        name: "1:30 AM, Fri night, 2D, Urdu, Cinepax Packages Mall, opens the cinema's site in a new tab",
      }),
    ).toBeTruthy();
    expect(screen.getByText("Fri night")).toBeTruthy(); // the variant is the group's label
    expect(
      screen.getByRole("link", {
        name: "5:00 AM, 2D, Urdu, Cinepax Packages Mall, opens the cinema's site in a new tab",
      }),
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

  it("cinema rows: no seat line while seats are off; area and distance; no Directions", () => {
    render(
      <CinemaShowtimeList
        groups={[
          { cinema: { ...PACKAGES, chain: "cinepax" }, showtimes: [show("2026-11-30T14:30:00Z")] },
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
    expect(first?.querySelector("img")?.getAttribute("src")).toBe("/logos/cinepax.webp");
    expect(second?.querySelector("img")).toBeNull();
    // Seats are off for the site (SEATS_ENABLED): neither cinema has a seat line.
    for (const row of [first, second])
      expect((row as HTMLElement).textContent).not.toMatch(/seat/i);
    // The qualifier is in the text, not a tooltip (design.md §F.12).
    expect(within(second as HTMLElement).getByText("1.0 km").parentElement?.textContent).toBe(
      "1.0 km · approx. straight-line distance",
    );
    expect(screen.queryByRole("link", { name: /Directions/ })).toBeNull();
    expect(
      within(first as HTMLElement)
        .getByRole("link", { name: "cinepax packages mall" })
        .getAttribute("href"),
    ).toBe("/cinemas/cinepax-packages-mall");
  });

  it("cinema rows: 8, then Show all N cinemas, which moves focus to the first one added", () => {
    const groups = Array.from({ length: 10 }, (_, i) => ({
      cinema: cinema(`cinema-${String(i).padStart(2, "0")}`, 31, 74),
      showtimes: [show("2026-11-30T14:30:00Z")],
    }));
    render(<CinemaShowtimeList groups={groups} cityName="Lahore" />);
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(8);
    fireEvent.click(screen.getByRole("button", { name: "Show all 10 cinemas" }));
    expect(screen.getAllByRole("heading", { level: 3 })).toHaveLength(10);
    expect(screen.queryByRole("button", { name: /Show all/ })).toBeNull();
    expect(document.activeElement?.textContent).toBe("cinema 08");
  });

  it("variants: one label per variant; the same time in two variants is two chips", () => {
    const shows = [
      show("2026-11-30T16:30:00Z", { format: "3D", language: "en", bookingUrl: "https://x/1" }),
      show("2026-11-30T14:30:00Z", { bookingUrl: "https://x/2" }),
      show("2026-11-30T16:30:00Z", { bookingUrl: "https://x/3" }),
      show("2026-11-30T18:30:00Z", { format: "other", language: "other" }),
    ];
    expect(byVariant(shows, en).map((g) => [g.label, g.shows.length])).toEqual([
      ["2D · Urdu", 2],
      ["3D · English", 1],
      ["", 1], // nothing known: no label, never a blank one
    ]);
    const { container } = render(
      <ShowtimeGroups shows={shows} cinemaName="Cinepax Packages Mall" listLabel="Showtimes" />,
    );
    expect(
      [...container.querySelectorAll(".showtime-group-label")].map((e) => e.textContent),
    ).toEqual(["2D · Urdu", "3D · English"]);
    expect(screen.getAllByRole("list").map((l) => l.getAttribute("aria-label"))).toEqual([
      "Showtimes, 2D · Urdu",
      "Showtimes, 3D · English",
      "Showtimes",
    ]);
    // 9:30 PM twice: once per variant, each its own link.
    expect(
      screen.getAllByRole("link", { name: /^9:30 PM/ }).map((l) => l.getAttribute("href")),
    ).toEqual(["https://x/3", "https://x/1"]);
    cleanup();
    // One variant: its label once.
    const one = render(
      <ShowtimeGroups shows={shows.slice(1, 3)} cinemaName="x" listLabel="Showtimes" />,
    );
    expect(one.container.querySelectorAll(".showtime-group-label")).toHaveLength(1);
  });
});

describe("StaleNote and StaleFlag (ui.md §5.5; design.md M11)", () => {
  it("the flag beside a cinema's name: only when its times are over 6 hours old", () => {
    const hoursAgo = (h: number) => new Date(Date.now() - h * 3_600_000).toISOString();
    const { container, rerender } = render(<StaleFlag lastScrapedAt={hoursAgo(1)} />);
    expect(container.textContent).toBe("");
    rerender(<StaleFlag lastScrapedAt={hoursAgo(7)} />);
    expect(container.textContent).toMatch(/^ \(times may be old\) Last updated .+ PKT$/);
  });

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
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-30T10:00:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });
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
        url.startsWith("/api/v1/days?")
          ? new Response("not found", { status: 404 }) // an older API: every day shows
          : Response.json(payload),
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
    // The heading itself; its city follows once the router has the new address.
    expect(document.activeElement?.tagName).toBe("H2");
    expect(document.activeElement?.textContent).toMatch(/^Showtimes in /);
  });

  it("without a location: earliest show first; no filters or midnight line; one note line", async () => {
    const PACKAGES_FRESH = { ...PACKAGES, lastScrapedAt: "2026-11-30T14:08:00Z" };
    const { ui } = setup({
      ...payload,
      data: {
        ...payload.data,
        cinemas: [
          { ...payload.data.cinemas[0], cinema: PACKAGES_FRESH },
          {
            ...payload.data.cinemas[1],
            cinema: { ...TOWNSHIP, lastScrapedAt: "2026-11-30T13:00:00Z" },
          },
        ],
      },
    });
    render(ui(<MovieShowtimes slug="sanjog-2026" title="Sanjog" />));
    await screen.findAllByRole("heading", { level: 3 });
    expect(
      screen.getAllByRole("heading", { level: 3 }).map((h) => h.querySelector("a")?.textContent),
    ).toEqual([
      "cinestar township lahore", // 6:30 PM
      "cinepax packages mall", // 7:30 PM
    ]);
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(screen.queryByText(en.dates.midnight)).toBeNull();
    expect(screen.queryByText(/^By cinema/)).toBeNull();
    // One line: the source, the newest update among the listed cinemas, the reminder.
    expect(screen.getByText(/^Times from each cinema/).textContent).toBe(
      "Times from each cinema's website · as of 7:08 PM PKT · confirm when you book",
    );
    // No /days (an older API): Today, Tomorrow, then the calendar.
    expect(
      within(screen.getByRole("navigation", { name: "Date" })).getAllByRole("button"),
    ).toHaveLength(3);
    fireEvent.click(screen.getByRole("button", { name: "Tomorrow" }));
    expect(nav.replace).toHaveBeenLastCalledWith(
      expect.stringMatching(/[?&]date=\d{4}-\d{2}-\d{2}/),
    );
  });

  it("the day strip uses the movie's days in the scope; the calendar reaches the rest", async () => {
    const today = pktDate();
    const fetchMock = vi.fn<(url: string) => Promise<Response>>((url) =>
      Promise.resolve(
        Response.json(
          url.startsWith("/api/v1/days?")
            ? { data: [{ date: today, movies: 1, cinemas: 2 }], meta: {} }
            : payload,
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
    const strip = await screen.findByRole("navigation", { name: "Date" });
    await screen.findByRole("button", { name: "More dates" });
    expect(within(strip).getAllByRole("button")).toHaveLength(3); // Today, Tomorrow, Choose
    expect(fetchMock.mock.calls.map((c) => c[0])).toContain(
      "/api/v1/days?movie=sanjog-2026&city=lahore",
    );
  });

  it("no showtimes → the empty-day message, and no note line", async () => {
    const { ui } = setup({ data: { ...payload.data, cinemas: [] }, meta: payload.meta });
    render(ui(<MovieShowtimes slug="sanjog-2026" title="Sanjog" />));
    expect(
      await screen.findByText(
        (_, el) =>
          el?.textContent ===
          "Sanjog has no showtimes listed in Lahore today. Cinemas publish their schedules at different times, so try another day.",
        { selector: "p" },
      ),
    ).toBeTruthy();
    expect(screen.queryByText(/^Times from each cinema/)).toBeNull();
  });

  it("late evening, nothing left today: tomorrow's showtimes, and Today still selectable", async () => {
    const today = pktDate();
    const tomorrow = addDays(today, 1);
    const fetchMock = vi.fn<(url: string) => Promise<Response>>((url) =>
      Promise.resolve(
        Response.json(
          url.startsWith("/api/v1/days?")
            ? { data: [], meta: {} }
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
      await screen.findByText(
        (_, el) =>
          el?.textContent === "No more shows of Sanjog today in Lahore. Showing tomorrow's.",
        { selector: "p" },
      ),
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
      dates: [today],
    };
    render(ui(<MovieShowtimes slug="sanjog-2026" title="Sanjog" initial={initial as never} />));
    // Synchronous: in the first render, as in the server's HTML.
    expect(screen.getByRole("heading", { level: 2, name: "Showtimes in all cities" })).toBeTruthy();
    expect(screen.getAllByRole("heading", { level: 4 }).map((h) => h.textContent)).toEqual([
      "cinestar township lahore",
      "cinepax packages mall",
    ]);
    // The strip from the server's dates: Today, Tomorrow, the calendar.
    expect(
      within(screen.getByRole("navigation", { name: "Date" })).getAllByRole("button"),
    ).toHaveLength(3);
    // Only the "More movies" row asks for anything: the showtimes and dates come from the server.
    expect(
      fetchMock.mock.calls.map((c) => c[0]).filter((u) => !u.startsWith("/api/v1/movies?")),
    ).toEqual([]);
  });

  it("server data is for All cities only: a saved city loads its own showtimes", async () => {
    const { fetchMock, ui } = setup(payload);
    const today = pktDate();
    const initial = {
      days: [{ data: { ...payload.data, city: undefined, date: today }, meta: payload.meta }],
      dates: null,
    };
    render(ui(<MovieShowtimes slug="sanjog-2026" title="Sanjog" initial={initial as never} />));
    expect(
      await screen.findByRole("heading", { level: 2, name: "Showtimes in Lahore" }),
    ).toBeTruthy();
    const url = String(fetchMock.mock.calls.find((c) => c[0].includes("/showtimes?"))?.[0]);
    expect(url).toBe(`/api/v1/movies/sanjog-2026/showtimes?city=lahore&date=${today}`);
  });

  it("ends with a row of the scope's other movies on the day shown, most cinemas first", async () => {
    const { fetchMock, ui } = setup(payload);
    const item = (slug: string, title: string, cinemaIds: string[]) => ({
      id: slug,
      slug,
      title,
      genres: [],
      languages: [],
      cinemaIds,
      poster: null,
    });
    const list = [
      item("sanjog-2026", "Sanjog", ["a", "b", "c"]),
      item("dune-3", "Dune: Part Three", ["a"]),
      item("superman-2025", "Superman", ["a", "b"]),
    ];
    fetchMock.mockImplementation((url) =>
      Promise.resolve(
        url.startsWith("/api/v1/days?")
          ? new Response("not found", { status: 404 })
          : url.startsWith("/api/v1/movies?")
            ? Response.json({ data: list, meta: { generatedAt: "" } })
            : Response.json(payload),
      ),
    );
    const day = addDays(pktDate(), 2);
    nav.search = `date=${day}`;
    render(ui(<MovieShowtimes slug="sanjog-2026" title="Sanjog" />));
    const row = await screen.findByRole("region", { name: "More movies in Lahore" });
    // The page's own movie is left out; the rest open in the same city, on the same day.
    const links = within(row).getAllByRole("link");
    expect(links.map((l) => l.getAttribute("href"))).toEqual([
      `/movies/superman-2025?city=lahore&date=${day}`,
      `/movies/dune-3?city=lahore&date=${day}`,
    ]);
    expect(fetchMock.mock.calls.map((c) => c[0])).toContain(
      `/api/v1/movies?city=lahore&date=${day}`,
    );
    expect(screen.queryByRole("link", { name: /All movies in/ })).toBeNull();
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

/** The first element in a server page's tree that `match` accepts (nothing is rendered). */
function find(node: ReactNode, match: (el: PageElement) => boolean): PageElement {
  const queue: ReactNode[] = [node];
  while (queue.length > 0) {
    const next = queue.shift();
    if (Array.isArray(next)) queue.push(...(next as ReactNode[]));
    else if (isValidElement<PageProps>(next)) {
      if (match(next)) return next;
      queue.push(next.props.children);
    }
  }
  throw new Error("no such element on the page");
}
type PageProps = Record<string, unknown> & { children?: ReactNode };
type PageElement = ReactElement<PageProps>;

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

  it("an API failure is an error, not a 404", async () => {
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

  it("nothing left today: the server loads tomorrow's showtimes; and the movie's days", async () => {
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
      if (url.includes("/days?")) return Promise.resolve(Response.json({ data: [], meta: {} }));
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
        "/api/v1/days?movie=sanjog-2026",
      ]),
    );
    expect(urls.some((u) => u.startsWith("/api/v1/movies?"))).toBe(false); // no "Also showing" list
    // Next keeps the movie's details, never its times or days (QA-04).
    for (const [url, init] of fetchMock.mock.calls as unknown as [string, { next: unknown }][])
      expect(init.next, url).toEqual({ revalidate: /showtimes|days/.test(url) ? 0 : 300 });
  });

  it.each([
    [1920, "detail-backdrop"],
    [1280, "detail-backdrop"], // all TMDB has for some films (Dar-e-Nijaat, 2027-01-01)
    [1279, "detail-ambience"],
    [null, "detail-ambience"],
  ])("a backdrop %s wide: the header shows %s, and one image goes first", async (width, shown) => {
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    vi.stubEnv("NEXT_PUBLIC_IMAGE_BASE", "https://img.example.test/img");
    const stem = "movies/6b08dee190bcf1349ae4a3f2";
    const movie = {
      ...MOVIE,
      poster: { key: `${stem}/poster-0a1b2c3d`, width: 780, height: 1170 },
      ...(width
        ? { backdrop: { key: `${stem}/backdrop-0a1b2c3d`, width, height: (width * 9) / 16 } }
        : {}),
    };
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) =>
        Promise.resolve(
          /showtimes|days/.test(url)
            ? new Response("", { status: 503 })
            : Response.json({ data: movie, meta: {} }),
        ),
      ),
    );
    const page = await moviePage.default({
      params: Promise.resolve({ slug: "sanjog-2026" }),
    } as never);
    const art = find(page, (el) => el.type === DetailBackdrop);
    const poster = find(page, (el) => "priority" in el.props);
    const { container } = render(art);
    const img = container.querySelector("img");
    expect(img?.className).toBe(shown);
    // The page and the header picture follow the same rule: never two high priorities, or none.
    expect(img?.getAttribute("fetchpriority") === "high").toBe(shown === "detail-backdrop");
    expect(poster.props.priority).toBe(shown !== "detail-backdrop");
  });

  it("renders bookings per request so cached HTML cannot advertise expired times", () => {
    expect(moviePage.revalidate).toBe(0);
  });
});
