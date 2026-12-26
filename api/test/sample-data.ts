import { type Db, ObjectId } from "mongodb";
import { addDays, todayInPakistan } from "../src/dates.js";

// A small set of cinemas, movies and showtimes for the tests.

export const TODAY = todayInPakistan();
export const TOMORROW = addDays(TODAY, 1);
export const DAY_AFTER = addDays(TODAY, 2);

const BELKIS = new ObjectId("6740a1b2c3d4e5f6a7b8c9d0");
const JATTA = new ObjectId("6740a1b2c3d4e5f6a7b8c9d1");
const HIDDEN = new ObjectId("6740a1b2c3d4e5f6a7b8c9d2");
const SCRAPED_AT = new Date("2026-11-26T02:08:00Z");

function cinema(id: string, city: string, lng: number, lat: number, enabled = true) {
  return {
    _id: id,
    chain: "cinepax",
    name: `Cinema ${id}`,
    city,
    address: "Main Boulevard",
    location: { type: "Point", coordinates: [lng, lat] },
    websiteUrl: "https://web.cinepax.com",
    facilities: [],
    enabled,
    seatsEnabled: false,
    health: { status: "ok", lastSuccessAt: SCRAPED_AT, lastRunAt: SCRAPED_AT },
    lastScrapedAt: SCRAPED_AT,
    createdAt: SCRAPED_AT, // private: must never reach the visitor
  };
}

function movie(id: ObjectId, slug: string, title: string, languages: string[]) {
  return {
    _id: id,
    slug,
    localKey: slug, // private
    title,
    genres: ["horror"],
    languages,
    rating: { certification: "A" },
    poster: null,
    backdrop: null,
    matchStatus: "matched",
    nowShowing: true,
  };
}

let count = 0;
function show(movieId: ObjectId, cinemaId: string, date: string, time: string, extra = {}) {
  count += 1;
  return {
    _id: String(count).padStart(40, "0"),
    cinemaId,
    movieId,
    startsAt: new Date(`${date}T${time}:00+05:00`), // a time in Pakistan
    format: "2D",
    language: "ur",
    seats: { status: "unknown" },
    status: "active",
    missCount: 0, // private
    cinema: { name: `Cinema ${cinemaId}`, city: "lahore" },
    movie: { title: "Belkis", slug: "belkis", posterKey: null, genres: ["horror"] },
    ...extra,
  };
}

export async function insertSampleData(db: Db) {
  await db
    .collection<{ _id: string }>("cinemas")
    .insertMany([
      cinema("packages", "lahore", 74.35692, 31.47169),
      cinema("emporium", "lahore", 74.26677, 31.46715),
      cinema("ocean", "karachi", 67.03599, 24.82402),
      cinema("closed", "lahore", 74.35, 31.47, false),
    ]);
  await db.collection("cinemas").createIndex({ location: "2dsphere" });
  await db
    .collection("movies")
    .insertMany([
      movie(BELKIS, "belkis", "Belkis", ["ur"]),
      movie(JATTA, "carry-on-jatta-4", "Carry On Jatta 4", []),
      movie(HIDDEN, "only-closed", "Only At A Closed Cinema", ["ur"]),
    ]);
  await db.collection("movies").createIndex({ title: "text", originalTitle: "text" });
  await db.collection<{ _id: string }>("showtimes").insertMany([
    show(BELKIS, "packages", TOMORROW, "23:30", { hall: "Screen 4" }),
    show(BELKIS, "emporium", DAY_AFTER, "00:15", { format: "3D" }),
    show(BELKIS, "ocean", TOMORROW, "20:00"),
    show(BELKIS, "packages", TOMORROW, "18:00", { status: "cancelled" }),
    show(JATTA, "packages", TOMORROW, "15:00", { language: "pa", bookingUrl: "https://a.pk/b" }),
    show(HIDDEN, "closed", TOMORROW, "16:00"),
    show(BELKIS, "packages", TODAY, "00:00"), // already started
  ]);
  await db.collection("scrape_runs").insertOne({
    cinemaId: "packages",
    job: "full",
    status: "failed",
    startedAt: SCRAPED_AT,
    finishedAt: SCRAPED_AT,
    errors: [{ type: "ReadTimeout", message: "x".repeat(200), url: "https://private.example" }],
  });
}
