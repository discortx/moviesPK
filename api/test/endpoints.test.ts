import { ObjectId, type Db, MongoClient } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
import { z } from "zod";
import app from "../src/app.js";
import { showtimeWindow } from "../src/routes/movies.js";
import { dbAccess, resetDb } from "../src/db.js";
import { addDays, pktDate } from "../src/lib/dates.js";
import { CinemaResponse, Meta, Movie, Showtime } from "../src/schemas/contract.js";

let mongo: MongoMemoryServer;
let client: MongoClient;
let db: Db;
const saved = { ...process.env };
const TODAY = pktDate(new Date());
const D1 = addDays(TODAY, 1);
const D2 = addDays(TODAY, 2);

/** A PKT wall-clock time on `date` as a UTC Date. */
const pkt = (date: string, hhmm: string): Date => new Date(`${date}T${hhmm}:00+05:00`);

const BELKIS = new ObjectId("6740a1b2c3d4e5f6a7b8c9d0");
const LOCAL = new ObjectId("6740a1b2c3d4e5f6a7b8c9d1");
const ROBOTS_ONLY = new ObjectId("6740a1b2c3d4e5f6a7b8c9d2");

function cinema(id: string, city: string, enabled = true): Record<string, unknown> {
  return {
    _id: id,
    chain: "cinepax",
    name: `Cinema ${id}`,
    city,
    address: "Main Boulevard",
    location: { type: "Point", coordinates: [74.35692, 31.47169] },
    websiteUrl: "https://web.cinepax.com",
    facilities: [],
    enabled,
    seatsEnabled: false,
    health: { status: "ok", lastSuccessAt: new Date(), lastRunAt: new Date() },
    lastScrapedAt: new Date("2026-11-26T02:08:00Z"),
    createdAt: new Date(),
    updatedAt: new Date(),
  };
}

const BELKIS_BACKDROP = `movies/${"a".repeat(24)}/backdrop-0a1b2c3d`;
const BELKIS_POSTER = `movies/${"a".repeat(24)}/poster-0a1b2c3d`;

function movie(_id: ObjectId, slug: string, title: string, extra: object = {}): object {
  return {
    _id,
    slug,
    localKey: slug,
    title,
    genres: ["horror"],
    languages: ["ur"],
    rating: { certification: "A" },
    poster: null,
    matchStatus: "matched",
    nowShowing: true,
    lastShowingAt: new Date(),
    updatedAt: new Date(),
    ...extra,
  };
}

let n = 0;
function show(movieId: ObjectId, cinemaId: string, startsAt: Date, extra: object = {}): object {
  n += 1;
  return {
    _id: n.toString(16).padStart(40, "0"),
    cinemaId,
    movieId,
    startsAt,
    format: "2D",
    language: "ur",
    seats: { status: "unknown" },
    status: "active",
    missCount: 0,
    lastSeenAt: new Date(),
    expireAt: new Date(startsAt.getTime() + 7 * 86400_000),
    cinema: { name: `Cinema ${cinemaId}`, city: "lahore" },
    movie: { title: "Belkis", slug: "belkis", posterKey: null, genres: ["horror"] },
    updatedAt: new Date(),
    ...extra,
  };
}

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ binary: { version: "7.0.14" } });
  client = await new MongoClient(mongo.getUri()).connect();
  db = client.db("moviespk_test_dev");
  process.env.MONGODB_URI_API = mongo.getUri();
  process.env.MONGODB_DB = "moviespk_test_dev";
  await db
    .collection("cinemas")
    .insertMany([
      cinema("packages", "lahore") as never,
      cinema("emporium", "lahore") as never,
      cinema("ocean", "karachi") as never,
      cinema("closed", "lahore", false) as never,
    ]);
  await db.collection("movies").insertMany([
    movie(BELKIS, "belkis", "Belkis", {
      tmdbId: 1196970,
      runtimeMin: 85,
      // With its w640 phone copy (audit F-007): the flag is part of the contract.
      backdrop: { key: BELKIS_BACKDROP, width: 1280, height: 720, phone: true },
      poster: { key: BELKIS_POSTER, width: 780, height: 1170, phone: true },
    }) as never,
    // `backdrop: null` = the scraper checked and TMDB has none: not sent.
    movie(LOCAL, "carry-on-jatta-4", "Carry On Jatta 4", {
      languages: [], // the scraper's usual: no language marker in the title
      matchStatus: "unmatched",
      backdrop: null,
    }) as never,
    movie(ROBOTS_ONLY, "only-closed", "Only At A Closed Cinema") as never,
  ]);
  await db.collection("showtimes").insertMany([
    show(BELKIS, "packages", pkt(D1, "23:30"), { hall: "Screen 4" }) as never,
    show(BELKIS, "emporium", pkt(D2, "00:15"), { format: "3D" }) as never, // after midnight
    show(BELKIS, "ocean", pkt(D1, "20:00")) as never, // other city
    show(BELKIS, "packages", pkt(D1, "18:00"), { status: "cancelled" }) as never,
    show(LOCAL, "packages", pkt(D1, "15:00"), {
      bookingUrl: "https://web.cinepax.com/b",
      language: "pa",
    }) as never,
    show(LOCAL, "packages", pkt(D1, "17:00"), { language: "en", status: "cancelled" }) as never,
    show(LOCAL, "closed", pkt(D1, "19:00"), { language: "hi" }) as never, // disabled cinema
    show(LOCAL, "packages", pkt(TODAY, "00:00"), { language: "sd" }) as never, // already over
    show(ROBOTS_ONLY, "closed", pkt(D1, "16:00")) as never, // disabled cinema
  ]);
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

