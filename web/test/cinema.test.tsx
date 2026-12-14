import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** P3-08: the cinema page (info, directions, as-of, date switcher) and /near-me. */

const nav = vi.hoisted(() => ({
  search: "",
  path: "/cinemas/cinestar-township-lahore",
  replace: vi.fn(),
}));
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
const { directionsUrl } = await import("../src/lib/maps");
const { pktDate, addDays } = await import("../src/lib/time");
const { LocationProvider } = await import("../src/features/location/LocationProvider");
const { STORAGE_KEY } = await import("../src/features/location/storage");
const { CinemaProgramme } = await import("../src/components/CinemaProgramme");
const { CinemaShowtimes } = await import("../src/components/CinemaShowtimes");
const { MIDNIGHT_NOTE } = await import("../src/components/DateTabs");
const { NearMe } = await import("../src/components/NearMe");
const { PageScopeProvider, useCityMenuOpener } = await import("../src/features/location/PageScope");
const { useLocation } = await import("../src/features/location/useLocation");

/**
 * The nav's part in Near me (design.md §G.2): "Choose a city" opens the nav's city menu, and a
 * city picked there is saved by the nav. This stands in for that menu.
 */
function FakeNavMenu({ onOpen }: { onOpen: () => void }) {
  const loc = useLocation();
  useCityMenuOpener(onOpen);
  return (
    <button type="button" onClick={() => loc.pickCity("karachi")}>
      Nav: Karachi
    </button>
  );
}

function nearMe(onOpen = () => undefined) {
  return providers()(
    <PageScopeProvider>
      <FakeNavMenu onOpen={onOpen} />
      <NearMe />
    </PageScopeProvider>,
  );
}
const cinemaPage = await import("../src/app/cinemas/[id]/page");
type Cinema = import("../src/lib/types").Cinema;
type Movie = import("../src/lib/types").Movie;
type Showtime = import("../src/lib/types").Showtime;

const KEY = (i: number) =>
  `movies/${i.toString(16).padStart(24, "0")}/poster-${i.toString(16).padStart(8, "0")}`;

function movie(i: number): Movie {
  return {
    id: i.toString(16).padStart(24, "0"),
    slug: `film-${i}`,
    title: `Film ${i}`,
    genres: [],
    languages: [],
    rating: {},
    poster: { key: KEY(i), width: 780, height: 1170 },
    matchStatus: "matched",
    nowShowing: true,
  };
}

let n = 0;
const show = (startsAt = "2026-11-30T14:30:00Z"): Showtime => {
  n += 1;
  return {
    id: n.toString(16).padStart(40, "0"),
    cinemaId: "x",
    movieId: "x",
    startsAt,
    format: "2D",
    language: "ur",
    seats: { status: "unknown" },
    status: "active",
    cinema: { name: "x", city: "lahore" },
    movie: { title: "x", slug: "x", posterKey: null, genres: [] },
  };
};

function cinema(id: string, lat: number, lng: number, city = "lahore"): Cinema {
  return {
    id,
    chain: "x",
    name: id.replace(/-/g, " "),
    city,
    address: `${city} address`,
    websiteUrl: "https://cinema.example",
    facilities: [],
    seatsEnabled: false,
    health: { status: "ok" },
    lastScrapedAt: "2026-11-30T14:08:00Z",
    location: { lat, lng },
  };
}

const TOWNSHIP = cinema("cinestar-township-lahore", 31.450402964635277, 74.31080216763247);
const PACKAGES = cinema("cinepax-packages-mall", 31.47168923714777, 74.35692149646812);
const EMPORIUM = cinema("universal-emporium-mall-lahore", 31.467151031607372, 74.26677349646782);
const OCEAN = cinema("cinepax-ocean-mall", 24.82401989059472, 67.03598697114558, "karachi");

function providers() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return function withProviders(node: ReactNode) {
    return (
      <QueryClientProvider client={client}>
        <LocationProvider cities={CITIES}>{node}</LocationProvider>
      </QueryClientProvider>
    );
  };
}

