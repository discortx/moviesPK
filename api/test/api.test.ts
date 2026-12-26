import { MongoClient } from "mongodb";
import { MongoMemoryServer } from "mongodb-memory-server";
import request from "supertest";
import { afterAll, beforeAll, expect, it, vi } from "vitest";
import app from "../src/app.js";
import { addDays } from "../src/dates.js";
import { closeDb } from "../src/db.js";
import { DAY_AFTER, insertSampleData, TODAY, TOMORROW } from "./sample-data.js";

// These tests start a real, temporary MongoDB and call the API like a browser does.

let mongo: MongoMemoryServer;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create({ binary: { version: "7.0.14" } });
  process.env.MONGODB_URI_API = mongo.getUri();
  process.env.MONGODB_DB = "tommy_test";
  process.env.CORS_ALLOWED_ORIGINS = "https://trusted.example";
  const client = new MongoClient(mongo.getUri());
  await insertSampleData(client.db("tommy_test"));
  await client.close();
}, 120_000);

afterAll(async () => {
  await closeDb();
  await mongo.stop();
});

async function getData(path: string) {
  const response = await request(app).get(`/api/v1${path}`);
  expect(response.status, path).toBe(200);
  return response.body.data;
}

const slugs = (movies: { slug: string }[]) => movies.map((movie) => movie.slug);
const ids = (cinemas: { id: string }[]) => cinemas.map((cinema) => cinema.id);

it("reports that the database works", async () => {
  expect(await getData("/health")).toMatchObject({ status: "ok", db: "ok" });
});

it("lists the cities", async () => {
  expect(await getData("/cities")).toHaveLength(11);
});

it("lists enabled cinemas, in one city or in all", async () => {
  expect(ids(await getData("/cinemas"))).toEqual(["emporium", "ocean", "packages"]);
  expect(ids(await getData("/cinemas?city=karachi"))).toEqual(["ocean"]);
});

it("sends the location as lat and lng, and no private fields", async () => {
  const cinema = await getData("/cinemas/packages");
  expect(cinema.location).toEqual({ lat: 31.47169, lng: 74.35692 });
  expect(cinema).not.toHaveProperty("createdAt");
  expect(cinema).not.toHaveProperty("enabled");
});

it("lists the nearest cinemas first", async () => {
  const cinemas = await getData("/cinemas/nearby?lat=31.45&lng=74.35");
  expect(ids(cinemas)).toEqual(["packages", "emporium"]);
  expect(cinemas[0].distanceKm).toBeLessThan(cinemas[1].distanceKm);
});

it("lists one day's movies, without cancelled shows or closed cinemas", async () => {
  const movies = await getData(`/movies?city=lahore&date=${TOMORROW}`);
  expect(slugs(movies)).toEqual(["belkis", "carry-on-jatta-4"]);
  expect(movies[0].cinemaIds).toEqual(["packages"]);
  expect(movies[1].languages).toEqual(["pa"]); // learned from its show
});

it("puts a show at 00:15 on the next day", async () => {
  const movies = await getData(`/movies?city=lahore&date=${DAY_AFTER}`);
  expect(movies[0]).toMatchObject({ slug: "belkis", formats: ["3D"], cinemaIds: ["emporium"] });
});

it("groups a movie's showtimes by cinema", async () => {
  const data = await getData(`/movies/belkis/showtimes?date=${TOMORROW}`);
  expect(data.cinemas.map((group: { cinema: { id: string } }) => group.cinema.id)).toEqual([
    "ocean",
    "packages",
  ]);
  expect(data.cinemas[1].showtimes).toHaveLength(1);
  expect(data.cinemas[1].showtimes[0]).toMatchObject({ hall: "Screen 4", format: "2D" });
});

it("groups a cinema's showtimes by movie", async () => {
  const data = await getData(`/cinemas/packages/showtimes?date=${TOMORROW}`);
  expect(data.movies.map((group: { movie: { slug: string } }) => group.movie.slug)).toEqual([
    "belkis",
    "carry-on-jatta-4",
  ]);
});

it("lists the days that have shows", async () => {
  expect(await getData("/days?city=lahore")).toEqual([
    { date: TOMORROW, movies: 2, cinemas: 1 },
    { date: DAY_AFTER, movies: 1, cinemas: 1 },
  ]);
  expect(await getData("/days?movie=unknown")).toEqual([]);
});

it("finds movies and cinemas by the start of a word", async () => {
  const jatta = await getData("/search?q=JATT");
  expect(slugs(jatta.movies)).toEqual(["carry-on-jatta-4"]);
  expect(ids((await getData("/search?q=oce")).cinemas)).toEqual(["ocean"]);
  expect((await getData("/search?q=.*")).movies).toEqual([]); // plain text, not a pattern
});

it("shows short error messages on the status page, without the address", async () => {
  const cinemas = await getData("/status");
  const run = cinemas.find((cinema: { id: string }) => cinema.id === "packages").runs[0];
  expect(run.errors[0].summary).toHaveLength(120);
  expect(run.errors[0]).not.toHaveProperty("url");
});

it.each([
  "/cinemas?city=paris",
  "/movies?date=2026-02-30",
  `/movies?date=${addDays(TODAY, 15)}`,
  `/movies?date=${addDays(TODAY, -2)}`,
  "/movies?colour=red",
  "/movies?city=lahore&city=karachi",
  "/movies?city[$ne]=lahore",
  "/days?movie=Bad_Slug",
  "/search?q=a",
  "/cinemas/nearby?lat=31.4717&lng=74.35",
  "/cinemas/nearby?lat=51.5&lng=74.35",
  "/cinemas/nearby?lat=31.45&lng=74.35&limit=0",
])("refuses %s", async (path) => {
  const response = await request(app).get(`/api/v1${path}`);
  expect(response.status).toBe(400);
  expect(response.body.error.code).toBe("bad_request");
});

it.each(["/movies/unknown", "/cinemas/closed", "/cinemas/BAD!", "/nothing"])(
  "answers 404 for %s, and does not cache it",
  async (path) => {
    const response = await request(app).get(`/api/v1${path}`);
    expect(response.status).toBe(404);
    expect(response.headers["cache-control"]).toBe("no-store");
    expect(response.headers).not.toHaveProperty("vercel-cdn-cache-control");
  },
);

it("lets only trusted websites read the API from a browser", async () => {
  const from = (origin: string) => request(app).get("/api/v1/cities").set("Origin", origin);
  const header = "access-control-allow-origin";
  expect((await from("https://trusted.example")).headers[header]).toBe("https://trusted.example");
  expect((await from("https://other.example")).headers).not.toHaveProperty(header);
});

it("hides the reason when the server has a problem", async () => {
  const log = vi.spyOn(console, "error").mockImplementation(() => {});
  const name = process.env.MONGODB_DB;
  delete process.env.MONGODB_DB;
  const response = await request(app).get("/api/v1/cinemas");
  process.env.MONGODB_DB = name;
  log.mockRestore();
  expect(response.status).toBe(500);
  expect(response.body.error.message).toBe("Internal server error");
});