const MovieItem = Movie.extend({
  formats: z.array(z.string()),
  cinemaIds: z.array(z.string()),
  nextStartsAt: z.iso.datetime(),
});
const envelope = <T extends z.ZodType>(data: T) => z.strictObject({ data, meta: Meta });

describe("GET /api/v1/cinemas", () => {
  it("lists enabled cinemas with {lat, lng} and no GeoJSON", async () => {
    const res = await request(app).get("/api/v1/cinemas");
    expect(res.status).toBe(200);
    envelope(z.array(CinemaResponse)).parse(res.body);
    expect(res.body.data.map((c: { id: string }) => c.id)).toEqual([
      "emporium",
      "ocean",
      "packages",
    ]);
    const item = res.body.data[0];
    expect(item.location).toEqual({ lat: 31.47169, lng: 74.35692 });
    expect(JSON.stringify(res.body)).not.toMatch(/"type"|"coordinates"|"enabled"|"createdAt"/);
    expect(res.headers["vercel-cdn-cache-control"]).toBe(
      "max-age=3600, stale-while-revalidate=86400",
    );
    expect(res.body.meta.dataAsOf).toBe("2026-11-26T02:08:00.000Z");
  });

  it("filters by city", async () => {
    const res = await request(app).get("/api/v1/cinemas?city=karachi");
    expect(res.body.data.map((c: { id: string }) => c.id)).toEqual(["ocean"]);
  });

  it("rejects an unknown city", async () => {
    expect((await request(app).get("/api/v1/cinemas?city=quetta")).status).toBe(400);
  });
});

