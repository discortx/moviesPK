import Link from "next/link";
import { countCinemas, genreName } from "@/lib/movies";
import type { Movie } from "@/lib/types";
import { Chips } from "./Chips";
import { Poster } from "./Poster";

interface Props {
  movie: Movie;
  /** The end of the link, for example "?city=lahore", so the movie page opens on that city. */
  query?: string;
  cinemaCount?: number;
}

export function MovieCard({ movie, query = "", cinemaCount }: Props) {
  const genre = movie.genres[0];
  return (
    <li className="movie-card">
      <Link href={`/movies/${movie.slug}${query}`}>
        <Poster poster={movie.poster} title={movie.title} />
        <h3>{movie.title}</h3>
      </Link>
      <Chips
        items={[genre && genreName(genre), cinemaCount ? countCinemas(cinemaCount) : undefined]}
      />
    </li>
  );
}
