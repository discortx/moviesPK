import Link from "next/link";
import { label, shownGenres } from "../features/movies/filters";
import { addDays } from "../lib/time";
import type { MovieListItem } from "../lib/types";
import { Poster } from "./Poster";

/**
 * One movie in the grid (ui.md §3.6, option B). The whole card is one link: poster (w185 or
 * w342 only), title, runtime and top genre, "At 7 cinemas", premium formats, "New" for a
 * release in the last 7 days (never for an unknown date) and the certification when known. No
 * score (figma-redesign-plan.md: no ratings). On hover the poster zooms a little inside its
 * frame. `lcp`: the first card, the page's likely LCP element, loads with high priority.
 */
export const PREMIUM_FORMATS = ["3D", "IMAX", "4DX"] as const;

export function runtimeLabel(min: number | undefined): string | null {
  if (!min) return null;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return h === 0 ? `${m}m` : m === 0 ? `${h}h` : `${h}h ${m}m`;
}

/** Released within the 7 days up to `day` (PKT dates; unknown dates are never new). */
export function isNew(releaseDate: string | undefined, day: string): boolean {
  if (!releaseDate) return false;
  const d = releaseDate.slice(0, 10);
  return d <= day && d > addDays(day, -7);
}

export function MovieCard({
  movie,
  day,
  href = `/movies/${movie.slug}`,
  eager = false,
  lcp = false,
}: {
  movie: MovieListItem;
  /** The movie page, with the city page's `?city=` when there is one. */
  href?: string;
  /** The PKT date shown, for "New". */
  day: string;
  eager?: boolean;
  lcp?: boolean;
}) {
  const genre = shownGenres(movie.genres)[0];
  const meta = [runtimeLabel(movie.runtimeMin), genre && label("genre", genre)]
    .filter(Boolean)
    .join(", ");
  const cinemas = movie.cinemaIds.length;
  const badges = [
    ...(isNew(movie.releaseDate, day) ? ["New"] : []),
    ...PREMIUM_FORMATS.filter((f) => movie.formats.includes(f)),
  ];
  return (
    <li>
      <Link
        href={href}
        className="group flex flex-col gap-2 rounded-lg text-foreground no-underline"
      >
        <span className="relative block overflow-hidden rounded-(--radius-poster) bg-surface [&_img]:transition-transform [&_img]:duration-(--motion-slow) group-hover:[&_img]:scale-[1.035]">
          <Poster
            poster={movie.poster}
            title={movie.title}
            set="list"
            sizes="(min-width: 1280px) 240px, (min-width: 1024px) 22vw, (min-width: 768px) 30vw, 45vw"
            eager={eager}
            priority={lcp}
          />
          {badges.length > 0 ? (
            <span className="absolute top-2 left-2 flex flex-wrap gap-1">
              {badges.map((b) => (
                <span
                  key={b}
                  className="rounded bg-[var(--steel-obsidian)]/85 px-1.5 py-0.5 text-xs font-semibold text-[var(--steel-white)]"
                >
                  {b}
                </span>
              ))}
            </span>
          ) : null}
        </span>
        <span className="pt-1 font-bold leading-snug tracking-tight group-hover:underline">
          {movie.title}
        </span>
        {meta ? <span className="text-sm text-muted">{meta}</span> : null}
        <span className="flex flex-wrap items-center gap-x-2 gap-y-1 text-sm text-muted">
          {cinemas > 0 ? <span>At {cinemas === 1 ? "1 cinema" : `${cinemas} cinemas`}</span> : null}
          {movie.rating.certification ? (
            <span className="rounded border border-control px-1 text-xs">
              {movie.rating.certification}
            </span>
          ) : null}
        </span>
      </Link>
    </li>
  );
}
