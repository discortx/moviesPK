import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** P3-09: search matching, local filtering while typing, `/search` on submit, and no API
 * call for a query shorter than 2 characters. */

const nav = vi.hoisted(() => ({ search: "", path: "/search", replace: vi.fn() }));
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
}));

const { CITIES } = await import("../src/lib/cities");
const { LocationProvider } = await import("../src/features/location/LocationProvider");
const { STORAGE_KEY } = await import("../src/features/location/storage");
const match = await import("../src/features/search/match");
const { SearchPage } = await import("../src/components/SearchPage");
type Movie = import("../src/lib/types").Movie;
type Cinema = import("../src/lib/types").Cinema;

const movie = (id: string, title: string, extra: Partial<Movie> = {}) => ({
  id: id.padStart(24, "0"),
  slug: title
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/-$/, ""),
  title,
  genres: [],
  languages: [],
  rating: {},
  poster: null,
  matchStatus: "matched",
  nowShowing: true,
  formats: ["2D"],
  cinemaIds: [],
  ...extra,
});

const cinema = (id: string, name: string): Cinema => ({
  id,
  chain: "x",
  name,
  city: "lahore",
  address: "Lahore",
  websiteUrl: "https://example.pk",
  facilities: [],
  seatsEnabled: false,
  health: { status: "ok" },
  location: { lat: 31.45, lng: 74.3 },
});

const LAHORE_MOVIES = [
  movie("1", "Avengers: Endgame Encore (Re-release)"),
  movie("2", "Sanjog"),
  movie("3", "Aag Lagay Basti Mein", { originalTitle: "آگ لگے بستی میں" }),
];
const LAHORE_CINEMAS = [
  cinema("cinestar-township-lahore", "CineStar Township"),
  cinema("cinepax-packages-mall", "Cinepax Packages Mall"),
];

const { addDays, pktDate } = await import("../src/lib/time");

let fetchMock: ReturnType<typeof vi.fn<(url: string) => Promise<Response>>>;

