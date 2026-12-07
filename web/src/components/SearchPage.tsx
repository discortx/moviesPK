"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { useId, useMemo, useState, type FormEvent } from "react";
import { useLocation } from "../features/location/useLocation";
import {
  Q_MAX,
  Q_MIN,
  normalizeQuery,
  searchable,
  wordPrefixMatch,
} from "../features/search/match";
import { browserGet } from "../lib/api";
import type { Cinema, Movie, MovieListItem } from "../lib/types";
import { Poster } from "./Poster";

/**
 * Search (plan §9.3, P3-09). While typing, the movies and cinemas already loaded for the
 * user's city are filtered in the browser (no request per keystroke). Submitting calls the
 * API's `/search`, which also finds movies with shows on later days. A query shorter than
 * 2 characters never calls the API. The submitted query is in the URL (`?q=`). At most 18
 * posters at w185 (§11.3.4).
 */
export const SEARCH_POSTERS = 18;

const count = (n: number, one: string, many: string): string => `${n} ${n === 1 ? one : many}`;

interface ApiResults {
  query: string;
  movies: Movie[];
  cinemas: Cinema[];
}

export function SearchPage() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();
  const id = useId();
  const { city } = useLocation();

  const submitted = normalizeQuery(params.get("q") ?? "");
  const [text, setText] = useState(params.get("q") ?? "");
  const typed = normalizeQuery(text);

  // The city's lists, the same requests (and cache) as the city pages.
  const moviesQuery = useQuery({
    queryKey: ["movies", city.slug],
    queryFn: () => browserGet<MovieListItem[]>(`movies?city=${city.slug}`),
  });
  const cinemasQuery = useQuery({
    queryKey: ["cinemas", city.slug],
    queryFn: () => browserGet<Cinema[]>(`cinemas?city=${city.slug}`),
  });

  const apiQuery = useQuery({
    queryKey: ["search", submitted, city.slug],
    queryFn: () =>
      browserGet<ApiResults>(`search?q=${encodeURIComponent(submitted)}&city=${city.slug}`),
    enabled: searchable(submitted),
  });

  const useApi = searchable(submitted) && submitted === typed;
  const local = useMemo(
    () => ({
      movies: (moviesQuery.data?.data ?? []).filter(
        (m) => wordPrefixMatch(m.title, typed) || wordPrefixMatch(m.originalTitle, typed),
      ),
      cinemas: (cinemasQuery.data?.data ?? []).filter((c) => wordPrefixMatch(c.name, typed)),
    }),
    [moviesQuery.data, cinemasQuery.data, typed],
  );
  const results = useApi && apiQuery.data ? apiQuery.data.data : local;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!searchable(text)) return; // never call the API for fewer than 2 characters
    router.replace(`${pathname}?q=${encodeURIComponent(normalizeQuery(text))}`, { scroll: false });
  };

  return (
    <div className="flex flex-col gap-6">
      <form role="search" onSubmit={onSubmit} className="flex flex-wrap items-end gap-3">
        <div className="flex min-w-0 flex-1 flex-col gap-1">
          <label htmlFor={id} className="text-sm text-muted">
            Movie or cinema in {city.name}
          </label>
          <input
            id={id}
            type="search"
            value={text}
            maxLength={Q_MAX}
            onChange={(e) => setText(e.target.value)}
            autoComplete="off"
            className="rounded-md border border-control bg-background px-3 py-2 text-foreground"
          />
        </div>
        <button
          type="submit"
          className="rounded-md bg-foreground px-4 py-2 font-medium text-background hover:opacity-85 active:opacity-75"
        >
          Search
        </button>
      </form>

      {typed.length < Q_MIN ? (
        <p className="text-muted">Type at least {Q_MIN} characters.</p>
      ) : (
        <>
          <p role="status" aria-live="polite" className="text-sm text-muted">
            {useApi
              ? apiQuery.isPending
                ? "Searching…"
                : apiQuery.isError
                  ? "Search is not available right now; showing today's matches."
                  : `${count(results.movies.length + results.cinemas.length, "result", "results")} for “${submitted}”, including later days`
              : `${count(results.movies.length + results.cinemas.length, "match", "matches")} showing today · press Search for later days`}
          </p>
          <Results movies={results.movies} cinemas={results.cinemas} />
        </>
      )}
    </div>
  );
}

function Results({ movies, cinemas }: { movies: readonly Movie[]; cinemas: readonly Cinema[] }) {
  if (movies.length === 0 && cinemas.length === 0) return <p>No movie or cinema matches.</p>;
  return (
    <div className="flex flex-col gap-6">
      {movies.length > 0 ? (
        <section aria-labelledby="search-movies" className="flex flex-col gap-3">
          <h2 id="search-movies" className="text-lg font-semibold">
            Movies
          </h2>
          <ul className="flex flex-col gap-3">
            {movies.map((m, i) => (
              <li key={m.id} className="flex items-center gap-3">
                <div className="w-12 shrink-0">
                  {i < SEARCH_POSTERS ? (
                    <Poster poster={m.poster} title={m.title} set="small" sizes="48px" />
                  ) : null}
                </div>
                <Link href={`/movies/${m.slug}`} className="font-medium">
                  {m.title}
                </Link>
                {m.year ? <span className="text-sm text-muted">{m.year}</span> : null}
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {cinemas.length > 0 ? (
        <section aria-labelledby="search-cinemas" className="flex flex-col gap-3">
          <h2 id="search-cinemas" className="text-lg font-semibold">
            Cinemas
          </h2>
          <ul className="flex flex-col gap-2">
            {cinemas.map((c) => (
              <li key={c.id}>
                <Link href={`/cinemas/${c.id}`} className="font-medium">
                  {c.name}
                </Link>
                <span className="text-sm text-muted"> · {c.address}</span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