function stubApi(handler: (url: string) => unknown) {
  const fetchMock = vi.fn<(url: string) => Promise<Response>>((url) =>
    Promise.resolve(Response.json(handler(url))),
  );
  vi.stubGlobal("fetch", fetchMock);
  return fetchMock;
}

beforeEach(() => {
  nav.search = "";
  nav.replace.mockClear();
  localStorage.clear();
  vi.stubEnv("NEXT_PUBLIC_IMAGE_BASE", "https://img.example.test/img");
  vi.stubEnv("NEXT_PUBLIC_IMAGES_ENABLED", "true");
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
});

describe("directions link", () => {
  it("OpenStreetMap at the cinema with a marker, zoom 17", () => {
    expect(directionsUrl(PACKAGES.location)).toBe(
      "https://www.openstreetmap.org/?mlat=31.471689&mlon=74.356921#map=17/31.471689/74.356921",
    );
  });
});

describe("poster budget", () => {
  it("CinemaProgramme shows at most `posters` images", () => {
    const groups = Array.from({ length: 14 }, (_, i) => ({
      movie: movie(i + 1),
      showtimes: [show()],
    }));
    const { container } = render(
      <CinemaProgramme groups={groups} posterSet="small" posters={12} bookOn="CineStar" />,
    );
    expect(container.querySelectorAll("img")).toHaveLength(12);
    for (const img of container.querySelectorAll("img"))
      expect(img.getAttribute("srcset")).toMatch(/-w185\.webp 185w$/); // w185 only (§4.4)
    expect(screen.getByRole("link", { name: "Film 14" })).toBeTruthy(); // still listed
  });

  it("as cards (the cinema page): the same limit, the facts, and no poster column past it", () => {
    const groups = Array.from({ length: 3 }, (_, i) => ({
      movie: {
        ...movie(i + 1),
        runtimeMin: 126,
        genres: ["comedy"],
        rating: { certification: "U" },
      },
      showtimes: [show()],
    }));
    const { container } = render(
      <CinemaProgramme groups={groups} posterSet="small" posters={2} bookOn="CineStar" cards />,
    );
    const cards = container.querySelectorAll(".programme-card");
    expect(cards).toHaveLength(3);
    expect(container.querySelectorAll("img")).toHaveLength(2);
    expect([...cards].map((c) => c.hasAttribute("data-poster"))).toEqual([true, true, false]);
    const details = within(cards[0] as HTMLElement).getByRole("list", { name: "Details" });
    expect(details.textContent).toBe("Rated U2h 6mComedy");
    expect(
      within(cards[2] as HTMLElement).getByRole("list", { name: "Showtimes of Film 3" }),
    ).toBeTruthy();
  });
});

