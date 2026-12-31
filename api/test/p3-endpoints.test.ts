import { readFileSync } from "node:fs";
import { ObjectId, type Db, MongoClient } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { dbAccess, resetDb } from "../src/db.js";
import { addDays, pktDate } from "../src/lib/dates.js";
import {
  CinemaDetailResponse,
  CinemaShowtimesResponse,
  MovieDetailResponse,
  NearbyResponse,
  SearchResponse,
  StatusResponse,
} from "../src/schemas/responses.js";
import { wordPrefix } from "../src/lib/searchMatch.js";

/** P3-01: /cinemas/nearby, /cinemas/:id, /cinemas/:id/showtimes, /movies/:slug, /search,
 * /status (plan §9.1). */

const MATCH_CASES = JSON.parse(
  readFileSync(new URL("../../shared/fixtures/search-match.json", import.meta.url), "utf8"),
) as { q: string; name: string; matches: boolean }[];

let mongo: MongoMemoryServer;
let client: MongoClient;
let db: Db;
const saved = { ...process.env };
const TODAY = pktDate(new Date());
const D1 = addDays(TODAY, 1);
const D2 = addDays(TODAY, 2);
const pkt = (date: string, hhmm: string): Date => new Date(`${date}T${hhmm}:00+05:00`);

const BELKIS = new ObjectId("6740a1b2c3d4e5f6a7b8c9d0");
const AVENGERS = new ObjectId("6740a1b2c3d4e5f6a7b8c9d1");
const OLD = new ObjectId("6740a1b2c3d4e5f6a7b8c9d2");

function cinema(
  id: string,
  name: string,
  city: string,
  lngLat: [number, number],
  enabled = true,
): Record<string, unknown> {
  return {
    _id: id,
    chain: "cinepax",
    name,
    city,
    address: "Somewhere",
    location: { type: "Point", coordinates: lngLat },
    websiteUrl: "https://example.pk",
    facilities: [],
    enabled,
    seatsEnabled: false,
    health: { status: "ok", lastSuccessAt: new Date("2026-11-30T13:07:00Z") },
    lastScrapedAt: new Date("2026-11-30T13:08:00Z"),
  };
}

const movie = (_id: ObjectId, slug: string, title: string, extra: object = {}) => ({
  _id,
  slug,
  localKey: slug,
  title,
  genres: ["drama"],
  languages: ["ur"],
  rating: {},
  poster: null,
  matchStatus: "matched",
  nowShowing: true,
  ...extra,
});