describe("GET /api/v1/days", () => {
  const days = async (qs: string) => {
    const res = await request(app).get(`/api/v1/days${qs}`);
    expect(res.status).toBe(200);
    return res.body.data as { date: string; movies: number; cinemas: number }[];
  };

  it("lists the dates with shows to come in a city, with movie and cinema counts", async () => {
    // Today's 00:00 show is over; cancelled shows and the disabled cinema do not count.
    expect(await days("?city=lahore")).toEqual([
      { date: D1, movies: 2, cinemas: 1 },
      { date: D2, movies: 1, cinemas: 1 }, // the 00:15 show belongs to the next PKT date
    ]);
    // At noon: a request without a date is cut to end at 00:00 PKT, so pin the clock.
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(pkt(TODAY, "12:00"));
    const res = await request(app).get("/api/v1/days?city=lahore");
    vi.useRealTimers();
    expect(res.headers["vercel-cdn-cache-control"]).toBe(
      "max-age=300, stale-while-revalidate=600, stale-if-error=86400",
    );
  });

  it("without a city counts every city; a movie or a cinema narrows it", async () => {
    expect(await days("")).toEqual([
      { date: D1, movies: 2, cinemas: 2 },
      { date: D2, movies: 1, cinemas: 1 },
    ]);
    expect(await days("?city=lahore&movie=belkis")).toEqual([
      { date: D1, movies: 1, cinemas: 1 },
      { date: D2, movies: 1, cinemas: 1 },
    ]);
    expect(await days("?cinema=emporium")).toEqual([{ date: D2, movies: 1, cinemas: 1 }]);
  });

  it("reaches today + 14 (MAX_DAYS_AHEAD) and no further", async () => {
    const d14 = addDays(TODAY, 14);
    const far = [
      show(BELKIS, "packages", pkt(d14, "20:00")),
      show(BELKIS, "packages", pkt(addDays(TODAY, 15), "20:00")),
    ] as { _id: string }[];
    await db.collection("showtimes").insertMany(far as never[]);
    try {
      const dates = (await days("?city=lahore")).map((d) => d.date);
      expect(dates.at(-1)).toBe(d14);
      expect(dates).not.toContain(addDays(TODAY, 15));
    } finally {
      await db.collection("showtimes").deleteMany({ _id: { $in: far.map((s) => s._id) } as never });
    }
  });

  it("an unknown movie or a disabled cinema is an empty list; a bad slug is a 400", async () => {
    expect(await days("?movie=no-such-movie")).toEqual([]);
    expect(await days("?cinema=closed")).toEqual([]);
    expect((await request(app).get("/api/v1/days?movie=Bad_Slug")).status).toBe(400);
  });
});

