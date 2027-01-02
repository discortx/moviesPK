// Mock MoviesPK API for the E2E specs (plan §13, P3-12). The Next server (server components)
// and the browser (through the site's /api rewrite) both reach it, so every page renders
// from the same fixture data and CI never calls the real API. Dates are relative to "today
// in PKT" so the fixtures never go stale. Plain Node, no dependencies.
//
//   node e2e/mock-api.mjs            # listens on 127.0.0.1:3200 (MOCK_API_PORT to change)

import { createServer } from "node:http";
import { readFileSync } from "node:fs";

const PORT = Number(process.env.MOCK_API_PORT ?? 3200);
const CITIES = JSON.parse(
  readFileSync(new URL("../../shared/constants/cities.json", import.meta.url), "utf8"),
);

const PKT_MS = 5 * 3600 * 1000;
const today = () => new Date(Date.now() + PKT_MS).toISOString().slice(0, 10);
const addDays = (d, n) =>
  new Date(Date.parse(`${d}T00:00:00Z`) + n * 86400000).toISOString().slice(0, 10);
const at = (date, hhmmZ) => `${date}T${hhmmZ}:00.000Z`; // a UTC instant on that date

const hex = (n, len) => n.toString(16).padStart(len, "0");

// --- cinemas (real names and coordinates) -----------------------------------------------
const CINEMAS = [
  [
    "cinepax-packages-mall",
    "Cinepax Packages Mall",
    "lahore",
    "Packages Mall, Walton Road, Lahore",
    31.47168923714777,
    74.35692149646812,
  ],
  [
    "cinestar-township-lahore",
    "CineStar Township",
    "lahore",
    "Township, Lahore",
    31.450402964635277,
    74.31080216763247,
  ],
  [
    "universal-emporium-mall-lahore",
    "Universal Cinemas Emporium Mall",
    "lahore",
    "Nishat Emporium Mall, Lahore",
    31.467151031607372,
    74.26677349646782,
  ],
  [
    "cinepax-ocean-mall",
    "Cinepax Ocean Mall",
    "karachi",
    "Ocean Mall, Clifton, Karachi",
    24.82401989059472,
    67.03598697114558,
  ],
  [
    "cinepax-world-trade-center",
    "Cinepax World Trade Center",
    "islamabad",
    "World Trade Center, Islamabad",
    33.5215501394146,
    73.15827985420117,
  ],
].map(([id, name, city, address, lat, lng]) => ({
  id,
  chain: id.split("-")[0],
  name,
  city,
  address,
  websiteUrl: "https://cinema.example.test",
  facilities: [],
  seatsEnabled: id === "cinestar-township-lahore",
  lastScrapedAt: at(today(), "08:08"),
  health: { status: "ok", lastSuccessAt: at(today(), "08:08") },
  location: { lat, lng },
}));
const cinema = (id) => CINEMAS.find((c) => c.id === id);

// --- movies -----------------------------------------------------------------------------
const GENRES = ["horror", "comedy", "action", "romance", "drama"];
const LANGS = ["ur", "en", "pa"];
const MOVIES = Array.from({ length: 22 }, (_, i) => {
  const n = i + 1;
  const title =
    n === 1 ? "Sanjog" : n === 2 ? "Hexed" : `Fixture Film ${String(n).padStart(2, "0")}`;
  return {
    id: hex(n, 24),
    slug: title.toLowerCase().replace(/[^a-z0-9]+/g, "-"),
    title,
    year: 2026,
    synopsis: `A fixture synopsis for ${title}.`,
    genres: [GENRES[i % GENRES.length]],
    runtimeMin: 100 + i,
    languages: [LANGS[i % LANGS.length]],
    rating: { certification: "U" },
    poster: {
      key: `movies/${hex(n, 24)}/poster-${hex(n, 8)}`,
      width: 780,
      height: 1170,
      ...(n === 1 || n === 3 ? { phone: true } : {}),
    },
    // A TMDB backdrop for the first four; Fixture Film 05 and later have none. Fixture Film 03
    // is the featured movie on / and /lahore (at the most cinemas, then first A–Z). Sanjog and
    // Fixture Film 03 have the w640 phone copy of both images (audit F-007); the others are
    // from before it existed.
    ...(n <= 4
      ? {
          backdrop: {
            key: `movies/${hex(n, 24)}/backdrop-${hex(n, 8)}`,
            width: 1920,
            height: 1080,
            ...(n === 1 || n === 3 ? { phone: true } : {}),
          },
        }
      : {}),
    matchStatus: "matched",
    nowShowing: true,
  };
});
// Announced, without showtimes (coming soon, M34): days ahead per chain. "Soon Film 05" is past
// the six weeks of posters, so it is in the "Later" list; "Soon Film 04" has no poster.
const SOON = [
  { cinepax: 7, universal: 7 },
  { cinepax: 7 },
  { universal: 14, cinepax: 21 },
  { cinepax: 14 },
  { cinepax: 90 },
].map((chains, i) => {
  const n = 101 + i;
  const title = `Soon Film ${String(i + 1).padStart(2, "0")}`;
  const announced = Object.entries(chains)
    .map(([chain, days]) => ({ chain, date: addDays(today(), days) }))
    .sort((a, b) => a.date.localeCompare(b.date));
  return {
    id: hex(n, 24),
    slug: title.toLowerCase().replaceAll(" ", "-"),
    title,
    synopsis: `A fixture synopsis for ${title}.`,
    genres: [GENRES[i % GENRES.length]],
    languages: [LANGS[i % LANGS.length]],
    rating: {},
    poster:
      i === 3
        ? null
        : { key: `movies/${hex(n, 24)}/poster-${hex(n, 8)}`, width: 780, height: 1170 },
    matchStatus: "matched",
    nowShowing: false,
    date: announced[0].date,
    announced,
  };
});
const movie = (slug) => MOVIES.find((m) => m.slug === slug);
const soonMovie = (slug) => SOON.find((m) => m.slug === slug) ?? null;

