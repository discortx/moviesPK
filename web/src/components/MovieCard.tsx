import Link from "next/link";
import { LANGUAGE_NAMES } from "../features/movies/filters";
import type { MovieListItem } from "../lib/types";
import { Poster } from "./Poster";

/** One movie in a grid (plan P3-06): poster (w185/w342 only), title, rating, languages and
 * formats; links to the movie page. */
/**
 * `lcp`: this card is the first in the grid, the page's likely LCP element, so its poster
 * loads with high priority (one per page).
 */
export function MovieCard({
  movie,
  eager = false,
  lcp = false,
}: {
  movie: MovieListItem;
  eager?: boolean;
  lcp?: boolean;
}) {
  const languages = movie.languages.filter((l) => l !== "other").map((l) => LANGUAGE_NAMES[l] ?? l);
  return (
    <li className="flex flex-col gap-2">
      <Link
        href={`/movies/${movie.slug}`}
        className="flex flex-col gap-2 text-foreground no-underline"
      >
        <Poster
          poster={movie.poster}
          title={movie.title}
          set="list"
          sizes="(min-width: 1024px) 185px, (min-width: 640px) 30vw, 45vw"
          eager={eager}
          priority={lcp}
        />
        <span className="font-medium leading-snug">{movie.title}</span>
      </Link>
      <p className="flex flex-wrap gap-x-2 text-xs text-muted">
        {movie.rating.certification ? (
          <span className="rounded border border-border px-1">{movie.rating.certification}</span>
        ) : null}
        {languages.length > 0 ? <span>{languages.join(", ")}</span> : null}
        {movie.formats
          .filter((f) => f !== "2D")
          .map((f) => (
            <span key={f} className="font-semibold">
              {f}
            </span>
          ))}
      </p>
    </li>
  );
}
