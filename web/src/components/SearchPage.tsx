"use client";

import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { usePathname, useRouter, useSearchParams } from "next/navigation";
import { Fragment, useId, useMemo, useState, type FormEvent } from "react";
import { useRegisterPageScope } from "../features/location/PageScope";
import { useLocation } from "../features/location/useLocation";
import {
  Q_MAX,
  Q_MIN,
  normalizeQuery,
  searchable,
  matchParts,
  wordPrefixMatch,
} from "../features/search/match";
import { useSearchableMovies } from "../features/movies/useSearchableMovies";
import { browserGet } from "../lib/api";
import { areaLabel } from "../lib/area";
import { CITIES, cityParam } from "../lib/cities";
import type { Cinema, Movie } from "../lib/types";
import { Poster } from "./Poster";

/**
 * Search (plan §9.3, P3-09). While typing, the movies and cinemas already loaded for the
 * user's city (or every city, on "All cities") are filtered in the browser (no request per keystroke). Submitting calls the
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
  const slug = city?.slug ?? null;
  // A city chosen in the nav re-scopes the search here instead of leaving the page (design.md
  // §G.2): the nav saves the choice, and the lists and query below follow `city`.
  useRegisterPageScope(slug, () => undefined);

  const submitted = normalizeQuery(params.get("q") ?? "");
  const [text, setText] = useState(params.get("q") ?? "");
  const typed = normalizeQuery(text);

  // The city's lists, the same requests (and cache) as the city pages.
  const moviesQuery = useSearchableMovies(slug);
  const cinemasQuery = useQuery({
    queryKey: ["cinemas", slug],
    queryFn: () => browserGet<Cinema[]>(`cinemas${cityParam(slug, "?")}`),
  });

  const apiQuery = useQuery({
    queryKey: ["search", submitted, slug],
    queryFn: () =>
      browserGet<ApiResults>(`search?q=${encodeURIComponent(submitted)}${cityParam(slug)}`),
    enabled: searchable(submitted),
  });

  const useApi = searchable(submitted) && submitted === typed;
  const local = useMemo(
    () => ({
      movies: moviesQuery.movies.filter(
        (m) => wordPrefixMatch(m.title, typed) || wordPrefixMatch(m.originalTitle, typed),
      ),
      cinemas: (cinemasQuery.data?.data ?? []).filter((c) => wordPrefixMatch(c.name, typed)),
    }),
    [moviesQuery.movies, cinemasQuery.data, typed],
  );
  const results = useApi && apiQuery.data ? apiQuery.data.data : local;

  const onSubmit = (e: FormEvent) => {
    e.preventDefault();
    if (!searchable(text)) return; // never call the API for fewer than 2 characters
    router.replace(`${pathname}?q=${encodeURIComponent(normalizeQuery(text))}`, { scroll: false });
  };

  return (
    <div className="flex flex-col gap-6">
      <form role="search" onSubmit={onSubmit} className="flex max-w-3xl flex-col gap-2">
        <label htmlFor={id} className="text-sm text-muted">
          {city ? `Movie or cinema in ${city.name}` : "Movie or cinema, in any city"}
        </label>
        <div className="search-field">
          <svg
            width="20"
            height="20"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2"
            strokeLinecap="round"
            aria-hidden="true"
            className="shrink-0"
          >
            <circle cx="11" cy="11" r="7" />
            <path d="m20 20-4-4" />
          </svg>
          <input
            id={id}
            type="search"
            value={text}
            maxLength={Q_MAX}
            onChange={(e) => setText(e.target.value)}
            autoComplete="off"
          />
          <button type="submit" className="btn btn-primary">
            Search
          </button>
        </div>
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
              : `${count(results.movies.length + results.cinemas.length, "match", "matches")} showing today or tomorrow. Press Search for later days.`}
          </p>
          <Results movies={results.movies} cinemas={results.cinemas} query={typed} city={city} />
        </>
      )}
    </div>
  );
}

function Highlight({ text, query }: { text: string; query: string }) {
  return (
    <>
      {matchParts(text, query).map((p, i) =>
        p.match ? (
          <mark key={i} className="rounded-sm bg-foreground/15 px-0.5 text-foreground">
            {p.text}
          </mark>
        ) : (
          // Plain text, not a <span>: the link's accessible name keeps its spaces.
          <Fragment key={i}>{p.text}</Fragment>
        ),
      )}
    </>
  );
}

function Results({
  movies,
  cinemas,
  query,
  city,
}: {
  movies: readonly Movie[];
  cinemas: readonly Cinema[];
  query: string;
  /** Null for all cities. */
  city: { slug: string; name: string } | null;
}) {
  if (movies.length === 0 && cinemas.length === 0) {
    return (
      <div className="flex flex-col gap-2">
        <p className="font-medium">No movies or cinemas match &ldquo;{query}&rdquo;.</p>
        <p className="text-muted">
          Check the spelling, try a shorter word, or{" "}
          <Link href={`/${city?.slug ?? ""}`}>
            browse what&apos;s showing {city ? `in ${city.name}` : "in every city"}
          </Link>
          .
        </p>
      </div>
    );
  }
  return (
    <div className="grid gap-8 lg:grid-cols-2 lg:gap-14">
      {movies.length > 0 ? (
        <section aria-labelledby="search-movies" className="flex flex-col gap-3">
          <h2 id="search-movies" className="text-xl font-bold tracking-tight">
            Movies <span className="font-normal text-muted">({movies.length})</span>
          </h2>
          <ul className="panel result-list">
            {movies.map((m, i) => (
              <li key={m.id} className="result-row">
                <div className="w-12 shrink-0">
                  {i < SEARCH_POSTERS ? (
                    <Poster poster={m.poster} title={m.title} set="small" sizes="48px" />
                  ) : null}
                </div>
                <div className="flex min-w-0 flex-col">
                  <Link href={`/movies/${m.slug}`} className="font-semibold text-foreground">
                    <Highlight text={m.title} query={query} />
                  </Link>
                  {m.year ? <span className="text-sm text-muted">{m.year}</span> : null}
                </div>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
      {cinemas.length > 0 ? (
        <section aria-labelledby="search-cinemas" className="flex flex-col gap-3">
          <h2 id="search-cinemas" className="text-xl font-bold tracking-tight">
            Cinemas <span className="font-normal text-muted">({cinemas.length})</span>
          </h2>
          <ul className="panel result-list">
            {cinemas.map((c) => (
              <li key={c.id} className="result-row result-row-stack">
                <Link href={`/cinemas/${c.id}`} className="font-semibold text-foreground">
                  <Highlight text={c.name} query={query} />
                </Link>
                <span className="text-sm text-muted">
                  {areaLabel(
                    c.address,
                    CITIES.find((x) => x.slug === c.city)?.name ?? city?.name ?? "",
                  )}
                </span>
              </li>
            ))}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
