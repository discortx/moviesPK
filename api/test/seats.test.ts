import { ObjectId } from "mongodb";
import { afterEach, expect, it, vi } from "vitest";
import { cinemaItem, showtimeItem } from "../src/lib/serialize.js";

const cinema = { seatsEnabled: true, location: { coordinates: [74, 31] } };
const show = { movieId: new ObjectId(), seats: { status: "sold_out", available: 0, total: 100 } };

afterEach(() => {
  vi.unstubAllEnvs();
});

it("masks historical seat data by default", () => {
  vi.stubEnv("MOVIESPK_SEATS_ENABLED", undefined);
  expect(cinemaItem(cinema).seatsEnabled).toBe(false);
  expect(showtimeItem(show).seats).toEqual({ status: "unknown" });
});

it("can resume publishing seat data", () => {
  vi.stubEnv("MOVIESPK_SEATS_ENABLED", "true");
  expect(cinemaItem(cinema).seatsEnabled).toBe(true);
  expect(showtimeItem(show).seats).toEqual(show.seats);
});
