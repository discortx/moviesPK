import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { join } from "node:path";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** P3-06: city list, filters, grid (18 + "Show more"), city view and panel (plan §9.3,
 * §11.3.4). */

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
const { MovieGrid, PAGE_SIZE } = await import("../src/components/MovieGrid");
const { CityView } = await import("../src/components/CityView");
const { CityPanel } = await import("../src/components/CityPanel");
const { LocationProvider } = await import("../src/features/location/LocationProvider");
const { STORAGE_KEY } = await import("../src/features/location/storage");
const filters = await import("../src/features/movies/filters");
const { CityMovies } = await import("../src/components/CityMovies");
const { pktDate } = await import("../src/lib/time");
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

describe("MovieGrid", () => {
  it("a filter updates the URL and the results", () => {
    render(<MovieGrid movies={SAMPLE} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(3);
    fireEvent.change(screen.getByLabelText("Format"), { target: { value: "3D" } });
    expect(nav.replace).toHaveBeenLastCalledWith("/lahore?format=3D");
    cleanup();
    render(<MovieGrid movies={SAMPLE} />); // the router re-renders with the new URL
    expect(screen.getAllByRole("listitem").map((li) => li.textContent)).toEqual([
      expect.stringContaining("Hexed"),
    ]);
    expect(screen.getByRole("status").textContent).toBe("1 of 3 movies match");
  });

  it("a reload keeps the state: filters are read from the URL", () => {
    nav.search = "lang=pa";
    render(<MovieGrid movies={SAMPLE} />);
    expect((screen.getByLabelText("Language") as HTMLSelectElement).value).toBe("pa");
    expect(screen.getAllByRole("listitem")).toHaveLength(1);
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/lahore");
  });

  it("at most 18 posters, then 18 more per Show more", () => {
    const many = Array.from({ length: 40 }, (_, i) => movie(i + 1));
    render(<MovieGrid movies={many} />);
    expect(screen.getAllByRole("listitem")).toHaveLength(PAGE_SIZE);
    fireEvent.click(screen.getByRole("button", { name: "Show more (22 more)" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(36);
    fireEvent.click(screen.getByRole("button", { name: "Show more (4 more)" }));
    expect(screen.getAllByRole("listitem")).toHaveLength(40);
    expect(screen.queryByRole("button", { name: /Show more/ })).toBeNull();
  });

  it("posters use w185/w342 only; two eager, the first with high priority, the rest lazy", () => {
    vi.stubEnv("NEXT_PUBLIC_IMAGE_BASE", "https://img.example.test/img");
    vi.stubEnv("NEXT_PUBLIC_IMAGES_ENABLED", "true");
    const withPosters = Array.from({ length: 8 }, (_, i) =>
      movie(i + 1, {
        poster: {
          key: `movies/${(i + 1).toString(16).padStart(24, "0")}/poster-0000000${i}`,
          width: 780,
          height: 1170,
        },
      }),
    );
    const { container } = render(<MovieGrid movies={withPosters} />);
    const imgs = [...container.querySelectorAll("img")];
    expect(imgs).toHaveLength(8);
    for (const img of imgs) {
      expect(img.getAttribute("srcset")).toMatch(/-w185\.webp 185w, .*-w342\.webp 342w$/);
      expect(img.getAttribute("srcset")).not.toContain("780");
      expect(img.getAttribute("width")).toBe("780");
    }
    // Only the first poster (the likely LCP element) is high priority.
    expect(imgs.map((i) => i.getAttribute("fetchpriority"))).toEqual([
      "high",
      ...Array(7).fill(null),
    ]);
    expect(imgs.map((i) => i.getAttribute("loading"))).toEqual([
      "eager",
      "eager",
      ...Array(6).fill("lazy"),
    ]);
  });

  it("no match → a message, not an empty grid", () => {
    nav.search = "genre=horror&lang=pa";
    render(<MovieGrid movies={SAMPLE} />);
    expect(screen.getByText("No movie matches these filters.")).toBeTruthy();
  });
});

describe("CityView (server) and CityPanel", () => {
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

  it("renders real-shaped data with the cinema count and as-of time", async () => {
    const fetchMock = api((url) =>
      url.includes("/movies")
        ? Response.json({ data: SAMPLE, meta: { generatedAt: "2026-11-30T14:00:00Z" } })
        : Response.json({
            data: [{ id: "a" }, { id: "b" }, { id: "c" }],
            meta: { generatedAt: "2026-11-30T14:00:00Z", dataAsOf: "2026-11-30T14:08:00Z" },
          }),
    );
    render(wrap(await CityView({ city: lahore, heading: "Now showing in Lahore" })));
    expect(screen.getByRole("heading", { name: "Now showing in Lahore" })).toBeTruthy();
    expect(screen.getByText(/Today at 3 cinemas in Lahore · as of 7:08 PM PKT/)).toBeTruthy();
    for (const title of ["Sanjog", "Hexed", "Resident Evil"])
      expect(screen.getByText(title)).toBeTruthy();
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
    expect(screen.getByText(/No showtimes found for today in Lahore/)).toBeTruthy();
  });

  it("an explicit choice goes to that city; a saved city is only offered as a link", async () => {
    render(wrap(<CityPanel pageCity="lahore" />));
    fireEvent.change(screen.getByLabelText("City"), { target: { value: "karachi" } });
    expect(nav.push).toHaveBeenCalledWith("/karachi");
    cleanup();
    nav.push.mockClear();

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
      render(wrap(<CityPanel pageCity="lahore" />));
    });
    expect(nav.push).not.toHaveBeenCalled(); // no silent redirect
    const panel = screen.getByRole("region", { name: "Your city" });
    expect(within(panel).getByRole("link", { name: "Show Islamabad" }).getAttribute("href")).toBe(
      "/islamabad",
    );
  });
});

describe("CityMovies: a new PKT day after the page was built", () => {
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
          <CityMovies citySlug="lahore" cityName="Lahore" serverDate={SERVER_DAY} movies={[]} />,
        ),
      );
    });
    expect(screen.getByText(/No showtimes found for today in Lahore/)).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("after midnight: loads the new day by its date and replaces the empty list", async () => {
    at(AFTER_MIDNIGHT);
    const fetchMock = browserApi(() => envelope(SAMPLE));
    await act(async () => {
      render(
        wrap(
          <CityMovies citySlug="lahore" cityName="Lahore" serverDate={SERVER_DAY} movies={[]} />,
        ),
      );
    });
    expect(await screen.findByText("Hexed")).toBeTruthy();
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
          <CityMovies
            citySlug="lahore"
            cityName="Lahore"
            serverDate={SERVER_DAY}
            movies={SAMPLE}
          />,
        ),
      );
    });
    expect(screen.getByText("Sanjog")).toBeTruthy();
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("if the new day cannot be loaded, the server's list stays", async () => {
    at(AFTER_MIDNIGHT);
    browserApi(() => new Error("offline"));
    await act(async () => {
      render(
        wrap(
          <CityMovies
            citySlug="lahore"
            cityName="Lahore"
            serverDate={SERVER_DAY}
            movies={SAMPLE}
          />,
        ),
      );
    });
    expect(await screen.findByText("Sanjog")).toBeTruthy();
  });
});
