import { cleanup, render } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** P3-10: JSON-LD (snapshot and escaping), sitemap and robots (plan §9.3 "SEO"). */

vi.mock("next/navigation", () => ({
  useSearchParams: () => new URLSearchParams(""),
  usePathname: () => "/",
  useRouter: () => ({ replace: vi.fn(), push: vi.fn() }),
  notFound: () => {
    throw new Error("NEXT_NOT_FOUND");
  },
}));

const seo = await import("../src/lib/seo");
const { CITIES } = await import("../src/lib/cities");
const { sitemapEntries, sitemapXml } = await import("../src/lib/sitemap");
const sitemapFeed = await import("../src/app/sitemap-feed/route");
const robots = (await import("../src/app/robots")).default;
type Movie = import("../src/lib/types").Movie;
type Cinema = import("../src/lib/types").Cinema;
type Showtime = import("../src/lib/types").Showtime;

const SITE = "https://moviespk.example";

const SANJOG: Movie = {
  id: "6b08dee190bcf1349ae4a3f2",
  tmdbId: 1795122,
  slug: "sanjog-2026",
  title: "Sanjog",
  originalTitle: "ਸੰਜੋਗ",
  year: 2026,
  synopsis: "Destiny brings people together.",
  genres: ["romance", "comedy"],
  runtimeMin: 124,
  languages: ["pa"],
  rating: { certification: "U" },
  poster: { key: "movies/6b08dee190bcf1349ae4a3f2/poster-296c08d5", width: 780, height: 1171 },
  releaseDate: "2026-11-27",
  matchStatus: "matched",
  nowShowing: true,
};

const TOWNSHIP: Cinema = {
  id: "cinestar-township-lahore",
  chain: "cinestar",
  name: "CineStar Township",
  city: "lahore",
  address: "Township, Lahore",
  websiteUrl: "https://cinestar.pk",
  facilities: [],
  seatsEnabled: false,
  health: { status: "ok" },
  location: { lat: 31.450402964635277, lng: 74.31080216763247 },
};

const SHOW: Showtime = {
  id: "a".repeat(40),
  cinemaId: TOWNSHIP.id,
  movieId: SANJOG.id,
  startsAt: "2026-11-30T14:45:00.000Z",
  endsAt: "2026-11-30T16:49:00.000Z",
  hall: "Screen 1",
  format: "2D",
  language: "pa",
  seats: { status: "unknown" },
  bookingUrl:
    "https://cinestar.pk/Ticketing/visSelectTickets.aspx?cinemacode=0005&txtSessionId=33101",
  status: "active",
  cinema: { name: "CineStar Township", city: "lahore" },
  movie: { title: "Sanjog", slug: "sanjog-2026", posterKey: null, genres: [] },
};

