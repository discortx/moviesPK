"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { label, shownGenres } from "../features/movies/filters";
import { moviePageQuery } from "../lib/cities";
import { backdropSources, posterUrl } from "../lib/images";
import type { MovieListItem } from "../lib/types";
import { BackdropPicture } from "./BackdropPicture";
import { runtimeLabel } from "./MovieCard";

/**
 * The home and city pages' featured movie (design.md §0.6, M5): one rounded card, no
 * slideshow. The movie is `featuredPick` of the selected day and city, so it changes with the
 * day strip. The card holds the backdrop, the title, the certificate as a small tag, runtime
 * and two genres split by dots, a 2-line synopsis from 640px, and one "Showtimes" pill. The
 * pill's link is stretched over the whole card, so the card is one link (not two nested).
 *
 * Images: the backdrop is the page's LCP element (eager, high priority) on the server's day.
 * A movie without a backdrop, or whose backdrop fails, shows its w342 poster over a blurred
 * copy of the same file (one request); if that fails too, the card keeps its plain surface.
 */

/**
 * How wide the hero card is drawn (globals.css, `.hero`): the page column less its gutters
 * (`--page-x` 16 / 24 / 32px), at most 96rem less 64px. Under 640px the w640 phone copy
 * is used when it exists, whatever this says.
 */
export const HERO_SIZES =
  "(min-width: 1536px) 1472px, (min-width: 1024px) calc(100vw - 64px), (min-width: 640px) calc(100vw - 48px), calc(100vw - 32px)";

const CLOCK = "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18zM12 7v5l3 2";

/** The backdrop, or the poster fallback. */
function HeroImage({ movie, priority }: { movie: MovieListItem; priority: boolean }) {
  const backdrop = movie.backdrop ? backdropSources(movie.backdrop) : null;
  const [failed, setFailed] = useState(false);
  const [posterFailed, setPosterFailed] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  // An error before hydration fires no React event: check once on mount.
  useEffect(() => {
    const el = img.current;
    if (el?.complete && el.naturalWidth === 0 && el.currentSrc)
      (el.classList.contains("hero-backdrop") ? setFailed : setPosterFailed)(true);
  }, []);

  if (backdrop && !failed)
    return (
      <BackdropPicture
        sources={backdrop}
        sizes={HERO_SIZES}
        ref={img}
        loading="eager"
        fetchPriority={priority ? "high" : undefined}
        decoding="async"
        onError={() => setFailed(true)}
        className="hero-backdrop"
      />
    );
  const poster = movie.poster ? posterUrl(movie.poster.key, 342) : null;
  if (!poster || posterFailed) return null;
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- the same w342 file, blurred */}
      <img src={poster} alt="" loading="eager" decoding="async" className="hero-blur" />
      {/* eslint-disable-next-line @next/next/no-img-element -- plan §11.3: never next/image */}
      <img
        src={poster}
        alt=""
        loading="eager"
        fetchPriority={priority ? "high" : undefined}
        decoding="async"
        ref={img}
        onError={() => setPosterFailed(true)}
        className="hero-poster"
      />
    </>
  );
}

export function Hero({
  movie,
  citySlug,
  day,
  priority = true,
}: {
  movie: MovieListItem;
  /** The city, or null for all cities (the link's `?city=`). */
  citySlug: string | null;
  /** The day shown when it is not today, for the link's `?date=`; null for today. */
  day: string | null;
  /** High fetch priority: true for the server's day, where the card is the LCP element. */
  priority?: boolean;
}) {
  const cert = movie.rating.certification;
  const meta = [
    runtimeLabel(movie.runtimeMin),
    ...shownGenres(movie.genres)
      .slice(0, 2)
      .map((g) => label("genre", g)),
  ].filter((t): t is string => Boolean(t));
  return (
    <section aria-label="Featured movie" className="hero">
      {/* A new movie starts with a fresh image state (no failure carried over). */}
      <HeroImage key={movie.id} movie={movie} priority={priority} />
      <div className="hero-copy">
        <h2 className="hero-title">{movie.title}</h2>
        {cert || meta.length > 0 ? (
          <p className="hero-meta">
            {cert ? (
              <span className="hero-cert">
                <span className="sr-only">Rated </span>
                {cert}
              </span>
            ) : null}
            {meta.map((t, k) => (
              <span key={t} className="hero-meta-item">
                {cert || k > 0 ? <span className="sr-only">, </span> : null}
                {t}
              </span>
            ))}
          </p>
        ) : null}
        {movie.synopsis ? <p className="hero-synopsis">{movie.synopsis}</p> : null}
        <p className="hero-actions">
          <Link
            href={`/movies/${movie.slug}${moviePageQuery(citySlug, day)}#showtimes`}
            className="btn btn-primary hero-cta"
          >
            <svg
              width="20"
              height="20"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d={CLOCK} />
            </svg>
            Showtimes<span className="sr-only">: {movie.title}</span>
          </Link>
        </p>
      </div>
    </section>
  );
}
