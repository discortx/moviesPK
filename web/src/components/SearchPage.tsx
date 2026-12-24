"use client";

import { useQuery } from "@tanstack/react-query";
import { Link } from "./LocaleLink";
import { useSearchParams } from "next/navigation";
import { useLocale } from "../features/locale/LocaleProvider";
import { useRouter } from "../features/locale/navigation";
import { Fragment, useEffect, useMemo, useRef, type FormEvent } from "react";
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
import { localPath } from "../lib/locale";
import type { Cinema, Movie } from "../lib/types";
import { CinemaFlight } from "./CinemaFlight";
import { FlightPoster } from "./FlightPoster";
import { Poster } from "./Poster";
import { armRecede } from "./cardMotion";

/**
 * The search results page (`/search?q=`, design.md §0.6 M15). The nav's search box is where
 * people type: its dropdown shows the first few matches, and Enter or "See all results" opens
 * this page with every match, including movies with shows on later days (the API's `/search`).
 * The page has no search box of its own; on this page the nav's box opens with the query in
 * it. The nav's link carries its city (`?city=`). Without a query (no JavaScript, or a typed URL) it shows one plain form that works
 * without JavaScript. While the API answers, the matches among the movies and cinemas already
 * loaded for the city show at once. At most 18 posters at w185 (§11.3.4).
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
  const location = useLocation();
  const query = normalizeQuery(params.get("q") ?? "");
  // The city the nav searched (`?city=`), else the saved one; none is every city.
  const urlCity = params.get("city");
  const city = location.cities.find((c) => c.slug === urlCity) ?? location.city;
  const slug = city?.slug ?? null;
  // A city chosen in the nav re-scopes the search here instead of leaving the page (design.md
  // §G.2): the nav saves the choice, this sets `?city=` (or drops it for every city).
  useRegisterPageScope(slug, (to) => {
    router.replace(`/search?q=${encodeURIComponent(query)}${cityParam(to)}`, { scroll: false });
  });

  const ready = searchable(query);

  // The city's lists, the same requests (and cache) as the city pages and the nav's search.
  const moviesQuery = useSearchableMovies(slug, ready);
  const cinemasQuery = useQuery({
    queryKey: ["cinemas", slug],
    queryFn: () => browserGet<Cinema[]>(`cinemas${cityParam(slug, "?")}`),
    enabled: ready,
  });
  const apiQuery = useQuery({
    queryKey: ["search", query, slug],
    queryFn: () =>
      browserGet<ApiResults>(`search?q=${encodeURIComponent(query)}${cityParam(slug)}`),
    enabled: ready,
  });

  const local = useMemo(
    () => ({
      movies: moviesQuery.movies.filter(
        (m) => wordPrefixMatch(m.title, query) || wordPrefixMatch(m.originalTitle, query),
      ),
      cinemas: (cinemasQuery.data?.data ?? []).filter((c) => wordPrefixMatch(c.name, query)),
    }),
    [moviesQuery.movies, cinemasQuery.data, query],
  );
  const results = apiQuery.data ? apiQuery.data.data : local;
  const pending = apiQuery.isPending && local.movies.length + local.cinemas.length === 0;

  // A new query (from the nav's box) moves focus to the heading, so a screen reader reads the
  // new results' title; not on the first visit.
  const heading = useRef<HTMLHeadingElement>(null);
  const shown = useRef(query);
  useEffect(() => {
    if (shown.current === query) return;
    shown.current = query;
    heading.current?.focus();
  }, [query]);

  if (!ready) {
    const onSubmit = (e: FormEvent<HTMLFormElement>) => {
      e.preventDefault();
      const text = normalizeQuery(String(new FormData(e.currentTarget).get("q") ?? ""));
      if (searchable(text)) router.push(`/search?q=${encodeURIComponent(text)}`);
    };
    return (
      <SearchStart
        placeholder={city ? `Movie or cinema in ${city.name}` : undefined}
        onSubmit={onSubmit}
      />
    );
  }

  const total = results.movies.length + results.cinemas.length;
  return (
    <div className="flex flex-col gap-8">
      <h1 ref={heading} tabIndex={-1} className="page-title">
        Results for &ldquo;{query}&rdquo;{" "}
        <span className="text-muted">{city ? `in ${city.name}` : "in all cities"}</span>
      </h1>
      {apiQuery.isError ? (
        <p role="status" className="text-sm text-muted">
          Search is not available right now; showing today&apos;s matches.
        </p>
      ) : (
        <p role="status" aria-live="polite" className="sr-only">
          {pending ? "Searching…" : count(total, "result", "results")}
        </p>
      )}
      {pending ? null : (
        <Results movies={results.movies} cinemas={results.cinemas} query={query} city={city} />
      )}
    </div>
  );
}

/**
 * The page with no query: a heading and one plain form. It is also the server-rendered
 * fallback, so it works without JavaScript (a GET to /search?q=).
 */
export function SearchStart({
  placeholder = "Movie or cinema",
  onSubmit,
}: {
  placeholder?: string;
  onSubmit?: (e: FormEvent<HTMLFormElement>) => void;
}) {
  const locale = useLocale();
  return (
    <div className="flex flex-col gap-8">
      <h1 className="page-title">Search</h1>
      <form
        role="search"
        action={localPath(locale, "/search")}
        onSubmit={onSubmit}
        className="max-w-3xl"
      >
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
            type="search"
            name="q"
            minLength={Q_MIN}
            maxLength={Q_MAX}
            aria-label="Movie or cinema"
            placeholder={placeholder}
            autoComplete="off"
            required
          />
          <button type="submit" className="btn btn-primary">
            Search
          </button>
        </div>
      </form>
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
              <li key={m.id} className="result-row" data-slug={m.slug} data-place="search">
                {i < SEARCH_POSTERS ? (
                  // The thumbnail flies to the movie page's poster, and back (FlightPoster.tsx).
                  <FlightPoster slug={m.slug} place="search">
                    <div className="w-12 shrink-0">
                      <Poster poster={m.poster} title={m.title} set="small" sizes="48px" />
                    </div>
                  </FlightPoster>
                ) : (
                  <div className="w-12 shrink-0" />
                )}
                <div className="flex min-w-0 flex-col">
                  <Link
                    href={`/movies/${m.slug}`}
                    className="font-semibold text-foreground"
                    onClick={(e) => armRecede(e.currentTarget.closest("li"), e)}
                  >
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
                <CinemaFlight id={c.id} part="name">
                  <Link
                    href={`/cinemas/${c.id}`}
                    className="inline-block font-semibold text-foreground"
                  >
                    <Highlight text={c.name} query={query} />
                  </Link>
                </CinemaFlight>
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
