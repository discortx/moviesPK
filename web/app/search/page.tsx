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
      <h1>{text ? `“${text}”` : "Search"}</h1>
      {text.length >= 2 ? (
        <Results text={text} />
      ) : (
        <p className="note">Type at least 2 letters in the search box at the top.</p>
      )}
    </>
  );
}

async function Results({ text }: { text: string }) {
  const { movies, cinemas } = await getData<SearchResults>(`/search?q=${encodeURIComponent(text)}`);
  if (movies.length === 0 && cinemas.length === 0) {
    return <p className="note">Nothing found. Try another name.</p>;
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
