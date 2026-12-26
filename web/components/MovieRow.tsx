import Link from "next/link";
import type { MovieListItem } from "@/lib/types";
import { MovieCard } from "./MovieCard";

interface Props {
  title: string;
  movies: MovieListItem[];
  /** The page that "See all" opens. */
  allHref: string;
  /** The end of each movie's link, for example "?city=lahore". */
  query: string;
}

/** A titled group of movies on the home page. */
export function MovieRow({ title, movies, allHref, query }: Props) {
  if (movies.length === 0) return null;
  return (
    <section>
      <div className="section-title">
        <h2>{title}</h2>
        <Link href={allHref} className="button light">
          See all <span aria-hidden="true">→</span>
        </Link>
      </div>
      <ul className="movie-grid">
        {movies.map((movie) => (
          <MovieCard
            key={movie.id}
            movie={movie}
            query={query}
            cinemaCount={movie.cinemaIds.length}
          />
        ))}
      </ul>
    </section>
  );
}
