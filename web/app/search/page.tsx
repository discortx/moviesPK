import type { Metadata } from "next";
import { CinemaCard } from "@/components/CinemaCard";
import { MovieCard } from "@/components/MovieCard";
import { getData, type PageQuery, readQuery } from "@/lib/api";
import type { SearchResults } from "@/lib/types";

export const metadata: Metadata = { title: "Search", robots: { index: false } };

export default async function SearchPage({ searchParams }: { searchParams: PageQuery }) {
  // The API accepts 2 to 40 characters.
  const text = ((await readQuery(searchParams, "q")) ?? "").trim().slice(0, 40).trim();

  return (
    <>
      <h1>Search</h1>
      <form action="/search" className="search-form" role="search" key={text}>
        <input
          type="search"
          name="q"
          defaultValue={text}
          minLength={2}
          maxLength={40}
          required
          aria-label="Movie or cinema"
          placeholder="Movie or cinema"
        />
        <button className="button">Search</button>
      </form>
      {text.length >= 2 && <Results text={text} />}
    </>
  );
}

async function Results({ text }: { text: string }) {
  const { movies, cinemas } = await getData<SearchResults>(`/search?q=${encodeURIComponent(text)}`);
  if (movies.length === 0 && cinemas.length === 0) {
    return <p>Nothing found for “{text}”.</p>;
  }
  return (
    <>
      {movies.length > 0 && (
        <section>
          <h2>Movies</h2>
          <ul className="movie-grid">
            {movies.map((movie) => (
              <MovieCard key={movie.id} movie={movie} />
            ))}
          </ul>
        </section>
      )}
      {cinemas.length > 0 && (
        <section>
          <h2>Cinemas</h2>
          <ul className="cinema-grid">
            {cinemas.map((cinema) => (
              <CinemaCard key={cinema.id} cinema={cinema} />
            ))}
          </ul>
        </section>
      )}
    </>
  );
}
