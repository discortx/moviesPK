import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { CinemaList } from "@/components/CinemaList";
import { CityMenu } from "@/components/CityMenu";
import { Footer } from "@/components/Footer";
import { HeroSlider } from "@/components/HeroSlider";
import { MovieCard } from "@/components/MovieCard";
import { ShowtimeList } from "@/components/ShowtimeList";
import { TMDB_NOTICE } from "@/lib/site";
import { makeCinema, makeListItem } from "./sample-data";

const push = vi.hoisted(() => vi.fn());
vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));

afterEach(cleanup);

describe("HeroSlider", () => {
  const slides = ["One", "Two"].map((title) => ({
    title,
    href: `/movies/${title}`,
    facts: [],
    wideImage: null,
    phoneImage: null,
    nextShow: null,
  }));
  const title = () => screen.getByRole("heading").textContent;
  const wait = (seconds: number) => act(() => vi.advanceTimersByTime(seconds * 1000));

  function setReducedMotion(matches: boolean) {
    window.matchMedia = vi.fn().mockReturnValue({ matches });
  }

  beforeEach(() => {
    vi.useFakeTimers();
    setReducedMotion(false);
  });
  afterEach(() => vi.useRealTimers());

  it("moves on every 8 seconds and starts again after the last slide", () => {
    render(<HeroSlider slides={slides} />);
    expect(title()).toBe("One");
    wait(8);
    expect(title()).toBe("Two");
    wait(8);
    expect(title()).toBe("One");
  });

  it("stops when the visitor presses Pause", () => {
    render(<HeroSlider slides={slides} />);
    fireEvent.click(screen.getByText("Pause"));
    wait(20);
    expect(title()).toBe("One");
  });

  it("stays on the slide the visitor chose", () => {
    render(<HeroSlider slides={slides} />);
    fireEvent.click(screen.getByLabelText("Show Two"));
    wait(20);
    expect(title()).toBe("Two");
  });

  it("does not move for visitors who asked for less movement", () => {
    setReducedMotion(true);
    render(<HeroSlider slides={slides} />);
    wait(20);
    expect(title()).toBe("One");
  });
});

it("sorts the cinemas by distance after the visitor shares their location", () => {
  const cinemas = [
    makeCinema("karachi", { city: "karachi", location: { lat: 24.86, lng: 67.0 } }),
    makeCinema("lahore", { city: "lahore", location: { lat: 31.52, lng: 74.36 } }),
  ];
  const getCurrentPosition = (found: (position: object) => void) =>
    found({ coords: { latitude: 24.9, longitude: 67.1 } });
  vi.stubGlobal("navigator", { geolocation: { getCurrentPosition } });

  render(<CinemaList cinemas={cinemas} movieCounts={{ lahore: 2 }} />);
  const names = () =>
    screen.getAllByRole("heading", { level: 3 }).map((heading) => heading.textContent);
  expect(names()).toEqual(["Cinema lahore", "Cinema karachi"]);
  expect(screen.getByRole("heading", { name: "Karachi" })).toBeTruthy();
  fireEvent.click(screen.getByText("Use my location"));
  expect(names()).toEqual(["Cinema karachi", "Cinema lahore"]);
  vi.unstubAllGlobals();
});

it("opens the nearest city from the city menu", () => {
  const getCurrentPosition = (found: (position: object) => void) =>
    found({ coords: { latitude: 24.9, longitude: 67.1 } });
  vi.stubGlobal("navigator", { geolocation: { getCurrentPosition } });
  HTMLElement.prototype.hidePopover = vi.fn(); // the test browser has no popovers

  render(<CityMenu path="/movies" date="2026-12-27" />);
  expect(screen.getByText("Multan").getAttribute("href")).toBe(
    "/movies?city=multan&date=2026-12-27",
  );
  fireEvent.click(screen.getByText("Use my location"));
  expect(push).toHaveBeenCalledWith("/movies?city=karachi&date=2026-12-27");
  vi.unstubAllGlobals();
});

it("links a time to the cinema's booking page", () => {
  const show = { startsAt: "2026-12-26T14:30:00Z", format: "2D", language: "other" };
  render(
    <ShowtimeList
      showtimes={[
        { ...show, id: "1", bookingUrl: "https://book.example/1" },
        { ...show, id: "2" },
      ]}
    />,
  );
  expect(screen.getByRole("link").getAttribute("href")).toBe("https://book.example/1");
  expect(screen.getAllByText("2D")).toHaveLength(1); // one row, and the unknown language is not shown
});

it("links a movie card to its page in the chosen city", () => {
  render(<MovieCard movie={makeListItem("belkis")} query="?city=lahore" cinemaCount={1} />);
  expect(screen.getByRole("link").getAttribute("href")).toBe("/movies/belkis?city=lahore");
  expect(screen.getByText("1 cinema")).toBeTruthy();
});

it("shows the TMDB logo and notice in the footer", () => {
  render(<Footer />);
  expect(screen.getByAltText("The Movie Database (TMDB)")).toBeTruthy();
  expect(screen.getByText(TMDB_NOTICE)).toBeTruthy();
});