let n = 0;
function show(movieId: ObjectId, cinemaId: string, startsAt: Date, status = "active") {
  n += 1;
  return {
    _id: n.toString(16).padStart(40, "0"),
    cinemaId,
    movieId,
    startsAt,
    format: "2D",
    language: "ur",
    seats: { status: "unknown" },
    status,
    cinema: { name: cinemaId, city: "lahore" },
    movie: { title: "x", slug: "x", posterKey: null, genres: [] },
  };
}

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ binary: { version: "7.0.14" } });
  client = await new MongoClient(mongo.getUri()).connect();
  db = client.db("moviespk_p3_dev");
  process.env.MONGODB_URI_API = mongo.getUri();
  process.env.MONGODB_DB = "moviespk_p3_dev";
  await db.collection("cinemas").createIndex({ location: "2dsphere" });
  await db.collection("movies").createIndex({ title: "text", originalTitle: "text" });
  await db.collection("scrape_runs").createIndex({ cinemaId: 1, startedAt: -1 });
  await db
    .collection("cinemas")
    .insertMany([
      cinema("cinepax-packages-mall", "Cinepax Packages Mall", "lahore", [74.3569, 31.4717]),
      cinema("universal-emporium-mall-lahore", "Universal Emporium", "lahore", [74.2668, 31.4672]),
      cinema("cinestar-township-lahore", "CineStar Township", "lahore", [74.3108, 31.4504]),
      cinema("cinepax-ocean-mall", "Cinepax Ocean Mall", "karachi", [67.036, 24.824]),
      cinema("closed-cinema", "Closed Cinema", "lahore", [74.3108, 31.4504], false),
    ] as never[]);
  await db.collection("movies").insertMany([
    movie(BELKIS, "belkis-2026", "Belkis"),
    movie(AVENGERS, "avengers-endgame-encore", "Avengers: Endgame Encore (Re-release)"),
    movie(OLD, "old-film", "Belkis Returns"), // no upcoming shows
  ] as never[]);
  await db.collection("showtimes").insertMany([
    show(BELKIS, "cinestar-township-lahore", pkt(D1, "19:30")),
    show(BELKIS, "cinestar-township-lahore", pkt(D2, "00:15")), // after midnight → D2
    show(AVENGERS, "cinestar-township-lahore", pkt(D1, "21:00")),
    show(AVENGERS, "cinestar-township-lahore", pkt(D1, "18:00"), "cancelled"),
    show(AVENGERS, "cinepax-ocean-mall", pkt(D1, "20:00")),
  ] as never[]);
  const runs = [...Array(9).keys()].map((i) => ({
    job: "full",
    cinemaId: "cinestar-township-lahore",
    startedAt: new Date(Date.UTC(2026, 10, 30, i)),
    finishedAt: new Date(Date.UTC(2026, 10, 30, i, 1)),
    status: i === 8 ? "drift" : "ok",
    counts: i === 7 ? { showtimes: 0 } : i === 6 ? { showtimes: 12 } : {},
    errors:
      i === 8
        ? [
            {
              type: "SchemaDriftError",
              message: `vista: no div.film-list ${"x".repeat(300)}`,
              url: "/browsing/Cinemas/Details/0005",
            },
          ]
        : [],
  }));
  await db
    .collection("scrape_runs")
    .insertMany([...runs, { job: "canary", cinemaId: "canary", startedAt: new Date() }] as never[]);
}, 120_000);

afterAll(async () => {
  process.env = { ...saved };
  await resetDb();
  await client.close();
  await mongo.stop();
});

afterEach(() => {
  vi.restoreAllMocks();
});

const ids = (body: { data: { id: string }[] }) => body.data.map((c) => c.id);

