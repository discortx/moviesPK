import { expect, it } from "vitest";
import {
  addDays,
  isDate,
  secondsUntilMidnight,
  showsOnDay,
  todayInPakistan,
} from "../src/dates.js";

it("uses the date in Pakistan, 5 hours ahead of UTC", () => {
  expect(todayInPakistan(new Date("2026-12-26T18:59:00Z"))).toBe("2026-12-26");
  expect(todayInPakistan(new Date("2026-12-26T19:00:00Z"))).toBe("2026-12-27");
});

it("adds days across the end of a year", () => {
  expect(addDays("2026-12-31", 1)).toBe("2027-01-01");
});

it("accepts only real dates", () => {
  expect(isDate("2026-12-26")).toBe(true);
  expect(isDate("2026-02-30")).toBe(false);
  expect(isDate("2026-13-01")).toBe(false);
  expect(isDate("tomorrow")).toBe(false);
});

it("starts today's shows from now, and tomorrow's from midnight in Pakistan", () => {
  const now = new Date("2026-12-26T10:00:00Z");
  expect(showsOnDay("2026-12-26", now)).toEqual({
    $gte: now,
    $lt: new Date("2026-12-26T19:00:00Z"),
  });
  expect(showsOnDay("2026-12-27", now).$gte).toEqual(new Date("2026-12-26T19:00:00Z"));
});

it("counts the seconds until midnight in Pakistan", () => {
  expect(secondsUntilMidnight(new Date("2026-12-26T18:59:00Z"))).toBe(60);
});