beforeEach(() => {
  vi.stubEnv("NEXT_PUBLIC_SITE_URL", `${SITE}/`);
  vi.stubEnv("NEXT_PUBLIC_IMAGE_BASE", "https://img.example.test/img");
  vi.stubEnv("NEXT_PUBLIC_IMAGES_ENABLED", "true");
});

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("JSON-LD", () => {
  it("Movie, MovieTheater and ScreeningEvent match the snapshot", () => {
    expect({
      movie: seo.movieJsonLd(SANJOG),
      theater: seo.theaterJsonLd(TOWNSHIP),
      events: seo.screeningEventsJsonLd(TOWNSHIP, [{ movie: SANJOG, showtimes: [SHOW] }]),
    }).toMatchSnapshot();
  });

  it("is escaped: no data can close the <script> element", () => {
    const hostile = {
      ...SANJOG,
      title: "</script><script>alert(1)</script>",
      synopsis: `a${String.fromCharCode(0x2028)}b`,
    };
    const out = seo.serializeJsonLd(seo.movieJsonLd(hostile));
    expect(out).not.toContain("<");
    const separators = new RegExp(`[${String.fromCharCode(0x2028)}${String.fromCharCode(0x2029)}]`);
    expect(out).not.toMatch(separators);
    expect(JSON.parse(out).name).toBe(hostile.title); // the escape is lossless
  });

  it("durations and absolute URLs", () => {
    expect(seo.isoDuration(124)).toBe("PT2H4M");
    expect(seo.isoDuration(60)).toBe("PT1H");
    expect(seo.isoDuration(45)).toBe("PT45M");
    expect(seo.absoluteUrl("/lahore")).toBe(`${SITE}/lahore`);
  });

  it("caps the number of ScreeningEvents", () => {
    const shows = Array.from({ length: 80 }, (_, i) => ({
      ...SHOW,
      id: String(i).padStart(40, "0"),
    }));
    expect(seo.screeningEventsJsonLd(TOWNSHIP, [{ movie: SANJOG, showtimes: shows }])).toHaveLength(
      seo.MAX_EVENTS,
    );
  });

  it.each(["inactive", "active", "returns", "unavailable"])(
    "movie metadata during %s lifecycle",
    async (phase) => {
      vi.stubEnv("API_ORIGIN", "https://api.example.test");
      const movie = {
        ...SANJOG,
        poster: undefined,
        synopsis: undefined,
        nowShowing: phase === "active",
      };
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string) => {
          if (url.includes("/days?")) {
            if (phase === "unavailable") return new Response(null, { status: 503 });
            return Response.json({ data: phase === "returns" ? [{ date: "2026-12-31" }] : [] });
          }
          return Response.json({ data: movie });
        }),
      );
      const page = await import("../src/app/[locale]/movies/[slug]/page");
      const meta = await page.generateMetadata({
        params: Promise.resolve({ slug: movie.slug, locale: "ur" }),
      } as never);
      expect(meta.description).toMatch(/[\u0600-\u06ff]/);
      expect(meta.robots).toEqual(
        phase === "inactive" ? { index: false, follow: true } : undefined,
      );
    },
  );

  it("the movie page carries the Movie JSON-LD", async () => {
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    // The movie, and (SEO-05) its showtimes and the day's movies, which the page also loads.
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) =>
        Promise.resolve(
          Response.json(
            url.includes("/showtimes?")
              ? { data: { movie: SANJOG, date: "2026-12-14", cinemas: [] }, meta: {} }
              : url.includes("/movies?")
                ? { data: [], meta: {} }
                : { data: SANJOG, meta: {} },
          ),
        ),
      ),
    );
    const page = await import("../src/app/[locale]/movies/[slug]/page");
    const { QueryClient, QueryClientProvider } = await import("@tanstack/react-query");
    const { LocationProvider } = await import("../src/features/location/LocationProvider");
    const { container } = render(
      <QueryClientProvider client={new QueryClient()}>
        <LocationProvider cities={CITIES}>
          {await page.default({ params: Promise.resolve({ slug: "sanjog-2026" }) } as never)}
        </LocationProvider>
      </QueryClientProvider>,
    );
    const script = container.querySelector('script[type="application/ld+json"]');
    expect(JSON.parse(script?.textContent ?? "{}")).toMatchObject({
      "@type": "Movie",
      name: "Sanjog",
      url: `${SITE}/movies/sanjog-2026`,
      duration: "PT2H4M",
    });
  });
});

/** The English entries' addresses; the Urdu ones are the same pages (their own test). */
const englishOf = (entries: Awaited<ReturnType<typeof sitemapEntries>>) =>
  entries.map((e) => e.url).filter((u) => !/\/ur(\/|$)/.test(u));

