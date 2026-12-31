import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { cleanup, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import type { ReactNode } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** P3-08: the cinema page (info, directions, as-of, date switcher) and /cinemas (Near me). */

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
const { pktDate, addDays, formatPktShortDay } = await import("../src/lib/time");
const { LocationProvider } = await import("../src/features/location/LocationProvider");
const { STORAGE_KEY } = await import("../src/features/location/storage");
const { CinemaProgramme } = await import("../src/components/CinemaProgramme");
const { CinemaShowtimes } = await import("../src/components/CinemaShowtimes");
const { default: en } = await import("../src/messages/en");
const { CinemasDirectory } = await import("../src/components/CinemasDirectory");
const { PageScopeProvider, useCityMenuOpener } = await import("../src/features/location/PageScope");
const { useLocation } = await import("../src/features/location/useLocation");

/**
 * The nav's part in /cinemas (design.md §G.2): "Change" opens the nav's city menu, and a city
 * picked there is saved by the nav. This stands in for that menu.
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

type MovieListItem = import("../src/lib/types").MovieListItem;

/** A day's movie list in which `ids` each show one movie at every listed cinema. */
function listAt(...ids: string[]): MovieListItem[] {
  return ids.map((id, i) => ({ ...movie(i + 1), cinemaIds: [id] }) as unknown as MovieListItem);
}

function directory({
  movies = listAt(TOWNSHIP.id, TOWNSHIP.id, OCEAN.id),
  onOpen = () => undefined,
}: { movies?: MovieListItem[] | null; onOpen?: () => void } = {}) {
  return providers()(
    <PageScopeProvider>
      <FakeNavMenu onOpen={onOpen} />
      <CinemasDirectory
        cinemas={[PACKAGES, OCEAN, TOWNSHIP, EMPORIUM]}
        movies={movies}
        serverToday={pktDate()}
      />
    </PageScopeProvider>,
  );
}
const cinemaPage = await import("../src/app/[locale]/cinemas/[id]/page");
const cinemasPage = await import("../src/app/[locale]/cinemas/page");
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
  it("Google Maps directions to the cinema by name and address, not the stored pin", () => {
    expect(directionsUrl(PACKAGES)).toBe(
      "https://www.google.com/maps/dir/?api=1&destination=cinepax+packages+mall%2C+lahore+address",
    );
  });
});

describe("cinema card images", () => {
  it("loads the smallest decorative still, else the poster's own file, and hides failed artwork", () => {
    const groups = [1, 2, 3, 4].map((i) => ({
      movie: {
        ...movie(i),
        backdrop:
          i === 3
            ? undefined
            : {
                key: KEY(i).replace("poster-", "backdrop-"),
                width: 1280,
                height: 720,
                phone: i === 1 ? (true as const) : undefined,
              },
      },
      showtimes: [show()],
    }));
    const { container } = render(
      <CinemaProgramme groups={groups} posterSet="list" cinemaName="CineStar" />,
    );
    const images = container.querySelectorAll<HTMLImageElement>(".cine-card-backdrop img");
    expect(images).toHaveLength(4);
    expect(images[0].src).toContain("-w640.webp");
    expect(images[1].src).toContain("-w780.webp");
    expect(images[0].alt).toBe("");
    fireEvent.error(images[0]);
    expect(images[0].hidden).toBe(true);
    // Film 3 has no backdrop: its poster there instead, asked for exactly as the poster is,
    // so the browser fetches one file.
    const poster = container.querySelectorAll<HTMLImageElement>(".cine-card-poster img")[2];
    for (const attr of ["src", "srcset", "sizes"])
      expect(images[2].getAttribute(attr)).toBe(poster.getAttribute(attr));
    expect(images[2].alt).toBe("");
    fireEvent.error(images[2]);
    expect(images[2].hidden).toBe(true);
  });

  it("a movie with neither a backdrop nor a poster has no artwork behind it", () => {
    const groups = [{ movie: { ...movie(1), poster: null }, showtimes: [show()] }];
    const { container } = render(
      <CinemaProgramme groups={groups} posterSet="list" cinemaName="CineStar" />,
    );
    expect(container.querySelector(".cine-card-backdrop")).toBeNull();
  });

  it("every movie of a long programme has its poster (w185 and w342), loaded lazily", () => {
    const groups = Array.from({ length: 30 }, (_, i) => ({
      movie: movie(i + 1),
      showtimes: [show()],
    }));
    const { container } = render(
      <CinemaProgramme groups={groups} posterSet="list" cinemaName="CineStar" />,
    );
    expect(container.querySelectorAll(".cine-card")).toHaveLength(30);
    for (const card of container.querySelectorAll(".cine-card")) {
      const img = card.querySelector(".cine-card-poster img");
      expect(img?.getAttribute("srcset")).toMatch(/-w185\.webp 185w, .*-w342\.webp 342w$/);
      expect(img?.getAttribute("loading")).toBe("lazy");
    }
  });
});

