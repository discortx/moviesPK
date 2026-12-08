import Link from "next/link";
import { label } from "../features/movies/filters";
import type { MovieListItem } from "../lib/types";
import { Poster } from "./Poster";

/**
 * Genre tiles and the "More to discover" rail (ui.md §3.9, §3.10), both from the chosen day's
 * list. A tile filters the grid. The rail shows 3 posters at w185 (so the page stays within
 * its 18 posters) and names the rest in text; it is hidden when it would be empty.
 */

export function GenreTiles({
  movies,
  onPick,
}: {
  movies: readonly MovieListItem[];
  onPick: ((genre: string) => void) | null;
}) {
  const counts = new Map<string, number>();
  for (const m of movies) for (const g of m.genres) counts.set(g, (counts.get(g) ?? 0) + 1);
  const genres = [...counts].sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
  if (genres.length < 2) return null;
  return (
    <section aria-labelledby="genres-heading" className="flex flex-col gap-4">
      <h2 id="genres-heading" className="text-xl font-semibold">
        Browse by genre
      </h2>
      <ul className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-6">
        {genres.map(([g, n]) => (
          <li key={g}>
            <button
              type="button"
              aria-label={`${label("genre", g)}, ${n} ${n === 1 ? "movie" : "movies"}`}
              onClick={onPick ? () => onPick(g) : undefined}
              className="flex min-h-14 w-full items-center justify-between gap-2 rounded-lg border border-border bg-surface px-4 text-left hover:border-control active:scale-[0.98]"
            >
              <span className="font-medium">{label("genre", g)}</span>
              <span className="text-sm text-muted">{n}</span>
            </button>
          </li>
        ))}
      </ul>
    </section>
  );
}

export const RAIL_POSTERS = 3;
const PREMIUM = ["3D", "IMAX", "4DX"];

/** "Showing at one cinema only" when 3 or more qualify, else "In 3D / IMAX". */
export function railPick(movies: readonly MovieListItem[]): {
  title: string;
  movies: MovieListItem[];
} {
  const single = movies.filter((m) => m.cinemaIds.length === 1);
  if (single.length >= 3) return { title: "Showing at one cinema only", movies: single };
  return {
    title: "In 3D / IMAX",
    movies: movies.filter((m) => m.formats.some((f) => PREMIUM.includes(f))),
  };
}

export function DiscoverRail({
  movies,
  posters = RAIL_POSTERS,
}: {
  movies: readonly MovieListItem[];
  /** How many may show a poster (the rest are listed as text). */
  posters?: number;
}) {
  const rail = railPick(movies);
  if (rail.movies.length === 0) return null;
  const shown = rail.movies.slice(0, posters);
  const rest = rail.movies.slice(posters);
  return (
    <section aria-labelledby="rail-heading" className="flex flex-col gap-4">
      <h2 id="rail-heading" className="text-xl font-semibold">
        {rail.title}
      </h2>
      {shown.length > 0 ? (
        <ul className="grid grid-cols-3 gap-4 sm:max-w-xl">
          {shown.map((m) => (
            <li key={m.id}>
              <Link
                href={`/movies/${m.slug}`}
                className="group flex flex-col gap-2 text-sm font-medium text-foreground no-underline"
              >
                <span className="block overflow-hidden rounded-md transition-transform duration-(--motion-base) group-hover:-translate-y-0.5">
                  <Poster poster={m.poster} title={m.title} set="small" sizes="185px" />
                </span>
                <span className="group-hover:underline">{m.title}</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : null}
      {rest.length > 0 ? (
        <p className="text-sm text-muted">
          Also:{" "}
          {rest.map((m, i) => (
            <span key={m.id}>
              {i > 0 ? ", " : null}
              <Link href={`/movies/${m.slug}`}>{m.title}</Link>
            </span>
          ))}
        </p>
      ) : null}
    </section>
  );
}
