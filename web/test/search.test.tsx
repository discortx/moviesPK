import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import matchCases from "../../shared/fixtures/search-match.json";

/** P3-09 and design.md §0.6 M15: search matching, and the results page `/search?q=` (every
 * match from the API, the loaded lists' matches meanwhile, no API call under 2 characters). */

const nav = vi.hoisted(() => ({ search: "", path: "/search", replace: vi.fn(), push: vi.fn() }));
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

let fetchMock: ReturnType<typeof vi.fn<(url: string) => Promise<Response>>>;

beforeEach(() => {
  nav.search = "";
  nav.replace.mockClear();
  nav.push.mockClear();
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

  it.each(matchCases)("“$q” in “$name”: $matches", ({ q, name, matches }) => {
    expect(match.wordPrefixMatch(name, q)).toBe(matches);
  });
});

describe("SearchPage", () => {
  it("with no query: the heading and one plain form; nothing is requested", async () => {
    renderSearch();
    expect(screen.getByRole("heading", { level: 1, name: "Search" })).toBeTruthy();
    const box = screen.getByRole("searchbox", { name: "Movie or cinema" });
    expect(box.getAttribute("name")).toBe("q");
    expect(box.closest("form")?.getAttribute("action")).toBe("/search"); // works without JavaScript
    expect(screen.queryByText(/Find a movie or a cinema/)).toBeNull(); // no intro text
    fireEvent.change(box, { target: { value: "  Avat " } });
    fireEvent.submit(box.closest("form")!);
    expect(nav.push).toHaveBeenCalledWith("/search?q=avat");
    await new Promise((r) => setTimeout(r, 20));
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("a query under 2 characters never calls the API: the plain form shows", async () => {
    nav.search = "q=a";
    renderSearch();
    expect(screen.getByRole("heading", { level: 1, name: "Search" })).toBeTruthy();
    fireEvent.submit(screen.getByRole("searchbox").closest("form")!);
    expect(nav.push).not.toHaveBeenCalled();
    await new Promise((r) => setTimeout(r, 20));
    expect(searchCalls()).toEqual([]);
  });

  it("/search?q=… runs that search for the city: one heading naming it, every result", async () => {
    nav.search = "q=avat";
    renderSearch();
    expect(
      screen.getByRole("heading", { level: 1, name: "Results for “avat” in Lahore" }),
    ).toBeTruthy();
    expect(await screen.findByRole("link", { name: "Avatar: Fire and Ash" })).toBeTruthy();
    expect(searchCalls()).toEqual(["/api/v1/search?q=avat&city=lahore"]);
    expect(screen.queryByRole("searchbox")).toBeNull(); // the nav's box is the only one
    expect(screen.getByRole("status").textContent).toBe("1 result"); // for screen readers only
    expect(screen.getByRole("status").className).toContain("sr-only");
  });

  it("the nav's city (`?city=`) wins over the saved one", async () => {
    nav.search = "q=sanjog&city=karachi";
    renderSearch();
    expect(
      screen.getByRole("heading", { level: 1, name: "Results for “sanjog” in Karachi" }),
    ).toBeTruthy();
    await waitFor(() => expect(searchCalls()).toEqual(["/api/v1/search?q=sanjog&city=karachi"]));
  });

  it("with no city chosen it searches every city: no city in any request", async () => {
    localStorage.clear();
    nav.search = "q=sanjog";
    renderSearch();
    expect(
      screen.getByRole("heading", { level: 1, name: "Results for “sanjog” in all cities" }),
    ).toBeTruthy();
    await waitFor(() => expect(searchCalls()).toEqual(["/api/v1/search?q=sanjog"]));
    const lists = fetchMock.mock.calls.map((c) => c[0]).filter((u) => !u.includes("/search"));
    expect(lists.some((u) => u.includes("city="))).toBe(false);
  });

  it("while the API answers, the loaded lists' matches show: grouped, highlighted, with the area", async () => {
    fetchMock.mockImplementation((url) => {
      if (url.startsWith("/api/v1/search")) return new Promise<Response>(() => undefined);
      if (url.startsWith("/api/v1/movies"))
        return Promise.resolve(Response.json({ data: LAHORE_MOVIES, meta: {} }));
      return Promise.resolve(Response.json({ data: LAHORE_CINEMAS, meta: {} }));
    });
    nav.search = "q=cine";
    const { container } = renderSearch();
    expect(await screen.findByRole("heading", { name: "Cinemas (2)" })).toBeTruthy();
    expect([...container.querySelectorAll("mark")].map((m) => m.textContent)).toEqual([
      "Cine",
      "Cine",
    ]);
    expect(screen.getAllByText("Lahore")).toHaveLength(2); // no area in the address: the city
  });

  it("an original title and a later word match; the match is highlighted", async () => {
    fetchMock.mockImplementation((url) => {
      if (url.startsWith("/api/v1/search")) return new Promise<Response>(() => undefined);
      if (url.startsWith("/api/v1/movies"))
        return Promise.resolve(Response.json({ data: LAHORE_MOVIES, meta: {} }));
      return Promise.resolve(Response.json({ data: LAHORE_CINEMAS, meta: {} }));
    });
    nav.search = "q=endg";
    const { container, unmount } = renderSearch();
    expect(await screen.findByRole("heading", { name: "Movies (1)" })).toBeTruthy();
    expect(container.querySelector("mark")?.textContent).toBe("Endg");
    unmount();
    nav.search = `q=${encodeURIComponent("آگ")}`;
    renderSearch();
    expect(await screen.findByRole("link", { name: "Aag Lagay Basti Mein" })).toBeTruthy();
  });

  it("a name typed without its hyphen is found, and highlighted as it is written", async () => {
    fetchMock.mockImplementation((url) => {
      if (url.startsWith("/api/v1/search")) return new Promise<Response>(() => undefined);
      const data = url.startsWith("/api/v1/movies")
        ? [...LAHORE_MOVIES, movie("4", "Spider-Man: Brand New Day")]
        : LAHORE_CINEMAS;
      return Promise.resolve(Response.json({ data, meta: {} }));
    });
    nav.search = "q=spiderman";
    const { container } = renderSearch();
    expect(await screen.findByRole("link", { name: "Spider-Man: Brand New Day" })).toBeTruthy();
    expect(container.querySelector("mark")?.textContent).toBe("Spider-Man");
  });

  it("no match: a clear text and a link to what's showing", async () => {
    fetchMock.mockImplementation((url) => {
      if (url.startsWith("/api/v1/search"))
        return Promise.resolve(
          Response.json({ data: { query: "zzz", movies: [], cinemas: [] }, meta: {} }),
        );
      return Promise.resolve(Response.json({ data: [], meta: {} }));
    });
    nav.search = "q=zzz";
    renderSearch();
    expect(
      await screen.findByText((_, el) => el?.textContent === "No movies or cinemas match “zzz”.", {
        selector: "p",
      }),
    ).toBeTruthy();
    expect(screen.getByRole("link", { name: /browse what's showing in Lahore/ })).toBeTruthy();
  });

  it("the API fails: a visible note, and the loaded lists' matches", async () => {
    fetchMock.mockImplementation((url) => {
      if (url.startsWith("/api/v1/search"))
        return Promise.resolve(new Response("down", { status: 503 }));
      if (url.startsWith("/api/v1/movies"))
        return Promise.resolve(Response.json({ data: LAHORE_MOVIES, meta: {} }));
      return Promise.resolve(Response.json({ data: LAHORE_CINEMAS, meta: {} }));
    });
    nav.search = "q=sanj";
    renderSearch();
    expect(
      await screen.findByText("Search is not available right now; showing today's matches."),
    ).toBeTruthy();
    expect(screen.getByRole("link", { name: "Sanjog" })).toBeTruthy();
  });

  describe("filters from the nav's search (M33)", () => {
    const LISTED = [
      { ...movie("1", "Sanjog", { genres: ["comedy"] }), formats: ["3D"] },
      movie("2", "Santa", { genres: ["horror"] }),
    ];
    beforeEach(() => {
      fetchMock.mockImplementation((url) => {
        if (url.startsWith("/api/v1/movies"))
          return Promise.resolve(Response.json({ data: LISTED, meta: {} }));
        if (url.startsWith("/api/v1/cinemas"))
          return Promise.resolve(Response.json({ data: LAHORE_CINEMAS, meta: {} }));
        // The API's movies do not say their formats.
        const movies = [...LISTED, movie("3", "Sand", { genres: ["comedy"] })].map((m) => ({
          ...m,
          formats: undefined,
        }));
        return Promise.resolve(
          Response.json({ data: { query: "san", movies, cinemas: LAHORE_CINEMAS }, meta: {} }),
        );
      });
    });
    const found = () =>
      screen.queryAllByRole("listitem").map((li) => li.querySelector("a")!.textContent);

    it("only the movies that match, later days included; no cinemas", async () => {
      nav.search = "q=san&city=lahore&genre=comedy";
      renderSearch();
      await waitFor(() => expect(found()).toEqual(["Sanjog", "Sand"]));
      expect(screen.queryByRole("heading", { name: /^Cinemas/ })).toBeNull();
      fireEvent.click(screen.getByRole("button", { name: "Remove Comedy" }));
      expect(nav.replace).toHaveBeenLastCalledWith("/search?city=lahore&q=san");
    });

    it("a format comes from the city's list", async () => {
      nav.search = "q=san&format=3D";
      renderSearch();
      await waitFor(() => expect(found()).toEqual(["Sanjog"]));
    });

    it("nothing matches: says so, and Clear filters keeps the words and the city", async () => {
      nav.search = "q=san&city=lahore&genre=horror&format=3D";
      renderSearch();
      expect(await screen.findByText("No movies match these filters.")).toBeTruthy();
      fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
      expect(nav.replace).toHaveBeenLastCalledWith("/search?q=san&city=lahore");
    });

    it("a value no movie has is ignored", async () => {
      nav.search = "q=san&genre=nonsense";
      renderSearch();
      await waitFor(() => expect(found()).toHaveLength(5));
      expect(screen.queryByRole("group", { name: "Active filters" })).toBeNull();
    });
  });

  it("matchParts splits around the first word-start match", () => {
    expect(match.matchParts("Avengers: Endgame", "endg")).toEqual([
      { text: "Avengers: ", match: false },
      { text: "Endg", match: true },
      { text: "ame", match: false },
    ]);
    // A colon typed at the end is highlighted, the space after it is not.
    expect(match.matchParts("Dune: Part Three", "dune:")[0]).toEqual({
      text: "Dune:",
      match: true,
    });
    expect(match.matchParts("Babil'in Laneti", "babilin l")[0]).toEqual({
      text: "Babil'in L",
      match: true,
    });
    expect(match.matchParts("Sanjog", "x")).toEqual([{ text: "Sanjog", match: false }]);
  });
});