describe("cinema movie cards (owner, 2026-12-16)", () => {
  const at = (h: number, m = 0) =>
    `2026-11-30T${String(h).padStart(2, "0")}:${String(m).padStart(2, "0")}:00Z`;
  const card = (showtimes: Showtime[]) =>
    render(
      <CinemaProgramme
        groups={[
          {
            movie: {
              ...movie(1),
              runtimeMin: 126,
              genres: ["comedy"],
              rating: { certification: "U" },
            },
            showtimes,
          },
        ]}
        posterSet="list"
        cinemaName="CineStar Township"
      />,
    );

  it("the head: title, the format badge, the language, the facts; no variant label over the pills", () => {
    const { container } = card([show(at(9)), show(at(12))]);
    expect(screen.getByRole("heading", { level: 3, name: "Film 1" })).toBeTruthy();
    expect(screen.getByRole("list", { name: "Formats" }).textContent).toBe("2D");
    expect(screen.getByText("Language:").parentElement?.textContent).toBe("Language: Urdu");
    expect(screen.getByRole("list", { name: "Details" }).textContent).toBe("Rated U2h 6mComedy");
    // One variant: the head names it, so no "2D · Urdu" over the pills.
    expect(container.querySelector(".showtime-group-label")).toBeNull();
    // The poster is the same link for a pointer only: one link per movie for the keyboard.
    expect(screen.getAllByRole("link", { name: "Film 1" })).toHaveLength(1);
    // Three times or fewer: every one shows, and there is no button.
    expect(container.querySelectorAll("[data-showtime-id]")).toHaveLength(2);
    expect(screen.queryByRole("button")).toBeNull();
  });

  it("more than 3 times: the first 3, and All N showtimes opens a dialog with every time", () => {
    const shows = [at(16), at(9), at(12), at(19), at(21)].map((t) => show(t));
    const { container } = card(shows);
    const cardEl = container.querySelector(".cine-card") as HTMLElement;
    const onCard = () =>
      [...cardEl.querySelectorAll(":scope > .cine-card-times [data-showtime-id]")].map((e) =>
        e.getAttribute("data-showtime-id"),
      );
    // The earliest three, in time order.
    expect(onCard()).toEqual([shows[1], shows[2], shows[0]].map((s) => s?.id));
    const more = screen.getByRole("button", { name: "All 5 showtimes of Film 1" });
    expect(more.textContent).toBe("All 5 showtimes");
    expect(more.getAttribute("aria-haspopup")).toBe("dialog");
    fireEvent.click(more);
    const dialog = screen.getByRole("dialog", { name: "Film 1" });
    expect(within(dialog).getByRole("list", { name: "Formats" }).textContent).toBe("2D");
    expect(within(dialog).getByText("Language:").parentElement?.textContent).toBe("Language: Urdu");
    expect(dialog.querySelectorAll("[data-showtime-id]")).toHaveLength(5);
    fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
    expect(dialog.hasAttribute("open")).toBe(false);
  });

  it("several variants: every badge and language in the head, a label over each group", () => {
    const threeD = { ...show(at(18)), format: "3D", language: "en" };
    const { container } = card([show(at(9)), threeD]);
    expect(screen.getByRole("list", { name: "Formats" }).textContent).toBe("2D3D");
    expect(screen.getByText("Language:").parentElement?.textContent).toBe(
      "Language: Urdu, English",
    );
    expect(
      [...container.querySelectorAll(".showtime-group-label")].map((l) => l.textContent),
    ).toEqual(["2D · Urdu", "3D · English"]);
  });
});

