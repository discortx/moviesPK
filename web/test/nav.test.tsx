import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * Figma redesign PR 2 and 2b: the capsule nav. Search opens inside the capsule at every
 * size; jsdom has no layout, so where the field sits and what it covers is checked in a
 * browser (e2e/nav.spec.ts).
 */

const nav = vi.hoisted(() => ({ path: "/lahore", push: vi.fn() }));
vi.mock("next/navigation", () => ({
  usePathname: () => nav.path,
  useRouter: () => ({ push: nav.push, replace: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));

const { CITIES } = await import("../src/lib/cities");
const { LocationProvider } = await import("../src/features/location/LocationProvider");
const { SiteNav } = await import("../src/components/SiteNav");
const { PageScopeProvider, useOpenCityMenu, useRegisterPageScope } =
  await import("../src/features/location/PageScope");
const { save } = await import("../src/features/location/storage");
const { useLocation } = await import("../src/features/location/useLocation");
const { addDays, pktDate } = await import("../src/lib/time");

const movie = (
  id: string,
  title: string,
  year?: number,
  genres: string[] = [],
  cinemaIds: string[] = [],
) => ({
  id: id.padStart(24, "0"),
  slug: title.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  title,
  year,
  genres,
  languages: [],
  rating: { certification: "PG" },
  poster: null,
  matchStatus: "matched",
  nowShowing: true,
  formats: ["2D"],
  cinemaIds,
});

let fetchMock: ReturnType<typeof vi.fn<(url: string) => Promise<Response>>>;

beforeEach(() => {
  nav.path = "/lahore";
  nav.push.mockClear();
  localStorage.clear();
  fetchMock = vi.fn<(url: string) => Promise<Response>>((url) => {
    if (url.startsWith("/api/v1/movies"))
      return Promise.resolve(
        Response.json({
          data: [
            movie("1", "Superman", undefined, ["action"], ["a"]),
            movie("2", "Sanjog", 2025, ["romance", "comedy"], ["a", "b"]),
          ],
          meta: {},
        }),
      );
    if (url.startsWith("/api/v1/cinemas"))
      return Promise.resolve(
        Response.json({
          data: [{ id: "cinestar-township-lahore", name: "CineStar Township", city: "lahore" }],
          meta: {},
        }),
      );
    return Promise.reject(new Error(`unexpected ${url}`));
  });
  vi.stubGlobal("fetch", fetchMock);
});

afterEach(() => {
  cleanup();
  vi.unstubAllGlobals();
});

function setup() {
  const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
  return render(
    <QueryClientProvider client={client}>
      <LocationProvider cities={CITIES}>
        <SiteNav />
      </LocationProvider>
    </QueryClientProvider>,
  );
}

const box = () => screen.getByRole("combobox", { name: "Search movies or cinemas" });
const open = () => document.querySelector(".site-header")?.hasAttribute("data-search");
const pill = () => screen.getByRole("link", { name: "Search", expanded: false });
const slash = () =>
  act(() => {
    fireEvent.keyDown(document.body, { key: "/" });
  });

describe("bar", () => {
  it("everything is there at load, with no request and no pull-tab", () => {
    setup();
    expect(screen.getByRole("link", { name: "Cinema Ki Wadi, home" }).getAttribute("href")).toBe(
      "/",
    );
    expect(screen.getByRole("navigation", { name: "Primary" })).toBeTruthy();
    expect(screen.getByRole("navigation", { name: "Sections" })).toBeTruthy();
    expect(box()).toBeTruthy();
    expect(screen.queryByRole("button", { name: /open navigation/ })).toBeNull();
    expect(fetchMock).not.toHaveBeenCalled(); // lists load only once search starts
  });

  it("Movies and Cinema follow the page's city; a city page marks neither", () => {
    nav.path = "/karachi";
    setup();
    for (const name of ["Primary", "Sections"]) {
      const links = Array.from(screen.getByRole("navigation", { name }).querySelectorAll("a"));
      expect(links.map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
        ["Home", "/"],
        ["Movies", "/movies?city=karachi"],
        ["Cinemas", "/cinemas?city=karachi"],
        ["Coming soon", "/coming-soon"],
      ]);
      expect(links.map((a) => a.getAttribute("aria-current"))).toEqual([null, null, null, null]);
    }
    expect(screen.getByRole("button", { name: /City: Karachi/ })).toBeTruthy();
  });

  it("marks Cinema on /cinemas and a cinema page, Search on /search, Movies on /movies and a movie page", () => {
    const marked = () =>
      Array.from(document.querySelectorAll('[aria-current="page"]')).map(
        (a) => a.textContent || a.getAttribute("aria-label"), // Search is an icon
      );
    nav.path = "/cinemas/cinestar-township-lahore";
    const first = setup();
    expect(marked()).toEqual(["Cinemas", "Cinemas"]);
    first.unmount();
    nav.path = "/cinemas";
    const second = setup();
    expect(marked()).toEqual(["Cinemas", "Cinemas"]);
    second.unmount();
    nav.path = "/search";
    const third = setup();
    expect(marked()).toEqual(["Search"]);
    third.unmount();
    nav.path = "/movies";
    const fourth = setup();
    expect(marked()).toEqual(["Movies", "Movies"]);
    fourth.unmount();
    nav.path = "/coming-soon";
    const fifth = setup();
    expect(marked()).toEqual(["Coming soon", "Coming soon"]);
    fifth.unmount();
    nav.path = "/movies/sanjog-2026";
    setup();
    expect(marked()).toEqual(["Movies", "Movies"]);
  });

  it("has no More menu and no Near me tab: those live in the footer and on /cinemas", () => {
    setup();
    expect(screen.queryByRole("button", { name: "More" })).toBeNull();
    expect(screen.queryByRole("link", { name: "Near me" })).toBeNull();
    expect(screen.queryByRole("link", { name: "About" })).toBeNull();
    expect(
      Array.from(screen.getByRole("navigation", { name: "Sections" }).querySelectorAll("a")).map(
        (a) => a.textContent,
      ),
    ).toEqual(["Home", "Movies", "Cinemas", "Coming soon"]);
  });
});

describe("city picker", () => {
  it("lists every city, marks the current one, and goes to the chosen city's page", () => {
    setup();
    fireEvent.click(screen.getByRole("button", { name: /City: Lahore/ }));
    const list = screen.getByRole("listbox", { name: "Choose a city" });
    const options = Array.from(list.querySelectorAll('[role="option"]'));
    expect(options.map((o) => o.textContent)).toEqual([
      "Use my location",
      "All cities",
      ...CITIES.map((c) => c.name),
    ]);
    expect(screen.getByRole("option", { name: "Lahore" })?.getAttribute("aria-selected")).toBe(
      "true",
    );
    expect(document.activeElement).toBe(screen.getByRole("option", { name: "Lahore" }));
    fireEvent.keyDown(list, { key: "ArrowDown" });
    expect(document.activeElement).toBe(screen.getByRole("option", { name: "Karachi" }));
    fireEvent.click(screen.getByRole("option", { name: "Karachi" }));
    expect(nav.push).toHaveBeenCalledWith("/karachi");
    expect(list.hidden).toBe(true);
  });

  it("on a page with a scope, the menu names the page's city and a choice stays on the page", () => {
    nav.path = "/movies/sanjog-2026";
    const onChoose = vi.fn();
    function ScopedPage() {
      // A movie page showing Karachi (`?city=karachi`) while nothing is saved.
      useRegisterPageScope("karachi", onChoose);
      const openCityMenu = useOpenCityMenu();
      const loc = useLocation();
      return (
        <>
          <button type="button" onClick={openCityMenu}>
            Page: choose a city
          </button>
          <output data-testid="saved">{loc.city?.slug ?? "none"}</output>
        </>
      );
    }
    const client = new QueryClient({ defaultOptions: { queries: { retry: false } } });
    render(
      <QueryClientProvider client={client}>
        <LocationProvider cities={CITIES}>
          <PageScopeProvider>
            <SiteNav />
            <ScopedPage />
          </PageScopeProvider>
        </LocationProvider>
      </QueryClientProvider>,
    );
    expect(screen.getByRole("button", { name: "City: Karachi" })).toBeTruthy();
    // The page opens the nav's menu instead of drawing its own list.
    fireEvent.click(screen.getByRole("button", { name: "Page: choose a city" }));
    const list = screen.getByRole("listbox", { name: "Choose a city" });
    expect(list.hidden).toBe(false);
    expect(document.activeElement).toBe(screen.getByRole("option", { name: "Karachi" }));
    fireEvent.click(screen.getByRole("option", { name: "Islamabad" }));
    expect(onChoose).toHaveBeenCalledWith("islamabad");
    expect(nav.push).not.toHaveBeenCalled(); // stays on the page
    expect(screen.getByTestId("saved").textContent).toBe("islamabad"); // and saves the choice
    expect(list.hidden).toBe(true);
  });

  it("the home page is All cities; choosing it from a city forgets the city and goes home", () => {
    nav.path = "/";
    const home = setup();
    expect(screen.getByRole("button", { name: "City: All cities" })).toBeTruthy();
    const tabs = Array.from(
      screen.getByRole("navigation", { name: "Primary" }).querySelectorAll("a"),
    ).map((a) => a.getAttribute("href"));
    expect(tabs).toEqual(["/", "/movies", "/cinemas", "/coming-soon"]);
    expect(screen.getAllByRole("link", { name: "Home", current: "page" })).toHaveLength(2);
    home.unmount();

    nav.path = "/movies/sanjog";
    setup();
    fireEvent.click(screen.getByRole("button", { name: /City: All cities/ }));
    fireEvent.click(screen.getByRole("option", { name: "Karachi" }));
    expect(nav.push).toHaveBeenLastCalledWith("/karachi");
    expect(screen.getByRole("button", { name: "City: Karachi" })).toBeTruthy(); // remembered
    fireEvent.click(screen.getByRole("button", { name: "City: Karachi" }));
    const all = screen.getByRole("option", { name: "All cities" });
    expect(all.getAttribute("aria-selected")).toBe("false");
    fireEvent.click(all);
    expect(nav.push).toHaveBeenLastCalledWith("/");
    expect(screen.getByRole("button", { name: "City: All cities" })).toBeTruthy();
    expect(localStorage.length).toBe(0); // nothing saved
  });
});

describe("search", () => {
  it("no local match: after a pause, the search API (all days) fills the movie results", async () => {
    const local = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation((url) =>
      url.startsWith("/api/v1/search")
        ? Promise.resolve(
            Response.json({
              data: { query: "clay", movies: [movie("9", "Clayface", 2026)], cinemas: [] },
              meta: {},
            }),
          )
        : local(url),
    );
    setup();
    slash();
    fireEvent.change(box(), { target: { value: "clay" } });
    await waitFor(() => expect(screen.getByRole("option", { name: /Clayface/ })).toBeTruthy());
    const searches = fetchMock.mock.calls.map(([u]) => u).filter((u) => u.includes("/search"));
    expect(searches).toEqual(["/api/v1/search?q=clay&city=lahore"]); // once, after the pause
  });

  it("`/` opens search in the capsule; typing filters the city's lists", async () => {
    setup();
    slash();
    expect(open()).toBe(true);
    expect(document.activeElement).toBe(box());
    // Too short to search: the city's most-shown movies.
    fireEvent.change(box(), { target: { value: "s" } });
    const popular = await screen.findByRole("group", { name: "Popular in Lahore" });
    expect(
      within(popular)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["Sanjog2025 · Romance, Comedy", "SupermanAction"]);
    fireEvent.change(box(), { target: { value: "sa" } });
    await waitFor(() => expect(screen.getByRole("group", { name: "Movies" })).toBeTruthy());
    expect(screen.getByRole("option", { name: /Sanjog/ })?.textContent).toContain(
      "2025 · Romance, Comedy",
    );
    expect(screen.queryByRole("option", { name: /Superman/ })).toBeNull();
    // Only the city's lists were loaded (movies today and tomorrow, cinemas): nothing per
    // keystroke while something local matches.
    expect(fetchMock.mock.calls.map(([u]) => u).sort()).toEqual([
      "/api/v1/cinemas?city=lahore",
      "/api/v1/movies?city=lahore",
      `/api/v1/movies?city=lahore&date=${addDays(pktDate(), 1)}`,
    ]);

    fireEvent.keyDown(box(), { key: "ArrowDown" });
    const first = screen.getByRole("option", { name: /Sanjog/ });
    expect(box().getAttribute("aria-activedescendant")).toBe(first.id);
    fireEvent.keyDown(box(), { key: "Enter" });
    expect(nav.push).toHaveBeenCalledWith("/movies/sanjog");
  });

  it("the capsule's Search pill opens the field, marks itself open, and takes focus back", () => {
    setup();
    const link = pill();
    expect(box().closest(".nav-search")?.hasAttribute("inert")).toBe(true); // closed: unreachable
    fireEvent.click(link);
    expect(open()).toBe(true);
    expect(link.getAttribute("aria-expanded")).toBe("true");
    expect(box().closest(".nav-search")?.hasAttribute("inert")).toBe(false);
    expect(document.activeElement).toBe(box());
    fireEvent.keyDown(box(), { key: "Escape" });
    expect(open()).toBe(false);
    expect(document.activeElement).toBe(link);
  });

  it("a click outside collapses search, empty or not", async () => {
    setup();
    fireEvent.click(pill());
    fireEvent.pointerDown(document.body);
    expect(open()).toBe(false);
    fireEvent.click(pill());
    fireEvent.change(box(), { target: { value: "sa" } });
    fireEvent.pointerDown(document.body);
    expect(open()).toBe(false);
    expect(box()).toHaveProperty("value", "");
  });

  it("an empty box shows Popular in the city; × clears first, then closes", async () => {
    setup();
    fireEvent.click(pill());
    expect(box().getAttribute("placeholder")).toBe("Movies, genres or cinemas");
    await screen.findByRole("group", { name: "Popular in Lahore" });
    expect(box().getAttribute("aria-expanded")).toBe("true");
    fireEvent.change(box(), { target: { value: "sa" } });
    await screen.findByRole("group", { name: "Movies" });
    fireEvent.click(screen.getByRole("button", { name: "Clear search" }));
    expect(box()).toHaveProperty("value", "");
    expect(open()).toBe(true);
    await screen.findByRole("group", { name: "Popular in Lahore" });
    fireEvent.click(screen.getAllByRole("button", { name: "Close search" }).at(-1)!);
    expect(open()).toBe(false);
  });

  it("a genre finds its movies (after title matches), with no request", async () => {
    setup();
    fireEvent.click(pill());
    fireEvent.change(box(), { target: { value: "act" } });
    const group = await screen.findByRole("group", { name: "Movies" });
    expect(
      within(group)
        .getAllByRole("option")
        .map((o) => o.textContent),
    ).toEqual(["SupermanAction"]);
    expect(fetchMock.mock.calls.some(([u]) => u.startsWith("/api/v1/search"))).toBe(false);
  });

  it("nothing matches: a note and suggestions that fill the box", async () => {
    const base = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation((url) =>
      url.startsWith("/api/v1/search")
        ? Promise.resolve(Response.json({ data: { movies: [], cinemas: [] }, meta: {} }))
        : base(url),
    );
    setup();
    fireEvent.click(pill());
    fireEvent.change(box(), { target: { value: "zzz" } });
    expect(
      await screen.findByText((_, el) => el?.textContent === "Nothing matches \u201czzz\u201d", {
        selector: "p",
      }),
    ).toBeTruthy();
    expect(screen.getByText("Check the spelling, or try a genre or a cinema.")).toBeTruthy();
    expect(screen.queryByRole("listbox", { name: "Search results" })).toBeNull();
    const chips = within(screen.getByRole("group", { name: "Suggestions" })).getAllByRole("button");
    expect(chips.map((c) => c.textContent)).toEqual(["Action", "Comedy", "CineStar"]);
    fireEvent.click(chips[0]!);
    expect(box()).toHaveProperty("value", "Action");
    expect(document.activeElement).toBe(box());
    await waitFor(() => expect(screen.getByRole("option", { name: /Superman/ })).toBeTruthy());
  });

  it("the header's Search opens search; Enter with nothing chosen goes to /search", async () => {
    setup();
    fireEvent.click(pill());
    expect(document.activeElement).toBe(box());
    fireEvent.change(box(), { target: { value: "Cine" } });
    await waitFor(() =>
      expect(screen.getByRole("option", { name: /CineStar Township/ }).hidden).toBe(false),
    );
    expect(screen.getByRole("option", { name: "See all results" })?.getAttribute("href")).toBe(
      "/search?q=cine&city=lahore",
    );
    fireEvent.keyDown(box(), { key: "Enter" });
    expect(nav.push).toHaveBeenCalledWith("/search?q=cine&city=lahore");
  });

  it("on the results page, Search opens the box with that page's query; a new search closes it", async () => {
    nav.path = "/search";
    window.history.replaceState(null, "", "/search?q=cine");
    try {
      setup();
      fireEvent.click(pill());
      expect(open()).toBe(true);
      expect((box() as HTMLInputElement).value).toBe("cine");
      fireEvent.change(box(), { target: { value: "sanjog" } });
      fireEvent.keyDown(box(), { key: "Enter" });
      expect(nav.push).toHaveBeenCalledWith("/search?q=sanjog");
      await waitFor(() => expect(open()).toBe(false));
    } finally {
      window.history.replaceState(null, "", "/");
    }
  });

  it("Escape closes search at once, clears it, and returns focus to the Search link", async () => {
    setup();
    fireEvent.click(pill());
    fireEvent.change(box(), { target: { value: "sa" } });
    await waitFor(() => expect(box().getAttribute("aria-expanded")).toBe("true"));
    fireEvent.keyDown(box(), { key: "Escape" });
    expect(open()).toBe(false);
    expect(box().getAttribute("aria-expanded")).toBe("false");
    expect(box()).toHaveProperty("value", "");
    expect(document.activeElement).toBe(pill());
  });

  it("`/` is ignored while typing in a field", () => {
    setup();
    const other = document.createElement("input");
    document.body.append(other);
    other.focus();
    fireEvent.keyDown(other, { key: "/" });
    expect(open()).toBe(false);
    expect(document.activeElement).toBe(other);
    other.remove();
  });
});

describe("filters in the search panel (M33)", () => {
  const filtersButton = () => screen.getByRole("button", { name: /^Filters/ }) as HTMLButtonElement;
  const tab = (name: RegExp) => screen.getByRole("button", { name });
  const pick = (name: string) => fireEvent.click(screen.getByRole("checkbox", { name }));
  const titles = () =>
    within(screen.getByRole("listbox", { name: "Search results" }))
      .getAllByRole("option")
      .map((o) => o.querySelector(".nav-title")!.textContent);
  const openFilters = async () => {
    slash();
    await waitFor(() => expect(filtersButton().disabled).toBe(false));
    fireEvent.click(filtersButton());
  };

  it("nothing in the page until search opens; then the button unfolds Genre, in the panel", async () => {
    setup();
    expect(screen.queryByRole("checkbox")).toBeNull();
    expect(filtersButton().disabled).toBe(true);
    await openFilters();
    expect(open()).toBe(true); // search stays open
    expect(filtersButton().getAttribute("aria-expanded")).toBe("true");
    expect(tab(/^Genre/).getAttribute("aria-expanded")).toBe("true");
    // Every movie here is 2D and none has a language: nothing to choose there.
    expect(screen.queryByRole("button", { name: /^(Language|Format)/ })).toBeNull();
    fireEvent.click(filtersButton());
    expect(filtersButton().getAttribute("aria-expanded")).toBe("false");
    expect(tab(/^Genre/).getAttribute("aria-expanded")).toBe("false");
  });

  it("filters alone list their movies, and the last line opens /movies with them", async () => {
    setup();
    await openFilters();
    pick("Comedy, 1 movie");
    expect(titles()).toEqual(["Sanjog", "Show 1 movie"]);
    expect(screen.getByRole("group", { name: "Movies in Lahore" })).toBeTruthy();
    pick("Action, 1 movie"); // several at once: either one matches
    expect(titles()).toEqual(["Sanjog", "Superman", "Show 2 movies"]);
    expect(filtersButton().getAttribute("aria-label")).toBe("Filters, 2 active");
    expect(screen.getByRole("option", { name: "Show 2 movies" }).getAttribute("href")).toBe(
      "/movies?city=lahore&genre=comedy%2Caction",
    );
    fireEvent.keyDown(box(), { key: "Enter" });
    expect(nav.push).toHaveBeenCalledExactlyOnceWith("/movies?city=lahore&genre=comedy%2Caction");
  });

  it("words and filters together: both narrow the list, and both go to the results page", async () => {
    setup();
    await openFilters();
    fireEvent.change(box(), { target: { value: "s" } });
    expect(tab(/^Genre/).getAttribute("aria-expanded")).toBe("false"); // room for the matches
    fireEvent.change(box(), { target: { value: "su" } });
    expect(titles()).toEqual(["Superman", "See all results"]);
    fireEvent.change(box(), { target: { value: "sa" } });
    pick("Comedy, 1 movie");
    expect(titles()).toEqual(["Sanjog", "See all results"]);
    fireEvent.keyDown(box(), { key: "Enter" });
    expect(nav.push).toHaveBeenCalledExactlyOnceWith("/search?q=sa&city=lahore&genre=comedy");
  });

  it("with a filter on no cinema is listed; Clear all brings them back", async () => {
    setup();
    await openFilters();
    pick("Action, 1 movie");
    fireEvent.change(box(), { target: { value: "township" } });
    await waitFor(() => expect(screen.getByText("No movies match these filters.")).toBeTruthy());
    expect(screen.queryByRole("option", { name: /CineStar Township/ })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: "Clear filters" }));
    expect(screen.getByRole("option", { name: /CineStar Township/ })).toBeTruthy();
    expect(filtersButton().getAttribute("aria-label")).toBe("Filters");
  });

  it("a movie with shows on later days (from the API) must match the filters too", async () => {
    const lists = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation((url) =>
      url.startsWith("/api/v1/search")
        ? Promise.resolve(
            Response.json({
              data: {
                movies: [
                  movie("8", "Moana", undefined, ["comedy"]),
                  movie("9", "Morbius", undefined, ["horror"]),
                ],
                cinemas: [],
              },
              meta: {},
            }),
          )
        : lists(url),
    );
    setup();
    await openFilters();
    pick("Comedy, 1 movie");
    fireEvent.change(box(), { target: { value: "mo" } });
    await waitFor(() => expect(titles()).toEqual(["Moana", "See all results"]));
  });

  it("Escape in the filters closes search; the next search starts without them", async () => {
    setup();
    await openFilters();
    pick("Comedy, 1 movie");
    fireEvent.keyDown(screen.getByRole("checkbox", { name: /^Comedy/ }), { key: "Escape" });
    expect(open()).toBe(false);
    expect(document.activeElement).toBe(pill());
    slash();
    expect(filtersButton().getAttribute("aria-label")).toBe("Filters");
    expect(filtersButton().getAttribute("aria-expanded")).toBe("false");
  });

  it("nothing left today: lists and opens tomorrow, like the page", async () => {
    const lists = fetchMock.getMockImplementation()!;
    fetchMock.mockImplementation((url) =>
      url.startsWith("/api/v1/movies") && !url.includes("date=")
        ? Promise.resolve(Response.json({ data: [], meta: {} }))
        : lists(url),
    );
    setup();
    await openFilters();
    pick("Comedy, 1 movie");
    expect(screen.getByRole("option", { name: "Show 1 movie" }).getAttribute("href")).toBe(
      `/movies?city=lahore&date=${addDays(pktDate(), 1)}&genre=comedy`,
    );
  });

  it("on the home page, filters alone use the saved city: the one /movies will show", async () => {
    nav.path = "/";
    save({
      point: { lat: 24.86, lng: 67.01 },
      citySlug: "karachi",
      source: "city",
      savedAt: new Date().toISOString(),
    });
    setup();
    await openFilters();
    pick("Comedy, 1 movie");
    expect(fetchMock.mock.calls.map(([url]) => url)).toContain("/api/v1/movies?city=karachi");
    expect(screen.getByRole("group", { name: "Movies in Karachi" })).toBeTruthy();
    expect(screen.getByRole("option", { name: "Show 1 movie" }).getAttribute("href")).toBe(
      "/movies?city=karachi&genre=comedy",
    );
  });

  it("on /movies, Enter shows the choices there and closes search", async () => {
    nav.path = "/movies";
    setup();
    await openFilters();
    pick("Comedy, 1 movie");
    fireEvent.keyDown(box(), { key: "Enter" });
    expect(nav.push).toHaveBeenCalledExactlyOnceWith("/movies?genre=comedy");
    expect(open()).toBe(false);
  });

  it("on the results page search opens with that page's filters", async () => {
    nav.path = "/search";
    window.history.replaceState(null, "", "/search?q=sa&genre=comedy");
    try {
      setup();
      slash();
      await waitFor(() =>
        expect(filtersButton().getAttribute("aria-label")).toBe("Filters, 1 active"),
      );
      expect(titles()).toEqual(["Sanjog", "See all results"]);
      expect(tab(/^Genre/)).toBeTruthy();
    } finally {
      window.history.replaceState(null, "", "/");
    }
  });
});
