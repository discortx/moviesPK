import type { Metadata } from "next";
import { DateLinks } from "@/components/DateLinks";
import { MovieCard } from "@/components/MovieCard";
import { MovieFilterForm } from "@/components/MovieFilterForm";
import { getData, makeQuery, type PageQuery, readQuery } from "@/lib/api";
import { findCity } from "@/lib/cities";
import { chooseDate, formatDay } from "@/lib/dates";
import { filterMovies } from "@/lib/movies";
import type { Day, MovieListItem } from "@/lib/types";

export const metadata: Metadata = { title: "Movies", alternates: { canonical: "/movies" } };

export default async function MoviesPage({ searchParams }: { searchParams: PageQuery }) {
  const city = findCity(await readQuery(searchParams, "city"))?.slug;
  const filters = {
    genre: await readQuery(searchParams, "genre"),
    lang: await readQuery(searchParams, "lang"),
    format: await readQuery(searchParams, "format"),
    sort: await readQuery(searchParams, "sort"),
  };

  const days = await getData<Day[]>(`/days${makeQuery({ city })}`);
  const date = chooseDate(days, await readQuery(searchParams, "date"));
  const allMovies = await getData<MovieListItem[]>(`/movies${makeQuery({ city, date })}`);
  const movies = filterMovies(allMovies, filters);

  return (
    <>
      <h1>Movies</h1>
      <DateLinks days={days} selected={date} path="/movies" query={{ city, ...filters }} />
      <MovieFilterForm movies={allMovies} city={city} date={date} filters={filters} />
      <h2>{formatDay(date)}</h2>
      {movies.length === 0 && <p>No movies match. Try another day or fewer filters.</p>}
      <ul className="movie-grid">
        {movies.map((movie) => (
          <MovieCard
            key={movie.id}
            movie={movie}
            query={makeQuery({ city, date })}
            cinemaCount={movie.cinemaIds.length}
          />
        ))}
      </ul>
    </>
  );
}
