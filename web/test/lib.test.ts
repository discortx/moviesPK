import { afterEach, describe, expect, it, vi } from "vitest";
import { makeQuery } from "@/lib/api";
import { chooseDate, dateInPakistan, formatDay, formatTime, isOld } from "@/lib/dates";
import { distanceKm } from "@/lib/distance";
import { backdropUrl, posterUrl } from "@/lib/images";
import {
  countMoviesByCinema,
  filterMovies,
  findNextShow,
  formatRuntime,
  groupShows,
  pickHeroMovies,
} from "@/lib/movies";
import { makeCinema, makeListItem } from "./sample-data";

describe("dates", () => {
  const LATE_EVENING_UTC = Date.parse("2026-12-26T20:00:00Z"); // already the 27th in Pakistan

  it("uses Pakistan's date, not the server's", () => {
    expect(dateInPakistan(0, LATE_EVENING_UTC)).toBe("2026-12-27");
    expect(dateInPakistan(1, LATE_EVENING_UTC)).toBe("2026-12-28");
  });

  it("writes days and times for people", () => {
    expect(formatDay("2026-12-27", LATE_EVENING_UTC)).toBe("Today");
    expect(formatDay("2026-12-28", LATE_EVENING_UTC)).toBe("Tomorrow");
    expect(formatDay("2026-12-29", LATE_EVENING_UTC)).toBe("Tue 29 Dec");
    expect(formatTime("2026-12-26T14:30:00Z")).toMatch(/^7:30\sPM$/);
  });

  it("chooses the wanted day, or the first day with shows", () => {
    const days = ["2026-12-27", "2026-12-28"].map((date) => ({ date, movies: 1, cinemas: 1 }));
    expect(chooseDate(days, "2026-12-28")).toBe("2026-12-28");
    expect(chooseDate(days, "2026-01-01")).toBe("2026-12-27");
    expect(chooseDate([], undefined)).toBe(dateInPakistan());
  });

  it("calls a cinema's data old after 6 hours", () => {
    expect(isOld("2026-12-26T13:59:00Z", LATE_EVENING_UTC)).toBe(true);
    expect(isOld("2026-12-26T14:01:00Z", LATE_EVENING_UTC)).toBe(false);
    expect(isOld(undefined, LATE_EVENING_UTC)).toBe(false);
  });
});

describe("images", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("builds the address of a picture", () => {
    vi.stubEnv("NEXT_PUBLIC_IMAGE_BASE", "https://images.example/img");
    vi.stubEnv("NEXT_PUBLIC_IMAGES_ENABLED", "true");
    expect(posterUrl("movies/1/poster-2", 342)).toBe(
      "https://images.example/img/movies/1/poster-2-w342.webp",
    );
  });

  it("gives no address when images are turned off", () => {
    vi.stubEnv("NEXT_PUBLIC_IMAGE_BASE", "https://images.example/img");
    vi.stubEnv("NEXT_PUBLIC_IMAGES_ENABLED", "false");
    expect(posterUrl("a", 342)).toBeNull();
    expect(backdropUrl("a", 1280)).toBeNull();
  });
});

describe("movies", () => {
  const wide = { key: "wide", width: 1920, height: 1080 };
  const small = makeListItem("small", { cinemaIds: ["a"], backdrop: wide, genres: ["drama"] });
  const popular = makeListItem("popular", { cinemaIds: ["a", "b", "c"] });
  const blurry = makeListItem("blurry", { cinemaIds: ["a", "b"], languages: ["en"] });

  it("puts the movie at the most cinemas first in the hero, then only sharp pictures", () => {
    const slugs = pickHeroMovies([small, blurry, popular]).map((movie) => movie.slug);
    expect(slugs).toEqual(["popular", "small"]);
    expect(pickHeroMovies([])).toEqual([]);
  });

  it("shows at most 4 movies in the hero", () => {
    const many = ["a", "b", "c", "d", "e"].map((slug) => makeListItem(slug, { backdrop: wide }));
    expect(pickHeroMovies(many)).toHaveLength(4);
  });

  it("filters and sorts", () => {
    const all = [small, blurry, popular];
    const slugs = (filters: object) => filterMovies(all, filters).map((movie) => movie.slug);
    expect(slugs({})).toEqual(["popular", "blurry", "small"]);
    expect(slugs({ sort: "title" })).toEqual(["blurry", "popular", "small"]);
    expect(slugs({ genre: "drama" })).toEqual(["small"]);
    expect(slugs({ lang: "en" })).toEqual(["blurry"]);
    expect(slugs({ format: "3D" })).toEqual([]);
  });

  it("finds the earliest show", () => {
    const show = (id: string, startsAt: string) => ({ id, startsAt, format: "2D", language: "ur" });
    const next = findNextShow({
      cinemas: [
        { cinema: makeCinema("late"), showtimes: [show("1", "2026-12-26T15:00:00Z")] },
        { cinema: makeCinema("early"), showtimes: [show("2", "2026-12-26T12:00:00Z")] },
      ],
    });
    expect(next?.cinema.id).toBe("early");
    expect(findNextShow({ cinemas: [] })).toBeUndefined();
  });

  it("groups shows by format and language", () => {
    const show = (id: string, format: string) => ({ id, format, startsAt: "", language: "ur" });
    const groups = groupShows([show("1", "2D"), show("2", "3D"), show("3", "2D")]);
    expect(groups.map((group) => group.shows.map((item) => item.id))).toEqual([["1", "3"], ["2"]]);
  });

  it("counts the movies at each cinema", () => {
    expect(countMoviesByCinema([small, blurry, popular])).toEqual({ a: 3, b: 2, c: 1 });
  });

  it("writes the running time", () => {
    expect([45, 120, 130].map(formatRuntime)).toEqual(["45m", "2h", "2h 10m"]);
  });
});

it("measures the distance from Lahore to Karachi", () => {
  const km = distanceKm({ lat: 31.5204, lng: 74.3587 }, { lat: 24.8607, lng: 67.0011 });
  expect(km).toBeGreaterThan(1000);
  expect(km).toBeLessThan(1050);
});

it("leaves empty values out of the address", () => {
  expect(makeQuery({ city: "lahore", date: undefined })).toBe("?city=lahore");
  expect(makeQuery({})).toBe("");
});
