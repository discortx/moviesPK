import { ObjectId, type Db, MongoClient } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { dbAccess, resetDb } from "../src/db.js";
import { addDays, pktDate } from "../src/lib/dates.js";
import { POLICIES, type RouteKey, type RoutePolicy } from "../src/policies.js";

/** P3-02: the policy table (cache headers of every route), unknown/invalid parameters never
 * reach the database, payload caps, and data ETags (plan §9.1, §9.2). */

let mongo: MongoMemoryServer;
let client: MongoClient;
let db: Db;
const saved = { ...process.env };
const D1 = addDays(pktDate(new Date()), 1);
const MOVIE = new ObjectId("6740a1b2c3d4e5f6a7b8c9d0");

/** One valid request per route. */
const SAMPLE: Record<RouteKey, string> = {
  "/api/v1/health": "/api/v1/health",
  "/api/v1/cities": "/api/v1/cities",
  "/api/v1/cinemas": "/api/v1/cinemas?city=lahore",
  "/api/v1/cinemas/nearby": "/api/v1/cinemas/nearby?lat=31.45&lng=74.30",
  "/api/v1/cinemas/:id": "/api/v1/cinemas/township",
  "/api/v1/cinemas/:id/showtimes": `/api/v1/cinemas/township/showtimes?date=${D1}`,
  "/api/v1/movies": `/api/v1/movies?city=lahore&date=${D1}`,
  "/api/v1/movies/:slug": "/api/v1/movies/belkis",
  "/api/v1/movies/:slug/showtimes": `/api/v1/movies/belkis/showtimes?city=lahore&date=${D1}`,
  "/api/v1/coming-soon": "/api/v1/coming-soon",
  "/api/v1/days": "/api/v1/days?city=lahore&movie=belkis",
  "/api/v1/search": "/api/v1/search?q=bel",
  "/api/v1/status": "/api/v1/status",
};

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ binary: { version: "7.0.14" } });
  client = await new MongoClient(mongo.getUri()).connect();
  db = client.db("moviespk_policies_dev");
  process.env.MONGODB_URI_API = mongo.getUri();
  process.env.MONGODB_DB = "moviespk_policies_dev";
  await db.collection("cinemas").createIndex({ location: "2dsphere" });
  await db.collection("movies").createIndex({ title: "text", originalTitle: "text" });
  await db.collection("cinemas").insertOne({
    _id: "township" as never,
    chain: "cinestar",
    name: "CineStar Township",
    city: "lahore",
    address: "Township",
    location: { type: "Point", coordinates: [74.3108, 31.4504] },
    websiteUrl: "https://cinestar.pk",
    facilities: [],
    enabled: true,
    seatsEnabled: false,
    health: { status: "ok" },
  });
  await db.collection("movies").insertOne({
    _id: MOVIE,
    slug: "belkis",
    title: "Belkis",
    genres: [],
    languages: [],
    rating: {},
    poster: null,
    matchStatus: "unmatched",
    nowShowing: true,
  });
  // 305 shows for one cinema and day: the 300 cap must hold.
  await db.collection("showtimes").insertMany(
    [...Array(305).keys()].map((i) => ({
      _id: i.toString(16).padStart(40, "0"),
      cinemaId: "township",
      movieId: MOVIE,
      startsAt: new Date(new Date(`${D1}T00:00:00+05:00`).getTime() + i * 60_000),
      format: "2D",
      language: "ur",
      seats: { status: "unknown" },
      status: "active",
      cinema: { name: "CineStar Township", city: "lahore" },
      movie: { title: "Belkis", slug: "belkis", posterKey: null, genres: [] },
    })) as never[],
  );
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

// --- the table ------------------------------------------------------------------------------

function expectedCdn(p: RoutePolicy): string | undefined {
  if (p.cache === "no-store") return undefined;
  const parts = [`max-age=${p.cache.cdnTtl}`];
  if (p.cache.swr !== undefined) parts.push(`stale-while-revalidate=${p.cache.swr}`);
  if (p.cache.sie !== undefined) parts.push(`stale-if-error=${p.cache.sie}`);
  return parts.join(", ");
}