// Which movies play where: Lahore gets all 22 (to exercise the 18-poster cap), the others a few.
const PROGRAMME = {
  "cinestar-township-lahore": MOVIES.slice(0, 22),
  "cinepax-packages-mall": MOVIES.slice(0, 6),
  "universal-emporium-mall-lahore": MOVIES.slice(2, 8),
  "cinepax-ocean-mall": MOVIES.slice(0, 3),
  "cinepax-world-trade-center": MOVIES.slice(1, 3),
};

// A real-looking booking page per chain; Universal publishes none, so its times are plain text
// (the 2-tap booking test checks both). Ids are stable per cinema, movie, date and slot, so a
// test can match a chip on the page (`data-showtime-id`) to the API's showtime.
const BOOKING = {
  cinepax: (id) => `https://www.cinepax.com/booking/${id}`,
  cinestar: (id) => `https://cinestar.com.pk/booking/${id}`,
};
function shows(cinemaId, m, date) {
  // 17:10Z = 10:10 PM PKT; 17:15Z = 10:15 PM (the PKT display assertion); Hexed also in 3D.
  // Close together on purpose: the site hides started shows and moves to tomorrow after the last
  // one, so between the two a page has half its times and tests that expect both fail (the first
  // was at 8:30 PM until 2026-12-31, which failed a run at 9 PM).
  const base = [
    { startsAt: at(date, "17:10"), format: "2D" },
    { startsAt: at(date, "17:15"), format: m.slug === "hexed" ? "3D" : "2D" },
  ];
  const c = cinema(cinemaId);
  return base.map((s, k) => ({
    id: `${cinemaId}-${m.slug}-${date}-${k}`,
    cinemaId,
    movieId: m.id,
    startsAt: s.startsAt,
    format: s.format,
    language: m.languages[0],
    hall: "Screen 1",
    seats:
      cinemaId === "cinestar-township-lahore"
        ? { status: "available", asOf: at(date, "08:00") }
        : { status: "unknown" },
    ...(BOOKING[c.chain] ? { bookingUrl: BOOKING[c.chain](`${m.slug}-${date}-${k}`) } : {}),
    status: "active",
    cinema: { name: c.name, city: c.city },
    movie: { title: m.title, slug: m.slug, posterKey: m.poster.key, genres: m.genres },
  }));
}

// `city` null is "All cities": every city, as the real API without `?city=`.
const inCity = (c, city) => !city || c.city === city;

const listItem = (m, city, date) => {
  const ids = CINEMAS.filter((c) => inCity(c, city) && PROGRAMME[c.id].includes(m)).map(
    (c) => c.id,
  );
  return {
    ...m,
    formats: m.slug === "hexed" ? ["2D", "3D"] : ["2D"],
    cinemaIds: ids,
    nextStartsAt: at(date, "17:10"),
  };
};

// Only today to today + 5 have shows: the rest of the range (today + 6 to + 14) has nothing
// listed yet (`/api/v1/days` leaves it out), so the day strip hides those days and "Choose
// date" marks them "no shows listed yet".
const LISTED_DAYS = 6;
const listed = (date) => date < addDays(today(), LISTED_DAYS);

