import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act, cleanup, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/**
 * UI redesign PR 3 (ui.md §2): the pull-tab nav. jsdom has no Web Animations, so every
 * change is instant here (the same path as reduced motion); the motion itself is checked in
 * a browser.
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
const { addDays, pktDate } = await import("../src/lib/time");

const movie = (id: string, title: string, year?: number) => ({
  id: id.padStart(24, "0"),
  slug: title.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
  title,
  year,
  genres: [],
  languages: [],
  rating: { certification: "PG" },
  poster: null,
  matchStatus: "matched",
  nowShowing: true,
  formats: ["2D"],
  cinemaIds: [],
});

let fetchMock: ReturnType<typeof vi.fn<(url: string) => Promise<Response>>>;

beforeEach(() => {
  nav.path = "/lahore";
  nav.push.mockClear();
  localStorage.clear();
  fetchMock = vi.fn<(url: string) => Promise<Response>>((url) => {
    if (url.startsWith("/api/v1/movies"))
      return Promise.resolve(
        Response.json({ data: [movie("1", "Sanjog", 2025), movie("2", "Superman")], meta: {} }),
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

const tab = () => screen.getByRole("button", { name: "MoviesPK, open navigation" });
const openNav = () => fireEvent.click(tab());

describe("pull-tab", () => {
  it("loads collapsed: only the tab is reachable", () => {
    setup();
    expect(tab()?.getAttribute("aria-expanded")).toBe("false");
    expect(screen.queryByRole("navigation", { name: "Primary" })).toBeNull();
    expect(document.getElementById("site-nav")?.hasAttribute("inert")).toBe(true);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("opens to the full bar and moves focus to the brand", () => {
    setup();
    openNav();
    expect(screen.getByRole("navigation", { name: "Primary" })?.hasAttribute("inert")).toBe(false);
    expect(document.activeElement).toBe(screen.getByRole("link", { name: "MoviesPK, home" }));
    expect(
      screen.getByRole("button", { name: "Collapse navigation" })?.getAttribute("aria-expanded"),
    ).toBe("true");
  });

  it("only the chevron collapses it, and focus returns to the tab", () => {
    setup();
    openNav();
    fireEvent.keyDown(screen.getByRole("link", { name: "MoviesPK, home" }), { key: "Escape" });
    expect(screen.getByRole("navigation", { name: "Primary" })).toBeTruthy();
    fireEvent.click(screen.getByRole("button", { name: "Collapse navigation" }));
    expect(screen.queryByRole("navigation", { name: "Primary" })).toBeNull();
    expect(document.activeElement).toBe(tab());
  });
});

describe("tabs", () => {
  it("Movies, Cinemas and Near me follow the page's city, with the current page marked", () => {
    nav.path = "/karachi";
    setup();
    openNav();
    const bar = screen.getByRole("navigation", { name: "Primary" });
    const links = Array.from(bar.querySelectorAll(".nav-tabs a"));
    expect(links.map((a) => [a.textContent, a.getAttribute("href")])).toEqual([
      ["Movies", "/karachi"],
      ["Cinemas", "/karachi#cinemas"],
      ["Near me", "/near-me"],
    ]);
    expect(links[0]?.getAttribute("aria-current")).toBe("page");
    expect(screen.getByRole("button", { name: /City: Karachi/ })).toBeTruthy();
  });

  it("marks Cinemas on a cinema page and Near me on /near-me", () => {
    nav.path = "/cinemas/cinestar-township-lahore";
    const { unmount } = setup();
    openNav();
    expect(document.querySelector('.nav-tabs [aria-current="page"]')?.textContent).toContain(
      "Cinemas",
    );
    unmount();
    nav.path = "/near-me";
    setup();
    openNav();
    expect(document.querySelector('.nav-tabs [aria-current="page"]')?.textContent).toContain(
      "Near me",
    );
  });

  it("More holds the info links and the contact address", () => {
    setup();
    openNav();
    fireEvent.click(screen.getByRole("button", { name: "More" }));
    const menu = screen.getByRole("menu", { name: "More" });
    expect(menu.hidden).toBe(false);
    for (const [name, href] of [
      ["About", "/about"],
      ["Privacy", "/privacy"],
      ["Status", "/status"],
      ["Contact", "mailto:kalime5891@gmail.com"],
    ])
      expect(screen.getByRole("menuitem", { name }).getAttribute("href")).toBe(href);
    expect(screen.queryByText(/Coming soon/)).toBeNull();
    fireEvent.keyDown(menu, { key: "Escape" });
    expect(menu.hidden).toBe(true);
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "More" }));
  });
});

describe("city pill", () => {
  it("lists every city, marks the current one, and goes to the chosen city's page", () => {
    setup();
    openNav();
    fireEvent.click(screen.getByRole("button", { name: /City: Lahore/ }));
    const list = screen.getByRole("listbox", { name: "Choose a city" });
    const options = Array.from(list.querySelectorAll('[role="option"]'));
    expect(options.map((o) => o.textContent)).toEqual([
      "Use my location",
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
    act(() => {
      fireEvent.keyDown(document.body, { key: "/" });
    });
    const box = screen.getByRole("combobox", { name: "Search movies or cinemas" });
    fireEvent.change(box, { target: { value: "clay" } });
    await waitFor(() => expect(screen.getByRole("option", { name: /Clayface/ })).toBeTruthy());
    const searches = fetchMock.mock.calls.map(([u]) => u).filter((u) => u.includes("/search"));
    expect(searches).toEqual(["/api/v1/search?q=clay&city=lahore"]); // once, after the pause
  });

  it("`/` opens the bar straight into search; typing filters the city's lists", async () => {
    setup();
    act(() => {
      fireEvent.keyDown(document.body, { key: "/" });
    });
    const box = screen.getByRole("combobox", { name: "Search movies or cinemas" });
    expect(document.activeElement).toBe(box);
    fireEvent.change(box, { target: { value: "s" } });
    expect(screen.queryByRole("listbox", { name: "Search results" })).toBeNull();
    fireEvent.change(box, { target: { value: "sa" } });
    await waitFor(() => expect(screen.getByRole("option", { name: /Sanjog/ }).hidden).toBe(false));
    expect(screen.getByRole("option", { name: /Sanjog/ })?.textContent).toContain("2025, PG");
    expect(screen.queryByRole("option", { name: /Superman/ })).toBeNull();
    // Only the city's lists were loaded (movies today and tomorrow, cinemas): nothing per
    // keystroke while something local matches.
    expect(fetchMock.mock.calls.map(([u]) => u).sort()).toEqual([
      "/api/v1/cinemas?city=lahore",
      "/api/v1/movies?city=lahore",
      `/api/v1/movies?city=lahore&date=${addDays(pktDate(), 1)}`,
    ]);

    fireEvent.keyDown(box, { key: "ArrowDown" });
    const first = screen.getByRole("option", { name: /Sanjog/ });
    expect(box.getAttribute("aria-activedescendant")).toBe(first.id);
    fireEvent.keyDown(box, { key: "Enter" });
    expect(nav.push).toHaveBeenCalledWith("/movies/sanjog");
  });

  it("Enter with nothing chosen goes to /search; cinemas are found too", async () => {
    setup();
    openNav();
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    const box = screen.getByRole("combobox");
    fireEvent.change(box, { target: { value: "Cine" } });
    await waitFor(() =>
      expect(screen.getByRole("option", { name: /CineStar Township/ }).hidden).toBe(false),
    );
    expect(screen.getByRole("option", { name: "See all results" })?.getAttribute("href")).toBe(
      "/search?q=cine",
    );
    fireEvent.keyDown(box, { key: "Enter" });
    expect(nav.push).toHaveBeenCalledWith("/search?q=cine");
  });

  it("Escape hides the results, then closes search, and never collapses the bar", async () => {
    setup();
    openNav();
    fireEvent.click(screen.getByRole("button", { name: "Search" }));
    const box = screen.getByRole("combobox");
    fireEvent.change(box, { target: { value: "sa" } });
    await waitFor(() => expect(box?.getAttribute("aria-expanded")).toBe("true"));
    fireEvent.keyDown(box, { key: "Escape" });
    expect(box?.getAttribute("aria-expanded")).toBe("false");
    fireEvent.keyDown(box, { key: "Escape" });
    expect(screen.queryByRole("combobox")).toBeNull();
    expect(document.activeElement).toBe(screen.getByRole("button", { name: "Search" }));
    fireEvent.keyDown(screen.getByRole("button", { name: "Search" }), { key: "Escape" });
    expect(screen.getByRole("navigation", { name: "Primary" })).toBeTruthy();
  });

  it("`/` is ignored while typing in a field", () => {
    setup();
    const other = document.createElement("input");
    document.body.append(other);
    other.focus();
    fireEvent.keyDown(other, { key: "/" });
    expect(tab()?.getAttribute("aria-expanded")).toBe("false");
    other.remove();
  });
});