describe("sitemap and robots", () => {
  it("lists every page in both languages, each naming the other", async () => {
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(Response.json({ data: [], meta: {} }))),
    );
    const entries = await sitemapEntries();
    const english = englishOf(entries);
    expect(entries).toHaveLength(2 * english.length);
    for (const url of english) {
      const path = url.slice(SITE.length);
      const urdu = `${SITE}/ur${path === "/" ? "" : path}`;
      const pair = entries.filter((e) => e.url === url || e.url === urdu);
      expect(pair).toHaveLength(2);
      for (const e of pair)
        expect(e.alternates?.languages).toEqual({ "en-PK": url, "ur-PK": urdu, "x-default": url });
    }
  });

  it("lists every city, every cinema and today's movies, with absolute URLs", async () => {
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) =>
        Promise.resolve(
          Response.json(
            url.endsWith("/cinemas")
              ? { data: [TOWNSHIP, { ...TOWNSHIP, id: "cinepax-ocean-mall" }], meta: {} }
              : url.includes("city=lahore")
                ? { data: [{ slug: "sanjog-2026" }, { slug: "verity" }], meta: {} }
                : url.includes("city=karachi")
                  ? { data: [{ slug: "sanjog-2026" }, { slug: "belkis-2026" }], meta: {} }
                  : { data: [], meta: {} },
          ),
        ),
      ),
    );
    const urls = englishOf(await sitemapEntries());
    expect(urls.every((u) => u.startsWith(`${SITE}/`))).toBe(true);
    expect(urls).toContain(`${SITE}/`);
    for (const c of CITIES) expect(urls).toContain(`${SITE}/${c.slug}`);
    // The cinema list once: its `?city=`, `?date=` and `?near=1` variants name it as canonical.
    expect(urls.filter((u) => u.startsWith(`${SITE}/cinemas?`) || u === `${SITE}/cinemas`)).toEqual(
      [`${SITE}/cinemas`],
    );
    expect(urls.some((u) => u.includes("near-me"))).toBe(false);
    expect(urls).toContain(`${SITE}/cinemas/cinestar-township-lahore`);
    expect(urls).toContain(`${SITE}/cinemas/cinepax-ocean-mall`);
    expect(urls.filter((u) => u.includes("/movies/"))).toEqual([
      `${SITE}/movies/belkis-2026`,
      `${SITE}/movies/sanjog-2026`, // once, although showing in two cities
      `${SITE}/movies/verity`,
    ]);
  });

  it("just after 00:00 PKT, asks for the new PKT day by date and keeps its movies", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-18T00:02:00+05:00")); // 2026-12-17 19:02 UTC
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    // The API as at 00:02 on 2026-12-18: a URL without a date still gets the empty cached
    // list of 23:5x; the new day's dated URL has the movies.
    const fetchMock = vi.fn((url: string) =>
      Promise.resolve(
        Response.json(
          url.endsWith("/cinemas")
            ? { data: [TOWNSHIP], meta: {} }
            : url.includes("city=lahore&date=2026-12-18")
              ? { data: [{ slug: "sanjog-2026" }], meta: {} }
              : { data: [], meta: {} },
        ),
      ),
    );
    vi.stubGlobal("fetch", fetchMock);
    try {
      const urls = englishOf(await sitemapEntries());
      expect(urls.filter((u) => u.includes("/movies/"))).toEqual([`${SITE}/movies/sanjog-2026`]);
      const asked = fetchMock.mock.calls.map(([u]) => u).filter((u) => u.includes("/movies?"));
      expect(asked.every((u) => /&date=2026-12-1[89]$/.test(u))).toBe(true);
      expect(asked).toHaveLength(CITIES.length * 2);
    } finally {
      vi.useRealTimers();
    }
  });

  it("late in the evening, when today has no shows left, lists tomorrow's movies", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-12-17T23:55:00+05:00"));
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    vi.stubGlobal(
      "fetch",
      vi.fn((url: string) =>
        Promise.resolve(
          Response.json(
            url.includes("date=2026-12-18")
              ? { data: [{ slug: "verity" }], meta: {} }
              : { data: [], meta: {} },
          ),
        ),
      ),
    );
    try {
      const urls = englishOf(await sitemapEntries());
      expect(urls.filter((u) => u.includes("/movies/"))).toEqual([`${SITE}/movies/verity`]);
    } finally {
      vi.useRealTimers();
    }
  });

  it("lists the announced movies; an API from before that route has none", async () => {
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    const answer = (status: number) =>
      vi.fn(async (url: string) =>
        url.endsWith("/coming-soon")
          ? Response.json({ data: [{ slug: "bunker" }], meta: {} }, { status })
          : Response.json({ data: [], meta: {} }),
      );
    vi.stubGlobal("fetch", answer(200));
    expect(englishOf(await sitemapEntries())).toContain(`${SITE}/movies/bunker`);
    vi.stubGlobal("fetch", answer(404));
    expect((await sitemapEntries()).some((e) => e.url.includes("/movies/"))).toBe(false);
    vi.stubGlobal("fetch", answer(503));
    await expect(sitemapEntries()).rejects.toThrow();
  });

  it("no API configured (CI's build): lists the pages that need no API, and asks for nothing", async () => {
    vi.stubEnv("API_ORIGIN", "");
    const fetchMock = vi.fn();
    vi.stubGlobal("fetch", fetchMock);
    const urls = englishOf(await sitemapEntries());
    expect(urls).toHaveLength(4 + CITIES.length);
    expect(urls).toContain(`${SITE}/movies`);
    expect(urls).toContain(`${SITE}/cinemas`);
    expect(fetchMock).not.toHaveBeenCalled();
  });

  it.each(["down", "partial", "invalid", "bad-key"])(
    "rejects %s feeds rather than publishing truncated XML",
    async (mode) => {
      vi.stubEnv("API_ORIGIN", "https://api.example.test");
      vi.stubGlobal(
        "fetch",
        vi.fn(async (url: string) => {
          if (mode === "down" || (mode === "partial" && url.includes("city=lahore")))
            return new Response(null, { status: 503 });
          return Response.json({
            data: mode === "invalid" ? null : mode === "bad-key" ? [{ id: "?x", slug: "?x" }] : [],
          });
        }),
      );
      await expect(sitemapEntries()).rejects.toThrow();
    },
  );

  it("the XML names every page once, with both language addresses", async () => {
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    vi.stubGlobal(
      "fetch",
      vi.fn(async (url: string) =>
        Response.json({
          data: url.endsWith("/cinemas") ? [TOWNSHIP] : [{ slug: "sanjog-2026" }],
        }),
      ),
    );
    const entries = await sitemapEntries();
    const xml = await sitemapXml();
    const doc = new DOMParser().parseFromString(xml, "application/xml");
    expect(doc.querySelector("parsererror")).toBeNull();
    expect(doc.documentElement.namespaceURI).toBe("http://www.sitemaps.org/schemas/sitemap/0.9");
    expect([...doc.querySelectorAll("url > loc")].map((l) => l.textContent)).toEqual(
      entries.map((e) => e.url),
    );
    expect(xml).toContain(
      [
        "<url>",
        `<loc>${SITE}/ur/movies/sanjog-2026</loc>`,
        `<xhtml:link rel="alternate" hreflang="en-PK" href="${SITE}/movies/sanjog-2026" />`,
        `<xhtml:link rel="alternate" hreflang="ur-PK" href="${SITE}/ur/movies/sanjog-2026" />`,
        `<xhtml:link rel="alternate" hreflang="x-default" href="${SITE}/movies/sanjog-2026" />`,
        "<changefreq>daily</changefreq>",
        "<priority>0.8</priority>",
        "</url>",
      ].join("\n"),
    );
  });

  it("the feed is rebuilt hourly, leaves caching to Next and fails when a list fails (QA-03)", async () => {
    expect(sitemapFeed.revalidate).toBe(3600);
    vi.stubEnv("API_ORIGIN", "");
    const response = await sitemapFeed.GET();
    expect(response.headers.get("content-type")).toBe("application/xml");
    expect(response.headers.get("cache-control")).toBeNull();
    expect(await response.text()).toBe(await sitemapXml());
    // Next keeps the last good XML only when the rebuild throws.
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    vi.stubGlobal(
      "fetch",
      vi.fn(async () => new Response(null, { status: 503 })),
    );
    await expect(sitemapFeed.GET()).rejects.toThrow();
  });

  it("robots: everything but the API and test routes; points at the sitemap", () => {
    expect(robots()).toEqual({
      rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/e2e/"] }],
      sitemap: `${SITE}/sitemap.xml`,
    });
  });
});

describe("siteUrl: never localhost in a deployment", () => {
  it("NEXT_PUBLIC_SITE_URL wins, without a trailing slash", () => {
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "other.vercel.app");
    expect(seo.siteUrl()).toBe(SITE);
  });

  it("unset on Vercel → the project's production domain", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "moviespk-web.vercel.app");
    expect(seo.siteUrl()).toBe("https://moviespk-web.vercel.app");
    expect(seo.absoluteUrl("/sitemap.xml")).toBe("https://moviespk-web.vercel.app/sitemap.xml");
  });

  it("neither set (a local run) → localhost", () => {
    vi.stubEnv("NEXT_PUBLIC_SITE_URL", "");
    vi.stubEnv("VERCEL_PROJECT_PRODUCTION_URL", "");
    expect(seo.siteUrl()).toBe("http://localhost:3000");
  });
});
