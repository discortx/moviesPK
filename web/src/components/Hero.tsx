"use client";

import Link from "next/link";
import { useRef, useState } from "react";
import { label, sortMovies } from "../features/movies/filters";
import { posterUrl } from "../lib/images";
import type { MovieListItem } from "../lib/types";
import { runtimeLabel } from "./MovieCard";
import { Poster } from "./Poster";

/**
 * The city page's hero (ui.md §3.2): the chosen day's 3 movies at the most cinemas, in a
 * manual carousel. CSS scroll-snap does the moving (swipe, trackpad, keyboard scrolling);
 * the only script is Previous/Next (`scrollBy`) and the "1 of 3" counter. No autoplay.
 *
 * Each slide is the w342 poster on a blurred copy of the same file (one request), under a
 * dark scrim so the text stays readable whatever the poster's colours. Slide 1's poster is
 * the page's LCP element: eager and high priority; slides 2 and 3 load lazily.
 */
export const HERO_SIZE = 3;
/** A day with fewer movies than this has no hero: the grid alone shows them. */
export const HERO_MIN_MOVIES = 4;

export function heroPick(movies: readonly MovieListItem[]): MovieListItem[] {
  return movies.length < HERO_MIN_MOVIES ? [] : sortMovies(movies, "cinemas").slice(0, HERO_SIZE);
}

const reduced = () =>
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

function Arrow({ back }: { back?: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      aria-hidden="true"
    >
      <path d={back ? "M15 18l-6-6 6-6" : "M9 18l6-6-6-6"} />
    </svg>
  );
}

export function Hero({
  movies,
  showtimesHref,
}: {
  movies: readonly MovieListItem[];
  /** The movie page's showtimes for this city and day. */
  showtimesHref: (m: MovieListItem) => string;
}) {
  const track = useRef<HTMLUListElement>(null);
  const [at, setAt] = useState(0);
  const n = movies.length;

  const go = (step: number) => {
    const t = track.current;
    t?.scrollBy({ left: step * t.clientWidth, behavior: reduced() ? "auto" : "smooth" });
  };

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured movies"
      className="flex flex-col gap-3"
    >
      <ul
        ref={track}
        onScroll={(e) => {
          const t = e.currentTarget;
          setAt(Math.round(t.scrollLeft / t.clientWidth));
        }}
        className="flex snap-x snap-mandatory overflow-x-auto overscroll-x-contain rounded-xl [scrollbar-width:none]"
      >
        {movies.map((m, i) => {
          const backdrop = m.poster ? posterUrl(m.poster.key, 342) : null;
          const meta = [
            m.rating.certification,
            runtimeLabel(m.runtimeMin),
            m.genres
              .slice(0, 3)
              .map((g) => label("genre", g))
              .join(", "),
          ].filter(Boolean);
          return (
            <li
              key={m.id}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${n}: ${m.title}`}
              className="relative isolate w-full shrink-0 snap-start overflow-hidden bg-surface"
            >
              <div className="grid grid-cols-[minmax(0,38%)_minmax(0,1fr)] items-center gap-4 p-4 sm:grid-cols-[minmax(0,220px)_minmax(0,1fr)] sm:gap-8 sm:p-8">
                <Poster
                  poster={m.poster}
                  title={m.title}
                  set="feature"
                  sizes="(min-width: 640px) 220px, 38vw"
                  priority={i === 0}
                  className="shadow-2xl"
                />
                <div className="flex min-w-0 flex-col gap-3 text-[var(--steel-white)]">
                  <h2 className="text-2xl font-semibold leading-tight tracking-tight [overflow-wrap:anywhere] sm:text-4xl">
                    {m.title}
                  </h2>
                  {meta.length > 0 ? (
                    <p className="text-sm text-[var(--steel-silver)]">{meta.join(", ")}</p>
                  ) : null}
                  {m.synopsis ? (
                    <div className="hidden max-w-prose text-[var(--steel-silver)] sm:block">
                      <p className="line-clamp-3">{m.synopsis}</p>
                    </div>
                  ) : null}
                  <p className="flex flex-wrap gap-2 pt-1">
                    <Link
                      href={showtimesHref(m)}
                      className="inline-flex min-h-11 items-center rounded-full bg-[var(--steel-white)] px-5 font-medium text-[var(--steel-obsidian)] no-underline hover:bg-[var(--steel-silver)] active:scale-[0.98]"
                    >
                      Showtimes<span className="sr-only">: {m.title}</span>
                    </Link>
                    <Link
                      href={`/movies/${m.slug}`}
                      className="inline-flex min-h-11 items-center rounded-full border border-[var(--steel-muted)] px-5 font-medium text-[var(--steel-white)] no-underline hover:bg-white/10 active:scale-[0.98]"
                    >
                      Details<span className="sr-only">: {m.title}</span>
                    </Link>
                  </p>
                </div>
              </div>
              {/* The same w342 file, blurred: no extra request. The scrim (85% to 65% obsidian) keeps
                  the text at AA even over a white poster: title 7.6:1, meta 5.7:1 at the weakest point. */}
              {backdrop ? (
                // eslint-disable-next-line @next/next/no-img-element -- plan §11.3: never next/image
                <img
                  src={backdrop}
                  alt=""
                  aria-hidden="true"
                  loading={i === 0 ? "eager" : "lazy"}
                  decoding="async"
                  className="absolute inset-0 -z-10 h-full w-full scale-125 object-cover opacity-70 blur-2xl"
                />
              ) : null}
              <div
                aria-hidden="true"
                className="absolute inset-0 -z-10 bg-gradient-to-r from-[var(--steel-obsidian)]/85 via-[var(--steel-obsidian)]/80 to-[var(--steel-obsidian)]/65"
              />
            </li>
          );
        })}
      </ul>
      {n > 1 ? (
        <div className="flex items-center justify-end gap-2">
          <p aria-live="polite" className="mr-auto text-sm text-muted tabular-nums">
            {at + 1} of {n}
          </p>
          <button
            type="button"
            aria-label="Previous movie"
            disabled={at === 0}
            onClick={() => go(-1)}
            className="inline-flex size-11 items-center justify-center rounded-full border border-control hover:bg-foreground/5 active:scale-[0.98] disabled:opacity-40"
          >
            <Arrow back />
          </button>
          <button
            type="button"
            aria-label="Next movie"
            disabled={at === n - 1}
            onClick={() => go(1)}
            className="inline-flex size-11 items-center justify-center rounded-full border border-control hover:bg-foreground/5 active:scale-[0.98] disabled:opacity-40"
          >
            <Arrow />
          </button>
        </div>
      ) : null}
    </section>
  );
}
