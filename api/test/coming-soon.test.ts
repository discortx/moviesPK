import { ObjectId, type Db, MongoClient } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { afterAll, beforeAll, beforeEach, describe, expect, it } from "vitest";
import app from "../src/app.js";
import { resetDb } from "../src/db.js";
import { addDays, pktDate } from "../src/lib/dates.js";
import { ComingSoonResponse, MovieDetailResponse } from "../src/schemas/responses.js";

/** Coming soon (design.md M34): the list and the dates on a movie. */

let mongo: MongoMemoryServer;
let client: MongoClient;
let db: Db;
const saved = { ...process.env };
const TODAY = pktDate(new Date());
const day = (n: number): string => addDays(TODAY, n);
const ids = new Map<string, ObjectId>();

async function movie(slug: string, title: string, extra: object = {}): Promise<void> {
  const _id = new ObjectId();
  ids.set(slug, _id);
  await db.collection("movies").insertOne({
    _id,
    slug,
    localKey: slug,
    title,
    genres: ["drama"],
    languages: [],
    rating: {},
    poster: null,
    matchStatus: "unmatched",
    nowShowing: false,
    ...extra,
  });
}

async function announce(slug: string, chain: string, date: string, languages = ["en"], key = slug) {
  await db.collection("upcoming").insertOne({
    _id: `${chain}|${key}` as never,
    chain,
    movieId: ids.get(slug),
    releaseDate: date,
    languages,
    seenAt: new Date(),
  });
}

async function show(slug: string, cinemaId: string, hours: number, status = "active") {
  await db.collection("showtimes").insertOne({
    cinemaId,
    movieId: ids.get(slug),
    startsAt: new Date(Date.now() + hours * 3_600_000),
    format: "2D",
    language: "ur",
    status,
  });
}

const list = async () => {
  const res = await request(app).get("/api/v1/coming-soon");
  expect(res.status).toBe(200);
  return ComingSoonResponse.parse(res.body).data;
};
const detail = async (slug: string) => {
  const res = await request(app).get(`/api/v1/movies/${slug}`);
  expect(res.status).toBe(200);
  return MovieDetailResponse.parse(res.body).data;
};

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ binary: { version: "7.0.14" } });
  client = await new MongoClient(mongo.getUri()).connect();
  db = client.db("moviespk_soon_dev");
  process.env.MONGODB_URI_API = mongo.getUri();
  process.env.MONGODB_DB = "moviespk_soon_dev";
  await db.collection("cinemas").insertMany([
    { _id: "cue-gulberg", chain: "cue", enabled: true },
    { _id: "nueplex-dha", chain: "nueplex", enabled: true },
    { _id: "closed", chain: "closedchain", enabled: false },
  ] as never[]);
}, 120_000);

beforeEach(async () => {
  ids.clear();
  for (const name of ["movies", "upcoming", "showtimes"]) await db.collection(name).deleteMany({});
});

afterAll(async () => {
  process.env = { ...saved };
  await resetDb();
  await client.close();
  await mongo.stop();
});

describe("GET /api/v1/coming-soon", () => {
  it("lists announced movies by date, then by how many chains, then by title", async () => {
    await movie("zoo", "Zoo");
    await movie("apple", "Apple");
    await movie("bunker", "Bunker", { languages: ["ur"] });
    await movie("today", "Today");
    await announce("zoo", "cue", day(7));
    await announce("zoo", "nueplex", day(7));
    await announce("apple", "cue", day(7));
    await announce("bunker", "nueplex", day(21));
    await announce("bunker", "cue", day(14));
    await announce("today", "cue", TODAY);
    const data = await list();
    expect(data.map((m) => m.slug)).toEqual(["today", "zoo", "apple", "bunker"]);
    expect(data[3]).toMatchObject({
      date: day(14),
      languages: ["en", "ur"],
      announced: [
        { chain: "cue", date: day(14) },
        { chain: "nueplex", date: day(21) },
      ],
    });
  });

  it("is an empty list while nothing is announced", async () => {
    expect(await list()).toEqual([]);
  });

  it("leaves out passed dates and chains without an enabled cinema", async () => {
    await movie("passed", "Passed");
    await movie("half", "Half passed");
    await movie("closed", "Closed");
    await announce("passed", "cue", day(-1));
    await announce("half", "cue", day(-1));
    await announce("half", "nueplex", day(3));
    await announce("closed", "closedchain", day(3));
    const data = await list();
    expect(data.map((m) => [m.slug, m.date])).toEqual([["half", day(3)]]);
    expect(data[0]?.announced).toEqual([{ chain: "nueplex", date: day(3) }]);
  });

  it("leaves out a movie once it has showtimes, under either spelling", async () => {
    for (const slug of ["scheduled", "twin-a", "twin-b", "cancelled", "over", "elsewhere"]) {
      await movie(slug, slug.startsWith("twin") ? (slug === "twin-a" ? "TWIN" : "Twin") : slug);
      if (slug !== "twin-a") await announce(slug, "cue", day(5));
    }
    await show("scheduled", "cue-gulberg", 30);
    await show("twin-a", "nueplex-dha", 30);
    await show("cancelled", "cue-gulberg", 30, "cancelled");
    await show("over", "cue-gulberg", -30);
    await show("elsewhere", "closed", 30);
    expect((await list()).map((m) => m.slug)).toEqual(["cancelled", "elsewhere", "over"]);
  });

  it("gives one date per chain when it lists a movie under two names", async () => {
    await movie("ice-age", "Ice Age");
    await announce("ice-age", "cue", day(9), ["en"], "ice age");
    await announce("ice-age", "cue", day(6), ["ur"], "ice age urdu");
    const [only] = await list();
    expect(only?.announced).toEqual([{ chain: "cue", date: day(6) }]);
    expect(only?.languages).toEqual(["en", "ur"]);
  });

  it("refuses parameters", async () => {
    expect((await request(app).get("/api/v1/coming-soon?city=lahore")).status).toBe(400);
  });
});

describe("GET /api/v1/movies/:slug of an announced movie", () => {
  it("has the dates until the first showtimes", async () => {
    await movie("bunker", "Bunker");
    await announce("bunker", "nueplex", day(21));
    await announce("bunker", "cue", day(14), ["ur"]);
    const before = await detail("bunker");
    expect(before.announced).toEqual([
      { chain: "cue", date: day(14) },
      { chain: "nueplex", date: day(21) },
    ]);
    expect(before.languages).toEqual(["en", "ur"]);
    await show("bunker", "cue-gulberg", 30);
    expect(await detail("bunker")).not.toHaveProperty("announced");
  });

  it("has none when nothing is announced or the date has passed", async () => {
    await movie("quiet", "Quiet");
    await announce("quiet", "cue", day(-2));
    expect(await detail("quiet")).not.toHaveProperty("announced");
  });
});