describe("GET /api/v1/cinemas/nearby", () => {
  it("orders enabled cinemas by distance inside the radius", async () => {
    const res = await request(app).get("/api/v1/cinemas/nearby?lat=31.45&lng=74.30&radiusKm=10");
    expect(res.status).toBe(200);
    NearbyResponse.parse(res.body);
    expect(ids(res.body)).toEqual([
      "cinestar-township-lahore",
      "universal-emporium-mall-lahore",
      "cinepax-packages-mall",
    ]);
    const km = res.body.data.map((c: { distanceKm: number }) => c.distanceKm);
    expect(km).toEqual([...km].sort((a, b) => a - b));
    expect(km[0]).toBeLessThan(2);
    expect(res.body.data[0].location).toEqual({ lat: 31.4504, lng: 74.3108 });
    expect(res.headers["vercel-cdn-cache-control"]).toBe("max-age=3600");
  });

  it("respects radiusKm and limit", async () => {
    const r5 = await request(app).get("/api/v1/cinemas/nearby?lat=31.45&lng=74.30&radiusKm=5");
    expect(ids(r5.body)).toEqual(["cinestar-township-lahore", "universal-emporium-mall-lahore"]);
    const one = await request(app).get("/api/v1/cinemas/nearby?lat=31.45&lng=74.30&limit=1");
    expect(ids(one.body)).toEqual(["cinestar-township-lahore"]);
  });

  it.each([
    ["lat=31.523&lng=74.30", "non-canonical lat (3 decimals)"],
    ["lat=31.52&lng=74.30", "not a multiple of 0.05"],
    ["lat=40.00&lng=74.30", "outside the service area"],
    ["lat=31.45&lng=74.30&radiusKm=7", "radius not in the set"],
    ["lat=31.45&lng=74.30&limit=51", "limit over 50"],
    ["lat=31.45", "lng missing"],
    ["lat=31.45&lng=74.30&lat2=1", "unknown parameter"],
  ])("%s → 400 (%s), no DB call", async (qs) => {
    const spy = vi.spyOn(dbAccess, "getDb");
    const res = await request(app).get(`/api/v1/cinemas/nearby?${qs}`);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("bad_request");
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("GET /api/v1/cinemas/:id", () => {
  it("returns one enabled cinema", async () => {
    const res = await request(app).get("/api/v1/cinemas/cinestar-township-lahore");
    expect(res.status).toBe(200);
    CinemaDetailResponse.parse(res.body);
    expect(res.body.meta.dataAsOf).toBe("2026-11-30T13:08:00.000Z");
  });

  it.each(["closed-cinema", "nowhere", "Bad_ID"])("%s → 404", async (id) => {
    expect((await request(app).get(`/api/v1/cinemas/${id}`)).status).toBe(404);
  });

  it("a malformed id never reaches the database", async () => {
    const spy = vi.spyOn(dbAccess, "getDb");
    expect((await request(app).get(`/api/v1/cinemas/${"a".repeat(81)}`)).status).toBe(404);
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("GET /api/v1/cinemas/:id/showtimes", () => {
  it("groups the PKT day's active shows by movie", async () => {
    const res = await request(app).get(
      `/api/v1/cinemas/cinestar-township-lahore/showtimes?date=${D1}`,
    );
    expect(res.status).toBe(200);
    CinemaShowtimesResponse.parse(res.body);
    const groups = res.body.data.movies as { movie: { slug: string }; showtimes: unknown[] }[];
    expect(groups.map((g) => [g.movie.slug, g.showtimes.length])).toEqual([
      ["avengers-endgame-encore", 1], // the cancelled 18:00 is hidden
      ["belkis-2026", 1], // 00:15 belongs to D2
    ]);
    const d2 = await request(app).get(
      `/api/v1/cinemas/cinestar-township-lahore/showtimes?date=${D2}`,
    );
    expect(d2.body.data.movies.map((g: { movie: { slug: string } }) => g.movie.slug)).toEqual([
      "belkis-2026",
    ]);
  });

  it("validates the date and the cinema", async () => {
    const bad = `/api/v1/cinemas/cinestar-township-lahore/showtimes?date=${addDays(TODAY, 15)}`;
    expect((await request(app).get(bad)).status).toBe(400);
    expect((await request(app).get("/api/v1/cinemas/closed-cinema/showtimes")).status).toBe(404);
  });
});

describe("GET /api/v1/movies/:slug", () => {
  it("returns the movie", async () => {
    const res = await request(app).get("/api/v1/movies/belkis-2026");
    expect(res.status).toBe(200);
    MovieDetailResponse.parse(res.body);
    expect(res.body.data.title).toBe("Belkis");
    expect(JSON.stringify(res.body)).not.toMatch(/localKey/);
  });

  it("404 for an unknown slug; 400 for a parameter", async () => {
    expect((await request(app).get("/api/v1/movies/nope")).status).toBe(404);
    expect((await request(app).get("/api/v1/movies/belkis-2026?x=1")).status).toBe(400);
  });
});

describe("GET /api/v1/search", () => {
  const search = (qs: string) => request(app).get(`/api/v1/search?${qs}`);

  it("finds movies by word prefix and by text, only ones with upcoming shows", async () => {
    const res = await search("q=aveng");
    expect(res.status).toBe(200);
    SearchResponse.parse(res.body);
    expect(res.body.data.movies.map((m: { slug: string }) => m.slug)).toEqual([
      "avengers-endgame-encore",
    ]);
    const belkis = await search("q=Belkis");
    expect(belkis.body.data.query).toBe("belkis");
    // "Belkis Returns" has no upcoming show
    expect(belkis.body.data.movies.map((m: { slug: string }) => m.slug)).toEqual(["belkis-2026"]);
    expect(res.headers["vercel-cdn-cache-control"]).toBe("max-age=600");
  });

  it("finds cinemas by a word prefix of the name, scoped by city", async () => {
    const res = await search("q=township");
    expect(res.body.data.cinemas.map((c: { id: string }) => c.id)).toEqual([
      "cinestar-township-lahore",
    ]);
    const karachi = await search("q=cinepax&city=karachi");
    expect(karachi.body.data.cinemas.map((c: { id: string }) => c.id)).toEqual([
      "cinepax-ocean-mall",
    ]);
    const lahoreOnly = await search("q=aveng&city=lahore");
    expect(lahoreOnly.body.data.movies).toHaveLength(1); // showing at Township
  });

  it("finds a name whatever its punctuation, in MongoDB too", async () => {
    const id = new ObjectId();
    await db
      .collection("movies")
      .insertOne(movie(id, "spider-man", "Spider-Man: Brand New Day") as never);
    await db
      .collection("showtimes")
      .insertOne(show(id, "cinestar-township-lahore", pkt(D1, "17:00")) as never);
    try {
      for (const q of ["spiderman", "spider man", "spider-man", "spiderman brand"]) {
        const res = await search(`q=${encodeURIComponent(q)}`);
        expect(res.body.data.movies.map((m: { slug: string }) => m.slug)).toEqual(["spider-man"]);
      }
      expect((await search("q=pider")).body.data.movies).toEqual([]);
    } finally {
      await db.collection("movies").deleteOne({ _id: id });
      await db.collection("showtimes").deleteMany({ movieId: id });
    }
  });

  it("matches the examples the website is tested with, here and in MongoDB", async () => {
    const names = db.collection("search_match_names");
    await names.insertMany([...new Set(MATCH_CASES.map((c) => c.name))].map((name) => ({ name })));
    for (const { q, name, matches } of MATCH_CASES) {
      expect(wordPrefix(q).test(name), `${q} in ${name}`).toBe(matches);
      const found = await names.countDocuments({ $and: [{ name }, { name: wordPrefix(q) }] });
      expect(found, `${q} in ${name}, MongoDB`).toBe(matches ? 1 : 0);
    }
    await names.drop();
  });

  it("treats regex characters as text", async () => {
    const res = await search(`q=${encodeURIComponent("(.*")}`);
    expect(res.status).toBe(200);
    expect(res.body.data.movies).toEqual([]);
  });

  it.each(["q=b", `q=${"a".repeat(41)}`, "q=%20%20b%20", "city=lahore", "q=ab&x=1"])(
    "%s → 400",
    async (qs) => {
      expect((await search(qs)).status).toBe(400);
    },
  );
});

describe("GET /api/v1/status", () => {
  it("lists enabled cinemas with their last 7 runs, type and summary only", async () => {
    const res = await request(app).get("/api/v1/status");
    expect(res.status).toBe(200);
    StatusResponse.parse(res.body);
    expect(res.body.data.map((c: { id: string }) => c.id)).not.toContain("closed-cinema");
    expect(res.body.data.map((c: { id: string }) => c.id)).not.toContain("canary");
    const township = res.body.data.find((c: { id: string }) => c.id === "cinestar-township-lahore");
    expect(township.runs).toHaveLength(7);
    expect(township.runs[0]).not.toHaveProperty("listed");
    expect(township.runs[1].listed).toBe(0);
    expect(township.runs[2].listed).toBe(12);
    expect(township.runs[0].status).toBe("drift"); // newest first
    const [error] = township.runs[0].errors;
    expect(error.type).toBe("SchemaDriftError");
    expect(error.summary.length).toBeLessThanOrEqual(120);
    expect(error.summary).toMatch(/^vista: no div\.film-list x+…$/);
    expect(JSON.stringify(res.body)).not.toMatch(/browsing|"url"|"message"|counts/);
    expect(res.headers["vercel-cdn-cache-control"]).toBe("max-age=300");
  });
});