describe("GET /api/v1/movies", () => {
  it("lists the movies showing in a city on a PKT date", async () => {
    const res = await request(app).get(`/api/v1/movies?city=lahore&date=${D1}`);
    expect(res.status).toBe(200);
    envelope(z.array(MovieItem)).parse(res.body);
    const items = res.body.data as z.infer<typeof MovieItem>[];
    expect(items.map((m) => m.slug)).toEqual(["belkis", "carry-on-jatta-4"]);
    const [belkis] = items;
    if (!belkis) throw new Error("no movies");
    expect(belkis.cinemaIds).toEqual(["packages"]); // 18:00 is cancelled; 00:15 is D2
    // The earliest show in scope: 23:30 (18:00 is cancelled; Karachi's 20:00 is another city).
    expect(belkis.nextStartsAt).toBe(pkt(D1, "23:30").toISOString());
    expect(belkis.formats).toEqual(["2D"]);
    expect(belkis.backdrop).toEqual({
      key: BELKIS_BACKDROP,
      width: 1280,
      height: 720,
      phone: true,
    });
    expect(belkis.poster).toEqual({ key: BELKIS_POSTER, width: 780, height: 1170, phone: true });
    expect(items[1]).not.toHaveProperty("backdrop");
    expect(res.headers["vercel-cdn-cache-control"]).toBe(
      "max-age=300, stale-while-revalidate=600, stale-if-error=86400",
    );
    expect(JSON.stringify(res.body)).not.toMatch(/localKey|lastShowingAt|updatedAt/);
  });

  it("puts the 00:15 show on the next PKT date", async () => {
    const res = await request(app).get(`/api/v1/movies?city=lahore&date=${D2}`);
    const items = res.body.data as z.infer<typeof MovieItem>[];
    expect(items.map((m) => [m.slug, m.cinemaIds, m.formats])).toEqual([
      ["belkis", ["emporium"], ["3D"]],
    ]);
  });

  it("without a city, lists the movies showing in every city", async () => {
    const res = await request(app).get(`/api/v1/movies?date=${D1}`);
    expect(res.status).toBe(200);
    const items = res.body.data as z.infer<typeof MovieItem>[];
    expect(items.map((m) => [m.slug, m.cinemaIds])).toEqual([
      ["belkis", ["ocean", "packages"]], // Lahore and Karachi
      ["carry-on-jatta-4", ["packages"]],
    ]); // never the disabled cinema's movie
    expect(items[0]?.nextStartsAt).toBe(pkt(D1, "20:00").toISOString()); // Karachi's is earlier
  });

  it("an empty city is still a 400", async () => {
    expect((await request(app).get(`/api/v1/movies?city=&date=${D1}`)).status).toBe(400);
  });

  it.each([
    [addDays(TODAY, 15), 400],
    [addDays(TODAY, -2), 400],
    [addDays(TODAY, -1), 200], // a request that crossed midnight (see dateParam)
    ["2026-02-30", 400],
    [addDays(TODAY, 7), 200],
    [addDays(TODAY, 14), 200], // the last day (MAX_DAYS_AHEAD)
  ])("date %s → %i", async (date, status) => {
    expect((await request(app).get(`/api/v1/movies?city=lahore&date=${date}`)).status).toBe(status);
  });

  it("yesterday is accepted but always empty: its shows are over", async () => {
    const late = show(BELKIS, "packages", pkt(addDays(TODAY, -1), "23:30")) as { _id: string };
    await db.collection("showtimes").insertOne(late as never);
    try {
      const res = await request(app).get(`/api/v1/movies?city=lahore&date=${addDays(TODAY, -1)}`);
      expect(res.status).toBe(200);
      expect(res.body.data).toEqual([]);
    } finally {
      await db.collection("showtimes").deleteOne({ _id: late._id as never });
    }
  });

  it("an unknown parameter is a 400 with no DB call", async () => {
    const spy = vi.spyOn(dbAccess, "getDb");
    const res = await request(app).get("/api/v1/movies?city=lahore&lat[$ne]=1");
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe("bad_request");
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("a movie's languages (audit F-006)", () => {
  it("the list adds the day's shows' languages to the stored ones", async () => {
    const res = await request(app).get(`/api/v1/movies?city=lahore&date=${D1}`);
    const items = res.body.data as z.infer<typeof MovieItem>[];
    expect(items.map((m) => [m.slug, m.languages])).toEqual([
      ["belkis", ["ur"]], // stored and shown: once
      ["carry-on-jatta-4", ["pa"]], // not the cancelled, disabled-cinema or past shows
    ]);
  });

  it("the detail adds the languages of every show still to come", async () => {
    const res = await request(app).get("/api/v1/movies/carry-on-jatta-4");
    expect(res.status).toBe(200);
    expect(res.body.data.languages).toEqual(["pa"]);
  });

  it("mergeLanguages keeps each language once, sorted", async () => {
    const { mergeLanguages } = await import("../src/routes/movies.js");
    expect(mergeLanguages(["ur"], ["pa", "ur"])).toEqual(["pa", "ur"]);
    expect(mergeLanguages(undefined, undefined)).toEqual([]);
  });
});

describe("GET /api/v1/movies/:slug/showtimes", () => {
  it("groups the day's showtimes by cinema", async () => {
    const res = await request(app).get(`/api/v1/movies/belkis/showtimes?city=lahore&date=${D1}`);
    expect(res.status).toBe(200);
    const Data = z.strictObject({
      movie: Movie,
      city: z.string(),
      date: z.string(),
      cinemas: z.array(z.strictObject({ cinema: CinemaResponse, showtimes: z.array(Showtime) })),
    });
    envelope(Data).parse(res.body);
    const { cinemas } = res.body.data;
    expect(cinemas.map((c: { cinema: { id: string } }) => c.cinema.id)).toEqual(["packages"]);
    const [only] = cinemas[0].showtimes;
    expect(only.startsAt).toBe(pkt(D1, "23:30").toISOString()); // 23:30 PKT stays on D1
    expect(only.hall).toBe("Screen 4");
    expect(JSON.stringify(res.body)).not.toMatch(/missCount|lastSeenAt|expireAt/);
  });

  it("puts 00:15 PKT on the next date, and not on the evening before", async () => {
    const d1 = await request(app).get(`/api/v1/movies/belkis/showtimes?city=lahore&date=${D1}`);
    const d2 = await request(app).get(`/api/v1/movies/belkis/showtimes?city=lahore&date=${D2}`);
    const starts = (body: { data: { cinemas: { showtimes: { startsAt: string }[] }[] } }) =>
      body.data.cinemas.flatMap((c) => c.showtimes.map((s) => s.startsAt));
    const late = pkt(D2, "00:15").toISOString();
    expect(starts(d1.body)).not.toContain(late);
    expect(starts(d2.body)).toEqual([late]);
  });

  it("returns 404 for an unknown movie", async () => {
    const res = await request(app).get(`/api/v1/movies/nope/showtimes?city=lahore&date=${D1}`);
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe("not_found");
  });

  it("without a city, lists every city's cinemas, by city then name, and names no city", async () => {
    const res = await request(app).get(`/api/v1/movies/belkis/showtimes?date=${D1}`);
    expect(res.status).toBe(200);
    expect(res.body.data).not.toHaveProperty("city");
    const ids = res.body.data.cinemas.map((c: { cinema: { id: string } }) => c.cinema.id);
    expect(ids).toEqual(["ocean", "packages"]); // karachi, then lahore
  });

  it("returns an empty list when nothing is showing in that city", async () => {
    const res = await request(app).get(`/api/v1/movies/belkis/showtimes?city=multan&date=${D1}`);
    expect(res.status).toBe(200);
    expect(res.body.data.cinemas).toEqual([]);
  });
});

describe("GET /api/v1/cities", () => {
  it("makes no DB call", async () => {
    const spy = vi.spyOn(dbAccess, "getDb");
    const res = await request(app).get("/api/v1/cities");
    expect(res.status).toBe(200);
    expect(spy).not.toHaveBeenCalled();
  });
});

describe("showtimeWindow: never before now", () => {
  const now = pkt("2026-12-01", "00:05"); // just after midnight PKT

  it("today starts at now", () => {
    expect(showtimeWindow("2026-12-01", now)).toEqual({
      $gte: now,
      $lt: pkt("2026-12-02", "00:00"),
    });
  });

  it("a future day starts at its midnight", () => {
    expect(showtimeWindow("2026-12-03", now).$gte).toEqual(pkt("2026-12-03", "00:00"));
  });

  it("yesterday is an empty window", () => {
    const w = showtimeWindow("2026-11-30", now);
    expect(w.$gte >= w.$lt).toBe(true);
  });
});

describe("around 00:00 PKT, a request without a date (the 2026-12-18 empty sitemap)", () => {
  const clock = (at: Date) => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(at);
  };
  afterEach(() => {
    vi.useRealTimers();
  });

  it("just after midnight, lists the new day's movies", async () => {
    clock(pkt(D2, "00:02"));
    const res = await request(app).get("/api/v1/movies?city=lahore");
    expect(res.status).toBe(200);
    const items = res.body.data as z.infer<typeof MovieItem>[];
    expect(items.map((m) => [m.slug, m.cinemaIds])).toEqual([["belkis", ["emporium"]]]);
  });

  it("just before midnight, an empty day is not cached past 00:00", async () => {
    clock(pkt(D1, "23:58"));
    const res = await request(app).get("/api/v1/movies?city=lahore");
    expect(res.status).toBe(200);
    expect(res.body.data).toEqual([]); // the 23:30 show is over
    // 120 s to midnight: no edge TTL or stale-while-revalidate beyond it.
    expect(res.headers["vercel-cdn-cache-control"]).toBe(
      "max-age=120, stale-while-revalidate=0, stale-if-error=86400",
    );
    expect(res.headers["cache-control"]).toBe("public, max-age=60");
    clock(pkt(D1, "23:59"));
    const last = await request(app).get("/api/v1/movies/belkis/showtimes?city=lahore");
    expect(last.headers["vercel-cdn-cache-control"]).toMatch(
      /^max-age=60, stale-while-revalidate=0,/,
    );
    expect(last.headers["cache-control"]).toBe("public, max-age=60");
  });

  it("with a date, the URL is that day's own cache key: the full policy", async () => {
    clock(pkt(D1, "23:58"));
    const res = await request(app).get(`/api/v1/movies?city=lahore&date=${D2}`);
    expect(res.headers["vercel-cdn-cache-control"]).toBe(
      "max-age=300, stale-while-revalidate=600, stale-if-error=86400",
    );
  });

  it("at noon, a request without a date keeps the full policy", async () => {
    clock(pkt(D1, "12:00"));
    const res = await request(app).get("/api/v1/movies?city=lahore");
    expect(res.headers["vercel-cdn-cache-control"]).toBe(
      "max-age=300, stale-while-revalidate=600, stale-if-error=86400",
    );
  });
});