describe("cinema page", () => {
  it("info, directions, website, updated time; today's programme from the server", async () => {
    const today = pktDate();
    const fetchMock = stubApi((url) =>
      url.includes("/showtimes?")
        ? {
            data: {
              cinema: TOWNSHIP,
              date: today,
              movies: [{ movie: movie(1), showtimes: [show()] }],
            },
            meta: {},
          }
        : { data: [PACKAGES, TOWNSHIP], meta: {} },
    );
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    const ui = providers();
    render(ui(await cinemaPage.default({ params: Promise.resolve({ id: TOWNSHIP.id }) } as never)));
    expect(
      screen.getByRole("heading", { level: 1, name: "cinestar township lahore" }),
    ).toBeTruthy();
    expect(screen.getByRole("link", { name: "Directions" }).getAttribute("href")).toBe(
      directionsUrl(TOWNSHIP.location),
    );
    expect(screen.getByRole("link", { name: "Cinema website" }).getAttribute("target")).toBe(
      "_blank",
    );
    expect(screen.getByText(/^Showtimes as of/).textContent).toBe("Showtimes as of 7:08 PM PKT");
    expect(screen.getByText(MIDNIGHT_NOTE)).toBeTruthy();
    expect(screen.queryByText(/seat/i)).toBeNull(); // seats are off for the site
    expect(screen.getByText(/Confirm when you book/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Film 1" })).toBeTruthy();
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([
      "https://api.example.test/api/v1/cinemas", // the enabled list, not /cinemas/:id
      // the PKT date is in the URL: each day has its own cache entry (the midnight fix)
      `https://api.example.test/api/v1/cinemas/cinestar-township-lahore/showtimes?date=${today}`,
    ]); // no browser fetch for today: the server data is used
  });

  it("another date loads in the browser from the same-origin API", async () => {
    const today = pktDate();
    const fetchMock = stubApi(() => ({
      data: { cinema: TOWNSHIP, date: "x", movies: [] },
      meta: {},
    }));
    const ui = providers();
    render(
      ui(
        <CinemaShowtimes
          cinema={TOWNSHIP}
          today={{
            data: { cinema: TOWNSHIP, date: today, movies: [] },
            meta: { generatedAt: "x" },
          }}
        />,
      ),
    );
    fireEvent.click(screen.getByRole("button", { name: "Tomorrow" }));
    expect(nav.replace).toHaveBeenLastCalledWith(
      `/cinemas/cinestar-township-lahore?date=${addDays(today, 1)}`,
    );
    cleanup();
    render(ui(<CinemaShowtimes cinema={TOWNSHIP} today={null} />));
    await waitFor(() => expect(fetchMock).toHaveBeenCalled());
    expect(String(fetchMock.mock.calls.at(-1)?.[0])).toBe(
      `/api/v1/cinemas/cinestar-township-lahore/showtimes?date=${addDays(today, 1)}`,
    );
  });

  it("a stale note only by age (not health); an empty day says so", async () => {
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    const old = new Date(Date.now() - 7 * 60 * 60_000).toISOString();
    const stale = { ...TOWNSHIP, lastScrapedAt: old };
    stubApi((url) =>
      url.includes("/showtimes?")
        ? { data: { cinema: stale, date: pktDate(), movies: [] }, meta: {} }
        : { data: [stale], meta: {} },
    );
    render(
      providers()(
        await cinemaPage.default({ params: Promise.resolve({ id: TOWNSHIP.id }) } as never),
      ),
    );
    expect(screen.getByRole("note").textContent).toMatch(/^Last updated .*Times may have changed/);
    expect(screen.getByText(/^No shows today yet\. Times are usually published/)).toBeTruthy();
  });

  it("a recent cinema has no stale note, even after a failed run", async () => {
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    const fresh = {
      ...TOWNSHIP,
      lastScrapedAt: new Date().toISOString(),
      health: { status: "failed" as const },
    };
    stubApi((url) =>
      url.includes("/showtimes?")
        ? { data: { cinema: fresh, date: pktDate(), movies: [] }, meta: {} }
        : { data: [fresh], meta: {} },
    );
    render(
      providers()(
        await cinemaPage.default({ params: Promise.resolve({ id: TOWNSHIP.id }) } as never),
      ),
    );
    expect(screen.queryByRole("note")).toBeNull();
  });

  it("a disabled cinema is a 404 even while /cinemas/:id still has a cached copy", async () => {
    // P4-05 drill: Next caches only 200 responses, so a stale /cinemas/:id answer outlives the
    // cinema being disabled. The page must decide from the enabled list instead.
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    const fetchMock = stubApi(
      (url) =>
        url.endsWith("/api/v1/cinemas")
          ? { data: [PACKAGES, TOWNSHIP], meta: {} } // Emporium disabled: not listed
          : { data: EMPORIUM, meta: {} }, // the stale single-cinema copy
    );
    await expect(
      cinemaPage.default({ params: Promise.resolve({ id: EMPORIUM.id }) } as never),
    ).rejects.toThrow("NEXT_NOT_FOUND");
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([
      "https://api.example.test/api/v1/cinemas",
    ]);
  });

  it("an API failure is an error, not a 404", async () => {
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(new Response("", { status: 500 }))),
    );
    await expect(
      cinemaPage.default({ params: Promise.resolve({ id: TOWNSHIP.id }) } as never),
    ).rejects.toThrow("API 500");
  });

  it("unknown → 404; malformed → 404 with no API call", async () => {
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    const fetchMock = stubApi(() => ({ data: [PACKAGES, TOWNSHIP], meta: {} }));
    await expect(
      cinemaPage.default({ params: Promise.resolve({ id: "nowhere" }) } as never),
    ).rejects.toThrow("NEXT_NOT_FOUND");
    fetchMock.mockClear();
    await expect(
      cinemaPage.default({ params: Promise.resolve({ id: "Bad_ID" }) } as never),
    ).rejects.toThrow("NEXT_NOT_FOUND");
    expect(fetchMock).not.toHaveBeenCalled();
  });
});