// --- routes -------------------------------------------------------------------------------
function route(path, q) {
  const date = q.get("date") ?? today();
  if (path === "/api/v1/health") return { status: "ok", db: "ok", version: "e2e" };
  if (path === "/api/v1/cities") return CITIES;
  if (path === "/api/v1/cinemas") {
    const city = q.get("city");
    return CINEMAS.filter((c) => !city || c.city === city);
  }
  if (path === "/api/v1/movies") {
    const city = q.get("city");
    const playing = CINEMAS.filter((c) => inCity(c, city)).flatMap((c) => PROGRAMME[c.id]);
    const list = [...new Set(playing)].map((m) => listItem(m, city, date));
    // Other days have a shorter programme, so a spec can tell which day a page shows
    // (the midnight rollover spec: tomorrow in Lahore is Sanjog, Hexed, Fixture Film 03).
    if (!listed(date)) return [];
    return date === today() ? list : list.slice(0, 3);
  }
  if (path === "/api/v1/coming-soon") return SOON;
  if (path === "/api/v1/days") {
    const city = q.get("city");
    const open = CINEMAS.filter(
      (c) => inCity(c, city) && (!q.get("cinema") || c.id === q.get("cinema")),
    );
    const mv = q.get("movie") ? movie(q.get("movie")) : null;
    if (q.get("movie") && !mv) return [];
    const at0 = open.filter((c) => !mv || PROGRAMME[c.id].includes(mv));
    const movies = new Set(at0.flatMap((c) => (mv ? [mv] : PROGRAMME[c.id])));
    return at0.length === 0
      ? []
      : Array.from({ length: LISTED_DAYS }, (_, i) => ({
          date: addDays(today(), i),
          movies: i === 0 ? movies.size : Math.min(3, movies.size),
          cinemas: at0.length,
        }));
  }
  if (path === "/api/v1/search") {
    const term = (q.get("q") ?? "").toLowerCase();
    return {
      query: term,
      movies: MOVIES.filter((m) => m.title.toLowerCase().includes(term)).slice(0, 10),
      cinemas: CINEMAS.filter((c) => c.name.toLowerCase().includes(term)).slice(0, 10),
    };
  }
  if (path === "/api/v1/status")
    return CINEMAS.map((c) => ({
      id: c.id,
      name: c.name,
      city: c.city,
      status: "ok",
      lastSuccessAt: c.lastScrapedAt,
      lastScrapedAt: c.lastScrapedAt,
      runs: [{ job: "full", status: "ok", startedAt: at(today(), "08:07"), errors: [] }],
    }));
  let m = path.match(/^\/api\/v1\/movies\/([a-z0-9-]+)\/showtimes$/);
  if (m) {
    const mv = movie(m[1]);
    const soon = soonMovie(m[1]);
    if (soon) return { movie: soon, date, cinemas: [] };
    if (!mv) return null;
    const city = q.get("city");
    const groups = CINEMAS.filter((c) => inCity(c, city) && PROGRAMME[c.id].includes(mv)).map(
      (c) => ({ cinema: c, showtimes: shows(c.id, mv, date) }),
    );
    return { movie: mv, ...(city ? { city } : {}), date, cinemas: groups };
  }
  m = path.match(/^\/api\/v1\/movies\/([a-z0-9-]+)$/);
  if (m) return movie(m[1]) ?? soonMovie(m[1]);
  m = path.match(/^\/api\/v1\/cinemas\/([a-z0-9-]+)\/showtimes$/);
  if (m) {
    const c = cinema(m[1]);
    if (!c) return null;
    return {
      cinema: c,
      date,
      movies: PROGRAMME[c.id].map((mv) => ({ movie: mv, showtimes: shows(c.id, mv, date) })),
    };
  }
  m = path.match(/^\/api\/v1\/cinemas\/([a-z0-9-]+)$/);
  if (m) return cinema(m[1]) ?? null;
  return undefined;
}

// Posters and backdrops for Lighthouse (P3-13), which cannot intercept requests: with
// NEXT_PUBLIC_IMAGE_BASE=http://127.0.0.1:3200/img every image is this fixture, sent with
// the same immutable caching as the real Worker. The Playwright specs use their own
// `.invalid` base and route interception instead.
const POSTER = readFileSync(new URL("./fixtures/poster.webp", import.meta.url));
const POSTER_PATH =
  /^\/img\/movies\/[0-9a-f]{24}\/(poster-[0-9a-f]{8}-w(185|342|640|780)|backdrop-[0-9a-f]{8}-w(640|780|1280|1920))\.webp$/;

createServer((req, res) => {
  const url = new URL(req.url ?? "/", `http://127.0.0.1:${PORT}`);
  if (POSTER_PATH.test(url.pathname)) {
    res.setHeader("Content-Type", "image/webp");
    res.setHeader("Cache-Control", "public, max-age=31536000, immutable");
    res.end(POSTER);
    return;
  }
  const data = route(url.pathname, url.searchParams);
  res.setHeader("Content-Type", "application/json");
  if (data === undefined || data === null) {
    res.statusCode = 404;
    res.end(JSON.stringify({ error: { code: "not_found", message: "Not found" } }));
    return;
  }
  res.end(
    JSON.stringify({
      data,
      meta: { generatedAt: new Date().toISOString(), dataAsOf: at(today(), "08:08") },
    }),
  );
}).listen(PORT, "127.0.0.1", () => {
  console.log(
    `mock API on http://127.0.0.1:${PORT} (today ${today()} PKT, tomorrow ${addDays(today(), 1)})`,
  );
});
