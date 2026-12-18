import { cleanup, render } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";

/**
 * The cinema page's movie cards take part in the poster flight (design.md M18): each is a
 * tracked card (`data-slug`, `data-place`), and exactly one poster per card is wrapped in
 * the flight boundary, never the copy of the head in the "All N showtimes" dialog (a view
 * transition name is on the page once). The flight itself runs in the browser:
 * e2e/view-transitions.spec.ts.
 */
vi.mock("next/navigation", () => ({
  usePathname: () => "/cinemas/x",
  useRouter: () => ({ push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }),
  useSearchParams: () => new URLSearchParams(),
}));
// A visible stand-in for the boundary, saying which card's poster it wraps.
vi.mock("../src/components/FlightPoster", async () => {
  const { createElement } = await import("react");
  return {
    FlightPoster: ({
      slug,
      place,
      children,
    }: {
      slug: string;
      place: string;
      children: React.ReactNode;
    }) => createElement("div", { "data-flight": `${slug}:${place}` }, children),
  };
});

const { CinemaProgramme } = await import("../src/components/CinemaProgramme");
type Movie = import("../src/lib/types").Movie;
type Showtime = import("../src/lib/types").Showtime;

afterEach(cleanup);

const movie = (i: number): Movie => ({
  id: i.toString(16).padStart(24, "0"),
  slug: `film-${i}`,
  title: `Film ${i}`,
  genres: [],
  languages: [],
  rating: {},
  poster: {
    key: `movies/${i.toString(16).padStart(24, "0")}/poster-${i.toString(16).padStart(8, "0")}`,
    width: 780,
    height: 1170,
  },
  matchStatus: "matched",
  nowShowing: true,
});

const show = (i: number): Showtime => ({
  id: i.toString(16).padStart(40, "0"),
  cinemaId: "x",
  movieId: "x",
  startsAt: `2026-11-30T${String(10 + i).padStart(2, "0")}:30:00Z`,
  format: "2D",
  language: "ur",
  seats: { status: "unknown" },
  status: "active",
  cinema: { name: "x", city: "lahore" },
  movie: { title: "x", slug: "x", posterKey: null, genres: [] },
});

describe("cinema cards and the poster flight", () => {
  it("each card is a tracked place; one poster per card, not the dialog's, is the flight's", () => {
    const groups = [
      // Five shows: more than a card holds, so it has the "All 5 showtimes" dialog.
      { movie: movie(1), showtimes: [1, 2, 3, 4, 5].map(show) },
      { movie: movie(2), showtimes: [show(6)] },
    ];
    const { container } = render(
      <CinemaProgramme groups={groups} posterSet="list" posters={12} cinemaName="CineStar" />,
    );
    const cards = [...container.querySelectorAll<HTMLElement>("li.cine-card")];
    expect(cards.map((c) => [c.dataset.slug, c.dataset.place])).toEqual([
      ["film-1", "cinema"],
      ["film-2", "cinema"],
    ]);
    for (const c of cards) {
      const flights = c.querySelectorAll("[data-flight]");
      expect(flights).toHaveLength(1);
      expect(flights[0]?.getAttribute("data-flight")).toBe(`${c.dataset.slug}:cinema`);
      // Inside the poster link (whose entrance must stay out of the flight's picture), around
      // the poster itself.
      expect(flights[0]?.parentElement?.matches("a.cine-card-poster")).toBe(true);
      expect(flights[0]?.querySelector("img, [data-placeholder]")).not.toBeNull();
      expect(c.querySelector("dialog [data-flight]")).toBeNull();
    }
    // The first card's dialog does have a copy of the poster; it is left unnamed.
    expect(cards[0]?.querySelector("dialog a.cine-card-poster")).not.toBeNull();
  });

  it("a movie past the poster limit has no poster to fly", () => {
    const groups = [movie(1), movie(2)].map((m, i) => ({ movie: m, showtimes: [show(i + 1)] }));
    const { container } = render(
      <CinemaProgramme groups={groups} posterSet="list" posters={1} cinemaName="CineStar" />,
    );
    const cards = [...container.querySelectorAll<HTMLElement>("li.cine-card")];
    expect(cards.map((c) => c.querySelectorAll("[data-flight]").length)).toEqual([1, 0]);
    // It is still a card Back can return focus to.
    expect(cards[1]?.dataset.slug).toBe("film-2");
  });
});