describe("card to dialog motion (cardMorph)", () => {
  it("starts on the card: one scale for both axes, the panel clipped to the card's height", async () => {
    const { morphFrames } = await import("../src/components/cardMorph");
    // A 720×300 card at (100, 500); the dialog panel 640×400 at (640, 340).
    const f = morphFrames(
      { left: 100, top: 500, width: 720, height: 300 },
      { left: 640, top: 340, width: 640, height: 400 },
    );
    expect(f.dialog[0]?.transform).toBe("translate(-540px, 160px) scale(1.125)");
    expect(f.dialog.at(-1)?.transform).toBe("none");
    // 400 - 300 / 1.125 = 133.33px hidden; the corners are the card's 24px after scaling.
    expect(f.panel[0]?.clipPath).toMatch(/^inset\(0px 0px 133\.33\d*px 0px round 21\.33\d*px\)$/);
    expect(f.panel.at(-1)?.clipPath).toMatch(/^inset\(0px 0px 0px 0px round /);
    expect(f.dialog[0]?.filter).toContain("rgb(52 57 43 / 0)");
    expect(f.dialog.at(-1)?.filter).toBe("drop-shadow(0 25px 25px rgb(52 57 43 / 0.85))");
  });

  it("from a pill button: its own corners (at most half its height), ending on the panel's", async () => {
    const { morphFrames } = await import("../src/components/cardMorph");
    // A 100×44 pill (radius 999px) at (900, 300); the sheet panel 500×600 at (400, 100).
    const f = morphFrames(
      { left: 900, top: 300, width: 100, height: 44 },
      { left: 400, top: 100, width: 500, height: 600 },
      999,
      "20px",
    );
    expect(f.dialog[0]?.transform).toBe("translate(500px, 200px) scale(0.2)");
    // 600 - 44 / 0.2 = 380px hidden; corners 22px / 0.2 = 110px, so it starts as the pill.
    expect(f.panel[0]?.clipPath).toBe("inset(0px 0px 380px 0px round 110px)");
    expect(f.panel.at(-1)?.clipPath).toBe("inset(0px 0px 0px 0px round 20px)");
  });

  it("open lifts the card (its slot kept); close plays back, then shows the card and closes", async () => {
    const played: string[] = [];
    let finishAll = () => {};
    const done = new Promise<void>((r) => (finishAll = r));
    const animate = vi.fn(function (this: Element, _k: Keyframe[], o: KeyframeAnimationOptions) {
      played.push(`${this.className || this.tagName}:${String(o.direction)}`);
      return { finished: done.then(() => undefined), cancel: () => {} } as unknown as Animation;
    });
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    Element.prototype.animate = animate as never;
    Element.prototype.getAnimations = () => [];
    try {
      const shows = [10, 11, 12, 13].map((h) => show(`2026-11-30T${h}:00:00Z`));
      const { container } = render(
        <CinemaProgramme
          groups={[{ movie: movie(1), showtimes: shows }]}
          posterSet="list"
          cinemaName="CineStar"
        />,
      );
      const card = container.querySelector(".cine-card") as HTMLElement;
      fireEvent.click(screen.getByRole("button", { name: /^All 4 showtimes/ }));
      const dialog = container.querySelector("dialog") as HTMLDialogElement;
      expect(dialog.hasAttribute("open")).toBe(true);
      expect(card.hasAttribute("data-lifted")).toBe(true);
      expect(played).toContain("cine-dialog:normal");
      expect(played).toContain("cine-dialog-panel:normal");
      fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
      expect(played).toContain("cine-dialog:reverse");
      // Still open and lifted until the reverse motion ends.
      expect(dialog.hasAttribute("open")).toBe(true);
      finishAll();
      await waitFor(() => expect(dialog.hasAttribute("open")).toBe(false));
      expect(card.hasAttribute("data-lifted")).toBe(false);
    } finally {
      delete (Element.prototype as { animate?: unknown }).animate;
      delete (Element.prototype as { getAnimations?: unknown }).getAnimations;
      vi.unstubAllGlobals();
    }
  });

  it("reduced motion: no animation, the dialog opens and closes at once", () => {
    const animate = vi.fn();
    vi.stubGlobal("matchMedia", () => ({ matches: true }));
    Element.prototype.animate = animate as never;
    try {
      const shows = [10, 11, 12, 13].map((h) => show(`2026-11-30T${h}:00:00Z`));
      const { container } = render(
        <CinemaProgramme
          groups={[{ movie: movie(1), showtimes: shows }]}
          posterSet="list"
          cinemaName="CineStar"
        />,
      );
      fireEvent.click(screen.getByRole("button", { name: /^All 4 showtimes/ }));
      const dialog = container.querySelector("dialog") as HTMLDialogElement;
      expect(container.querySelector(".cine-card")?.hasAttribute("data-lifted")).toBe(false);
      fireEvent.click(within(dialog).getByRole("button", { name: "Close" }));
      expect(dialog.hasAttribute("open")).toBe(false);
      expect(animate).not.toHaveBeenCalled();
    } finally {
      delete (Element.prototype as { animate?: unknown }).animate;
      vi.unstubAllGlobals();
    }
  });
});

describe("chain logos (owner, 2026-12-16)", () => {
  it("every chain has a logo file under /logos; an unknown chain has none", async () => {
    const { CHAIN_LOGOS, chainLogo } = await import("../src/lib/chainLogos");
    const { existsSync } = await import("node:fs");
    expect(Object.keys(CHAIN_LOGOS).sort()).toEqual([
      "arena",
      "chalo",
      "cinegold",
      "cinepax",
      "cinestar",
      "cue",
      "nueplex",
      "universal",
    ]);
    const { join } = await import("node:path");
    for (const logo of Object.values(CHAIN_LOGOS))
      expect(existsSync(join(process.cwd(), "public", logo.src)), logo.src).toBe(true);
    expect(chainLogo("cinestar")?.src).toBe("/logos/cinestar.webp");
    expect(chainLogo("toString")).toBeNull();
    expect(chainLogo("x")).toBeNull();
  });

  it("a logo is drawn at about the same area as every other, in its own proportions, within a cap", async () => {
    const { CHAIN_LOGOS, logoDrawSize } = await import("../src/lib/chainLogos");
    const areas: number[] = [];
    for (const [chain, logo] of Object.entries(CHAIN_LOGOS)) {
      const { width, height } = logoDrawSize(logo);
      expect(width, chain).toBeLessThanOrEqual(117);
      expect(height, chain).toBeLessThanOrEqual(50);
      expect(
        Math.abs(width / height - logo.width / logo.height) / (logo.width / logo.height),
        chain,
      ).toBeLessThan(0.03);
      areas.push(width * height);
    }
    // The widest mark (CineGold) is held by the width cap, so it is the smallest; the rest agree.
    const wide = logoDrawSize(CHAIN_LOGOS.cinegold!);
    const square = logoDrawSize(CHAIN_LOGOS.arena!);
    expect(Math.abs(wide.width * wide.height - square.width * square.height)).toBeLessThan(
      0.5 * wide.width * wide.height,
    );
    expect(Math.max(...areas)).toBeLessThanOrEqual(3650 * 1.03);
  });

  it("the cinema page shows its chain's logo above the name, as decoration", async () => {
    const today = pktDate();
    const township = { ...TOWNSHIP, chain: "cinestar" };
    stubApi((url) =>
      url.includes("/showtimes?")
        ? { data: { cinema: township, date: today, movies: [] }, meta: {} }
        : { data: [PACKAGES, township], meta: {} },
    );
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    const ui = providers();
    const { container } = render(
      ui(await cinemaPage.default({ params: Promise.resolve({ id: TOWNSHIP.id }) } as never)),
    );
    const logo = container.querySelector("header img.cinema-logo");
    expect(logo?.getAttribute("src")).toBe("/logos/cinestar.webp");
    expect(logo?.getAttribute("alt")).toBe("");
    // Before the name, in the same block.
    const h1 = screen.getByRole("heading", { level: 1 });
    expect(logo?.compareDocumentPosition(h1)).toBe(Node.DOCUMENT_POSITION_FOLLOWING);
  });
});

describe("cinema page", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-11-30T10:00:00Z"));
  });
  afterEach(() => {
    vi.useRealTimers();
  });
  it("info, directions, website, no as-of line; today's programme from the server", async () => {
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
      directionsUrl(TOWNSHIP),
    );
    expect(screen.getByRole("link", { name: "Cinema website" }).getAttribute("target")).toBe(
      "_blank",
    );
    expect(screen.queryByText(/^Showtimes as of/)).toBeNull(); // removed (owner, 2026-12-16)
    expect(screen.queryByText(en.dates.midnight)).toBeNull(); // the programme keeps no fixed notes
    expect(screen.queryByText(/^Cinema in/)).toBeNull();
    expect(screen.queryByText(/seat/i)).toBeNull(); // seats are off for the site
    expect(screen.getByText(/Confirm when you book/)).toBeTruthy();
    expect(screen.getByRole("link", { name: "Film 1" })).toBeTruthy();
    expect(fetchMock.mock.calls.map((c) => c[0])).toEqual([
      "https://api.example.test/api/v1/cinemas", // the enabled list, not /cinemas/:id
      // the PKT date is in the URL: each day has its own cache entry (the midnight fix)
      `https://api.example.test/api/v1/cinemas/cinestar-township-lahore/showtimes?date=${today}`,
    ]); // no browser fetch for today: the server data is used
  });

  it("asks for the times anew, keeps the cinema list, and dates the page by the newer (QA-04)", async () => {
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    // An old copy of the list beside a programme that was just read.
    const old = { ...TOWNSHIP, lastScrapedAt: new Date(Date.now() - 20 * 3_600_000).toISOString() };
    const read = { ...TOWNSHIP, lastScrapedAt: new Date(Date.now() - 600_000).toISOString() };
    const fetchMock = stubApi((url) =>
      url.includes("/showtimes?")
        ? { data: { cinema: read, date: pktDate(), movies: [] }, meta: {} }
        : { data: [old], meta: {} },
    );
    render(
      providers()(
        await cinemaPage.default({ params: Promise.resolve({ id: TOWNSHIP.id }) } as never),
      ),
    );
    expect(screen.queryByRole("note")).toBeNull();
    const kept = (fetchMock.mock.calls as unknown as [string, { next?: unknown }][])
      .filter(([url]) => url.startsWith("https://api.example.test"))
      .map(([url, init]) => [url.includes("/showtimes?"), init.next]);
    expect(kept).toEqual([
      [false, { revalidate: 300 }],
      [true, { revalidate: 0 }],
      [true, { revalidate: 0 }], // nothing left today: tomorrow's
    ]);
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

describe("/cinemas (browse and near me)", () => {
  const rows = () =>
    screen.getAllByRole("link").filter((l) => l.getAttribute("href")?.startsWith("/cinemas/"));

  beforeEach(() => {
    nav.path = "/cinemas";
    nav.search = "";
  });

  it("all cities: grouped by city, A-Z, one link row each with the day's count; no request, no focus move", () => {
    const fetchMock = stubApi(() => ({}));
    render(directory());
    expect(screen.getAllByRole("heading", { level: 2 }).map((h) => h.textContent)).toEqual([
      "Lahore",
      "Karachi",
    ]);
    expect(rows().map((r) => r.getAttribute("href"))).toEqual([
      "/cinemas/cinepax-packages-mall",
      "/cinemas/cinestar-township-lahore",
      "/cinemas/universal-emporium-mall-lahore",
      "/cinemas/cinepax-ocean-mall",
    ]);
    const township = rows()[1]!;
    expect(within(township).getByText("2 movies · today")).toBeTruthy();
    expect(within(rows()[0]!).getByText("No shows listed · today")).toBeTruthy();
    // No buttons per cinema: Directions lives on the cinema page.
    expect(screen.queryByRole("link", { name: /Directions/ })).toBeNull();
    expect(screen.getByRole("button", { name: "Use my location" })).toBeTruthy();
    expect(screen.getByText(/stays on this device/)).toBeTruthy();
    expect(document.activeElement).toBe(document.body);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it("each cinema is a ticket: logo, name and area, the count as a numeral and as one sentence", () => {
    render(
      providers()(
        <PageScopeProvider>
          <CinemasDirectory
            cinemas={[{ ...TOWNSHIP, chain: "cinestar" }, PACKAGES]}
            movies={listAt(TOWNSHIP.id, TOWNSHIP.id)}
            serverToday={pktDate()}
          />
        </PageScopeProvider>,
      ),
    );
    const ticket = (id: string) =>
      rows().find((l) => l.getAttribute("href") === `/cinemas/${id}`) as HTMLElement;
    const town = ticket("cinestar-township-lahore");
    // The chain's logo: decorative, at its own proportions, with a width for the ticket.
    const img = town.querySelector("img") as HTMLImageElement;
    expect(img.getAttribute("src")).toBe("/logos/cinestar.webp");
    expect(img.getAttribute("alt")).toBe("");
    // The size is in the width and height attributes (the CSP refuses an inline style), in the
    // file's own 314:98 proportions.
    expect(img.getAttribute("style")).toBeNull();
    const [w, h] = [Number(img.getAttribute("width")), Number(img.getAttribute("height"))];
    expect(w).toBeLessThanOrEqual(117);
    expect(Math.abs(w / h - 314 / 98) / (314 / 98)).toBeLessThan(0.03);
    expect(within(town).getByRole("heading", { name: /township/i })).toBeTruthy();
    // The numeral is for the eye; the sentence is what a screen reader gets.
    expect(town.querySelector(".ticket-num")?.textContent).toBe("2");
    expect(town.querySelector(".ticket-num")?.getAttribute("aria-hidden")).toBe("true");
    expect(town.querySelector(".ticket-count .sr-only")?.textContent).toBe("2 movies · today");
    expect(within(town).getByText("View showtimes")).toBeTruthy();
    // A chain without a logo file gets the building icon, and no movies is a dash, not a 0.
    const packages = ticket("cinepax-packages-mall");
    expect(packages.querySelector("img")).toBeNull();
    expect(packages.querySelector(".ticket-logo svg")).toBeTruthy();
    expect(packages.querySelector(".ticket-num")?.textContent).toBe("–");
    expect(packages.querySelector(".ticket-count .sr-only")?.textContent).toBe(
      "No shows listed · today",
    );
  });

  it("while the day's list has not loaded, a ticket shows no count, only its action", () => {
    render(directory({ movies: null }));
    expect(document.querySelector(".ticket-count")).toBeNull();
    expect(rows()).toHaveLength(4);
    for (const r of rows()) expect(within(r).getByText("View showtimes")).toBeTruthy();
  });

  it("?near=1 with no saved location focuses Use my location, without asking for it", async () => {
    const ask = vi.fn();
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: { getCurrentPosition: ask },
    });
    nav.search = "near=1";
    render(directory());
    await waitFor(() =>
      expect(document.activeElement).toBe(screen.getByRole("button", { name: "Use my location" })),
    );
    expect(ask).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Use my location" }));
    expect(ask).toHaveBeenCalledTimes(1);
  });

  it("a saved location: nearest first with distances and Change, focus kept, coordinates never sent", async () => {
    localStorage.setItem(
      STORAGE_KEY,
      JSON.stringify({
        point: { lat: 31.45, lng: 74.3 },
        citySlug: "lahore",
        source: "gps",
        savedAt: "x",
      }),
    );
    const fetchMock = stubApi(() => ({ data: [], meta: {} }));
    nav.search = "near=1";
    const onOpen = vi.fn();
    render(directory({ onOpen }));
    await waitFor(() =>
      expect(screen.getByText("Nearest first, from your location.")).toBeTruthy(),
    );
    // The saved city is the scope: Lahore only, nearest first, as one list.
    expect(rows().map((r) => r.getAttribute("href"))).toEqual([
      "/cinemas/cinestar-township-lahore",
      "/cinemas/universal-emporium-mall-lahore",
      "/cinemas/cinepax-packages-mall",
    ]);
    expect(screen.getAllByText("· approx. straight-line distance", { exact: false })).toHaveLength(
      3,
    );
    expect(screen.queryByRole("button", { name: "Use my location" })).toBeNull();
    expect(document.activeElement).toBe(document.body);
    fireEvent.click(screen.getByRole("button", { name: "Change" }));
    expect(onOpen).toHaveBeenCalledTimes(1);
    for (const c of fetchMock.mock.calls)
      expect(String(c[0])).not.toMatch(/31\.45|74\.3\b|lat|lng/);
  });

  it("?city= scopes the list; a city picked in the nav scopes it too", async () => {
    nav.search = "city=karachi";
    const { unmount } = render(directory());
    expect(rows().map((r) => r.getAttribute("href"))).toEqual(["/cinemas/cinepax-ocean-mall"]);
    unmount();
    nav.search = "";
    render(directory());
    fireEvent.click(screen.getByRole("button", { name: "Nav: Karachi" }));
    await waitFor(() =>
      expect(rows().map((r) => r.getAttribute("href"))).toEqual(["/cinemas/cinepax-ocean-mall"]),
    );
  });

  it("another day: loads that day's list, counts for it, and rows open the cinema on that day", async () => {
    const day = addDays(pktDate(), 2);
    const fetchMock = stubApi(() => ({ data: listAt(PACKAGES.id), meta: {} }));
    nav.search = `date=${day}`;
    render(directory());
    const label = formatPktShortDay(day, en);
    await waitFor(() => expect(screen.getByText(`1 movie · ${label}`)).toBeTruthy());
    expect(fetchMock.mock.calls.map((c) => String(c[0]))).toEqual([`/api/v1/movies?date=${day}`]);
    expect(rows()[0]!.getAttribute("href")).toBe(`/cinemas/cinepax-packages-mall?date=${day}`);
  });

  it("the page: one canonical for every query, ISR, all cities and today from the server", async () => {
    const props = { params: Promise.resolve({ locale: "en" }), searchParams: Promise.resolve({}) };
    expect((await cinemasPage.generateMetadata(props)).alternates).toEqual({
      canonical: "/cinemas",
      languages: { "en-PK": "/cinemas", "ur-PK": "/ur/cinemas", "x-default": "/cinemas" },
    });
    expect(cinemasPage.revalidate).toBe(300);
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    const fetchMock = stubApi((url) =>
      url.includes("/movies?") ? { data: listAt(OCEAN.id), meta: {} } : { data: [OCEAN], meta: {} },
    );
    render(providers()(await cinemasPage.default(props)));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toBe("Cinemas");
    expect(screen.getByText("1 movie · today")).toBeTruthy();
    expect(fetchMock.mock.calls.map((c) => String(c[0]))).toEqual([
      "https://api.example.test/api/v1/cinemas",
      `https://api.example.test/api/v1/movies?date=${pktDate()}`,
      "https://api.example.test/api/v1/days",
    ]);
  });

  it("denied: says so and points to the city menu", async () => {
    Object.defineProperty(navigator, "geolocation", {
      configurable: true,
      value: {
        getCurrentPosition: (_ok: unknown, fail: (e: unknown) => void) =>
          fail({ code: 1, message: "", PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3 }),
      },
    });
    render(directory());
    fireEvent.click(screen.getByRole("button", { name: "Use my location" }));
    await waitFor(() =>
      expect(screen.getByText(/Location permission was denied\. Choose a city/)).toBeTruthy(),
    );
  });
});