describe("/near-me", () => {
  it("before permission: an explanation, Use my location, and Choose a city opens the nav's menu; no request", () => {
    const fetchMock = stubApi(() => ({}));
    const onOpen = vi.fn();
    render(nearMe(onOpen));
    expect(screen.getByText(/stays on this device/)).toBeTruthy();
    expect(screen.getByRole("button", { name: "Use my location" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Choose a city" }));
    expect(onOpen).toHaveBeenCalledTimes(1);
    // No second city list on the page (design.md §0.3).
    expect(screen.queryByRole("button", { name: "Karachi" })).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("denied: a message; a city chosen in the nav lists its cinemas by distance from its centre", async () => {
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: (_ok: unknown, fail: (e: unknown) => void) =>
          fail({ code: 1, message: "", PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 }),
      },
    });
    stubApi(() => ({ data: [PACKAGES, OCEAN, TOWNSHIP, EMPORIUM], meta: {} }));
    render(nearMe());
    fireEvent.click(screen.getByRole("button", { name: "Use my location" }));
    await waitFor(() =>
      expect(
        screen.getByText("Location permission was denied. Choose a city instead."),
      ).toBeTruthy(),
    );
    fireEvent.click(screen.getByRole("button", { name: "Nav: Karachi" }));
    await waitFor(() =>
      expect(screen.getAllByRole("heading", { level: 2 })[0]?.textContent).toBe(
        "cinepax ocean mall",
      ),
    );
    expect(screen.getByText("Nearest first, from the centre of Karachi.")).toBeTruthy();
  });

  it("with a location: nearest first, showtimes load only when opened, text only, coordinates never sent", async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        point: { lat: 31.45, lng: 74.3 },
        citySlug: "lahore",
        source: "gps",
        savedAt: "x",
      }),
    );
    const fetchMock = stubApi((url) =>
      url === "/api/v1/cinemas"
        ? { data: [PACKAGES, OCEAN, TOWNSHIP, EMPORIUM], meta: {} }
        : {
            data: {
              cinema: TOWNSHIP,
              date: pktDate(),
              movies: Array.from({ length: 7 }, (_, i) => ({
                movie: movie(i + 1),
                showtimes: [show()],
              })),
            },
            meta: {},
          },
    );
    const { container } = render(providers()(<NearMe />));
    await waitFor(() => expect(screen.getAllByRole("heading", { level: 2 })).toHaveLength(4));
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "cinestar township lahore",
      "universal emporium mall lahore",
      "cinepax packages mall",
      "cinepax ocean mall",
    ]);
    // The distance always carries its qualifier in the text (design.md §F.12).
    expect(screen.getAllByText("· approx. straight-line distance", { exact: false })).toHaveLength(
      4,
    );
    expect(screen.getByText("1.0 km")).toBeTruthy();
    expect(screen.getAllByRole("link", { name: "Directions" })).toHaveLength(4);
    expect(fetchMock.mock.calls.map((c) => String(c[0]))).toEqual(["/api/v1/cinemas"]);

    const details = container.querySelector("details") as HTMLDetailsElement;
    details.open = true;
    fireEvent(details, new Event("toggle"));
    await waitFor(() => expect(screen.getByRole("link", { name: "Film 7" })).toBeTruthy());
    expect(container.querySelectorAll("img")).toHaveLength(0); // text only (ui.md §4.5)
    const urls = fetchMock.mock.calls.map((c) => String(c[0]));
    expect(urls).toEqual([
      "/api/v1/cinemas",
      `/api/v1/cinemas/cinestar-township-lahore/showtimes?date=${pktDate()}`,
    ]);
    for (const url of urls) expect(url).not.toMatch(/31\.45|74\.3\b|lat|lng/);
  });
});