describe("cache headers of every route (plan §9.1)", () => {
  it.each(Object.keys(POLICIES) as RouteKey[])("%s", async (route) => {
    const p: RoutePolicy = POLICIES[route];
    // At noon PKT: without a date, `today` routes cut their TTL to end at 00:00 PKT.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date(`${pktDate(new Date())}T12:00:00+05:00`));
    const res = await request(app).get(SAMPLE[route]);
    vi.useRealTimers();
    expect(res.status).toBe(200);
    if (p.cache === "no-store") {
      expect(res.headers["cache-control"]).toBe("no-store");
      expect(res.headers["vercel-cdn-cache-control"]).toBeUndefined();
      expect(res.headers.etag).toBeUndefined();
      return;
    }
    expect(res.headers["vercel-cdn-cache-control"]).toBe(expectedCdn(p));
    expect(res.headers["cache-control"]).toBe("public, max-age=60");
    expect(res.headers["x-vercel-enable-rewrite-caching"]).toBe("1");
    expect(res.headers.etag).toMatch(/^"[\w-]{27}"$/);
  });

  it("the values match the plan's §9.1 table", () => {
    const ttl = (r: RouteKey) => expectedCdn(POLICIES[r]);
    expect(ttl("/api/v1/cities")).toBe("max-age=3600, stale-while-revalidate=86400");
    expect(ttl("/api/v1/cinemas")).toBe("max-age=3600, stale-while-revalidate=86400");
    for (const r of [
      "/api/v1/cinemas/nearby",
      "/api/v1/cinemas/:id",
      "/api/v1/movies/:slug",
    ] as const)
      expect(ttl(r)).toBe("max-age=3600");
    for (const r of [
      "/api/v1/cinemas/:id/showtimes",
      "/api/v1/movies",
      "/api/v1/movies/:slug/showtimes",
    ] as const)
      expect(ttl(r)).toBe("max-age=300, stale-while-revalidate=600, stale-if-error=86400");
    expect(ttl("/api/v1/search")).toBe("max-age=600");
    expect(ttl("/api/v1/status")).toBe("max-age=300");
  });

  it("every registered route has a policy", () => {
    const paths: string[] = [];
    const walk = (stack: unknown[]): void => {
      for (const layer of stack as {
        route?: { path: string };
        handle?: { stack?: unknown[] };
      }[]) {
        if (layer.route) paths.push(layer.route.path);
        else if (layer.handle?.stack) walk(layer.handle.stack);
      }
    };
    walk((app as unknown as { router: { stack: unknown[] } }).router.stack);
    expect(paths.length).toBeGreaterThan(0);
    expect([...new Set(paths)].sort()).toEqual(Object.keys(POLICIES).sort());
  });
});

// --- payload caps -----------------------------------------------------------------------------

describe("payload caps", () => {
  it("every list route has a cap", () => {
    for (const r of [
      "/api/v1/cinemas",
      "/api/v1/cinemas/nearby",
      "/api/v1/cinemas/:id/showtimes",
      "/api/v1/movies",
      "/api/v1/movies/:slug/showtimes",
      "/api/v1/search",
      "/api/v1/status",
    ] as const) {
      const p: RoutePolicy = POLICIES[r];
      expect(p.cap, r).toBeGreaterThan(0);
    }
  });

  it("a day with 305 shows returns 300", async () => {
    const res = await request(app).get(SAMPLE["/api/v1/cinemas/:id/showtimes"]);
    expect(res.body.data.movies[0].showtimes).toHaveLength(300);
    const byMovie = await request(app).get(SAMPLE["/api/v1/movies/:slug/showtimes"]);
    expect(byMovie.body.data.cinemas[0].showtimes).toHaveLength(300);
  });
});

// --- ETag ---------------------------------------------------------------------------------------

describe("ETag", () => {
  it("is stable for the same data although generatedAt changes, and answers 304", async () => {
    const a = await request(app).get("/api/v1/cities");
    await new Promise((r) => setTimeout(r, 5));
    const b = await request(app).get("/api/v1/cities");
    expect(a.body.meta.generatedAt).not.toBe(b.body.meta.generatedAt);
    expect(a.headers.etag).toBe(b.headers.etag);

    const cached = await request(app)
      .get("/api/v1/cities")
      .set("If-None-Match", `W/${a.headers.etag}, "other"`);
    expect(cached.status).toBe(304);
    expect(cached.text).toBe("");
  });

  it("changes when the data changes", async () => {
    const before = await request(app).get("/api/v1/movies/belkis");
    await db.collection("movies").updateOne({ _id: MOVIE }, { $set: { title: "Belkis 2" } });
    const after = await request(app).get("/api/v1/movies/belkis");
    await db.collection("movies").updateOne({ _id: MOVIE }, { $set: { title: "Belkis" } });
    expect(after.headers.etag).not.toBe(before.headers.etag);
    const stale = await request(app)
      .get("/api/v1/movies/belkis")
      .set("If-None-Match", String(after.headers.etag));
    expect(stale.status).toBe(200); // the title went back: a different tag
  });

  it("errors carry no ETag", async () => {
    const res = await request(app).get("/api/v1/movies/nope");
    expect(res.status).toBe(404);
    expect(res.headers.etag).toBeUndefined();
  });
});

// --- errors are never cached (audit F-001) ---------------------------------------------------