beforeEach(() => {
  nav.search = "";
  nav.replace.mockClear();
  localStorage.clear();
  // Most tests search one chosen city; "All cities" has its own test.
  localStorage.setItem(
    STORAGE_KEY,
    JSON.stringify({
      point: { lat: 31.5204, lng: 74.3587 },
      citySlug: "lahore",
      source: "city",
      savedAt: "x",
    }),
  );
  fetchMock = vi.fn<(url: string) => Promise<Response>>((url) => {
    if (url.startsWith("/api/v1/movies"))
      return Promise.resolve(Response.json({ data: LAHORE_MOVIES, meta: {} }));
    if (url.startsWith("/api/v1/cinemas"))
      return Promise.resolve(Response.json({ data: LAHORE_CINEMAS, meta: {} }));
    return Promise.resolve(
      Response.json({
        data: { query: "x", movies: [movie("9", "Avatar: Fire and Ash")], cinemas: [] },
        meta: {},
      }),
    );
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function renderSearch() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LocationProvider cities={CITIES}>
        <SearchPage />
      </LocationProvider>
    </QueryClientProvider>,
  );
}

const searchCalls = () =>
  fetchMock.mock.calls.map((c) => c[0]).filter((u) => u.startsWith("/api/v1/search"));

describe("matching (same rules as the API)", () => {
  it("normalizes and matches word prefixes", () => {
    expect(match.normalizeQuery("  AVENG   end ")).toBe("aveng end");
    expect(match.wordPrefixMatch("Avengers: Endgame Encore", "aveng")).toBe(true);
    expect(match.wordPrefixMatch("Avengers: Endgame Encore", "endg")).toBe(true);
    expect(match.wordPrefixMatch("Avengers: Endgame Encore", "ngers")).toBe(false);
    expect(match.wordPrefixMatch("CineStar Township", "township")).toBe(true);
    expect(match.wordPrefixMatch("Anything", "a")).toBe(false); // too short
    expect(match.wordPrefixMatch("(.*) test", "(.*")).toBe(true); // regex characters are text
    expect(match.searchable(" b ")).toBe(false);
  });
});

describe("SearchPage", () => {
  it("with no city chosen it searches every city: no city in any request", async () => {
    localStorage.clear();
    renderSearch();
    expect(screen.getByLabelText("Movie or cinema, in any city")).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Movie or cinema, in any city"), {
      target: { value: "sanjog" },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    await waitFor(() => expect(searchCalls()).toEqual(["/api/v1/search?q=sanjog"]));
    const lists = fetchMock.mock.calls.map((c) => c[0]).filter((u) => !u.includes("/search"));
    expect(lists.some((u) => u.includes("city="))).toBe(false);
  });

  it("typing filters the loaded city lists, with no search request", async () => {
    renderSearch();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3)); // the city's movies (today, tomorrow) and cinemas
    fireEvent.change(screen.getByLabelText("Movie or cinema in Lahore"), {
      target: { value: "aveng" },
    });
    expect(
      await screen.findByRole("link", { name: "Avengers: Endgame Encore (Re-release)" }),
    ).toBeTruthy();
    fireEvent.change(screen.getByLabelText("Movie or cinema in Lahore"), {
      target: { value: "township" },
    });
    expect(await screen.findByRole("link", { name: "CineStar Township" })).toBeTruthy();
    expect(screen.queryByRole("link", { name: /Avengers/ })).toBeNull();
    fireEvent.change(screen.getByLabelText("Movie or cinema in Lahore"), {
      target: { value: "آگ" },
    });
    expect(await screen.findByRole("link", { name: "Aag Lagay Basti Mein" })).toBeTruthy(); // original title
    expect(searchCalls()).toEqual([]);
    expect(fetchMock.mock.calls.map((c) => c[0]).sort()).toEqual([
      "/api/v1/cinemas?city=lahore",
      "/api/v1/movies?city=lahore",
      `/api/v1/movies?city=lahore&date=${addDays(pktDate(), 1)}`,
    ]);
  });

  it("groups with counts, the match highlighted, cinemas with their area; a clear no-results text", async () => {
    const { container } = renderSearch();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
    fireEvent.change(screen.getByLabelText("Movie or cinema in Lahore"), {
      target: { value: "cine" },
    });
    const heading = await screen.findByRole("heading", { name: "Cinemas (2)" });
    expect(heading).toBeTruthy();
    expect([...container.querySelectorAll("mark")].map((m) => m.textContent)).toEqual([
      "Cine",
      "Cine",
    ]);
    expect(screen.getAllByText("Lahore")).toHaveLength(2); // no area in the address: the city
    fireEvent.change(screen.getByLabelText("Movie or cinema in Lahore"), {
      target: { value: "endg" },
    });
    expect(await screen.findByRole("heading", { name: "Movies (1)" })).toBeTruthy();
    expect(container.querySelector("mark")?.textContent).toBe("Endg"); // a later word
    fireEvent.change(screen.getByLabelText("Movie or cinema in Lahore"), {
      target: { value: "zzz" },
    });
    expect(await screen.findByText("No movies or cinemas match “zzz”.")).toBeTruthy();
    expect(screen.getByRole("link", { name: /browse what's showing in Lahore/ })).toBeTruthy();
  });

  it("nothing left today: typing searches tomorrow's list", async () => {
    fetchMock.mockImplementation((url) => {
      if (url === "/api/v1/movies?city=lahore")
        return Promise.resolve(Response.json({ data: [], meta: {} }));
      if (url.startsWith("/api/v1/movies?city=lahore&date="))
        return Promise.resolve(Response.json({ data: LAHORE_MOVIES, meta: {} }));
      return Promise.resolve(Response.json({ data: LAHORE_CINEMAS, meta: {} }));
    });
    renderSearch();
    fireEvent.change(screen.getByLabelText("Movie or cinema in Lahore"), {
      target: { value: "sanj" },
    });
    expect(await screen.findByRole("link", { name: "Sanjog" })).toBeTruthy();
    expect(searchCalls()).toEqual([]);
  });

  it("matchParts splits around the first word-start match", () => {
    expect(match.matchParts("Avengers: Endgame", "endg")).toEqual([
      { text: "Avengers: ", match: false },
      { text: "Endg", match: true },
      { text: "ame", match: false },
    ]);
    expect(match.matchParts("Sanjog", "x")).toEqual([{ text: "Sanjog", match: false }]);
  });

  it("a query under 2 characters never calls the API, even when submitted", async () => {
    renderSearch();
    const input = screen.getByLabelText("Movie or cinema in Lahore");
    fireEvent.change(input, { target: { value: "a" } });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(screen.getByText("Type at least 2 characters.")).toBeTruthy();
    expect(nav.replace).not.toHaveBeenCalled();
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(3));
    expect(searchCalls()).toEqual([]);
  });

  it("submitting calls /search for the city and shows its results; the query goes in the URL", async () => {
    const { rerender } = renderSearch();
    fireEvent.change(screen.getByLabelText("Movie or cinema in Lahore"), {
      target: { value: "  Avat " },
    });
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    expect(nav.replace).toHaveBeenLastCalledWith("/search?q=avat");
    rerender(
      <QueryClientProvider client={new QueryClient()}>
        <LocationProvider cities={CITIES}>
          <SearchPage />
        </LocationProvider>
      </QueryClientProvider>,
    );
    expect(await screen.findByRole("link", { name: "Avatar: Fire and Ash" })).toBeTruthy();
    expect(searchCalls()).toEqual(["/api/v1/search?q=avat&city=lahore"]);
    expect(screen.getByText(/^1 result for “avat”, including later days$/)).toBeTruthy();
  });

  it("opening /search?q=… runs that search", async () => {
    nav.search = "q=sanjog";
    renderSearch();
    await waitFor(() => expect(searchCalls()).toEqual(["/api/v1/search?q=sanjog&city=lahore"]));
    expect((screen.getByLabelText("Movie or cinema in Lahore") as HTMLInputElement).value).toBe(
      "sanjog",
    );
  });
});