describe("errors are never cached at the edge", () => {
  /** A cached error would be served to everyone for the route's TTL. */
  function expectUncached(res: request.Response) {
    expect(res.headers["cache-control"]).toBe("no-store");
    expect(res.headers["vercel-cdn-cache-control"]).toBeUndefined();
    expect(res.headers["x-vercel-enable-rewrite-caching"]).toBeUndefined();
    expect(res.headers.etag).toBeUndefined();
  }

  it.each(["/api/v1/movies/nope", "/api/v1/cinemas/nowhere", "/api/v1/movies/nope/showtimes"])(
    "a 404 from a cached route: %s",
    async (url) => {
      const res = await request(app).get(url);
      expect(res.status).toBe(404);
      expectUncached(res);
    },
  );

  it("a 400 from a cached route", async () => {
    const res = await request(app).get("/api/v1/movies?city=lahore&date=nope");
    expect(res.status).toBe(400);
    expectUncached(res);
  });

  it.each(["/api/v1/movies?city=lahore", "/api/v1/movies/belkis", "/api/v1/search?q=belkis"])(
    "a 500 when the database fails: %s",
    async (url) => {
      vi.spyOn(dbAccess, "getDb").mockRejectedValue(new Error("Atlas is down"));
      const res = await request(app).get(url);
      expect(res.status).toBe(500);
      expect(res.body).toEqual({ error: { code: "internal", message: "Internal server error" } });
      expectUncached(res);
    },
  );

  it("a good answer still carries the edge headers", async () => {
    const res = await request(app).get("/api/v1/movies/belkis");
    expect(res.status).toBe(200);
    expect(res.headers["vercel-cdn-cache-control"]).toBeDefined();
    expect(res.headers["cache-control"]).toBe("public, max-age=60");
  });
});

// --- 100 randomized invalid requests, zero DB calls ----------------------------------------------

/** Deterministic PRNG (mulberry32), so a failure reproduces. */
function rng(seed: number): () => number {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const BAD_VALUES: Record<string, string[]> = {
  city: ["quetta", "LAHORE", "", "lahore%00", "a".repeat(200)],
  date: ["2026-02-30", "tomorrow", "2026-1-1", addDays(pktDate(new Date()), 9), "1999-01-01"],
  lat: ["31.523", "31.52", "40.00", "abc", "-0.051", "1e2"],
  lng: ["74.333", "74.31", "90.00", "NaN"],
  radiusKm: ["7", "100", "-5", "five"],
  limit: ["0", "51", "100", "-1", "1.5"],
  q: ["a", " ", "a".repeat(41), ""],
};
const INJECTIONS = [
  "x[$ne]=1",
  "city[$gt]=",
  "q[$regex]=.*",
  "__proto__[a]=1",
  "where=1",
  "sort=-1",
];
const BAD_IDS = ["Bad_ID", "a".repeat(81), "has space", "%24ne", "-start", "end-"];

function invalidRequest(next: () => number): string {
  const pick = <T>(xs: readonly T[]): T => xs[Math.floor(next() * xs.length)] as T;
  const kind = Math.floor(next() * 5);
  const bad = (k: string) => `${k}=${encodeURIComponent(pick(BAD_VALUES[k] ?? [""]))}`;
  switch (kind) {
    case 0: {
      // an unknown or injected parameter on any route
      const base = pick(Object.values(SAMPLE));
      return `${base}${base.includes("?") ? "&" : "?"}${pick(INJECTIONS)}`;
    }
    case 1: // a bad city or date
      return next() < 0.5
        ? `/api/v1/movies?${bad("city")}&date=${D1}`
        : `/api/v1/movies?city=lahore&${bad("date")}`;
    case 2: // bad nearby coordinates or options
      return `/api/v1/cinemas/nearby?lat=31.45&lng=74.30&${bad(pick(["lat", "lng", "radiusKm", "limit"] as const))}`;
    case 3: // a bad search
      return `/api/v1/search?${bad("q")}`;
    default: // a malformed path id or slug
      return pick([
        `/api/v1/cinemas/${pick(BAD_IDS)}`,
        `/api/v1/cinemas/${pick(BAD_IDS)}/showtimes`,
        `/api/v1/movies/${pick(BAD_IDS)}`,
        `/api/v1/movies/${pick(BAD_IDS)}/showtimes?city=lahore`,
      ]);
  }
}

describe("invalid requests never reach the database", () => {
  it("100 randomized invalid requests: 400/404 and zero DB calls", async () => {
    const next = rng(20261130);
    const spy = vi.spyOn(dbAccess, "getDb");
    const seen: string[] = [];
    for (let i = 0; i < 100; i += 1) {
      const url = invalidRequest(next);
      seen.push(url);
      const res = await request(app).get(url);
      expect([400, 404], `${url} → ${res.status}`).toContain(res.status);
    }
    expect(spy).not.toHaveBeenCalled();
    expect(new Set(seen).size).toBeGreaterThan(40); // genuinely varied
  });
});
