"use client";

import { useMessages } from "../features/locale/LocaleProvider";
import { fill, plural } from "../messages/format";
import { Link } from "./LocaleLink";
import { useEffect, useRef, useState } from "react";
import { label, shownGenres } from "../features/movies/filters";
import type { NextShow } from "../features/movies/hero";
import { moviePageQuery } from "../lib/cities";
import {
  BACKDROP_PHONE_MEDIA,
  backdropSources,
  phonePosterSrcSet,
  posterSources,
  posterUrl,
} from "../lib/images";
import { certification } from "../lib/schedule";
import { useScheduleClock } from "../features/time/useScheduleClock";
import { addDays, formatPktDay, formatPktTime, pktDate } from "../lib/time";
import type { MovieListItem } from "../lib/types";
import { BackdropPicture } from "./BackdropPicture";
import { HeroProjector } from "./HeroProjector";
import { runtimeLabel } from "../features/movies/facts";
import { tintBeam } from "./navMotion";

/**
 * The home and city pages' hero (design.md §0.6, M22 and M31; owner, 2026-12-26): one whole rounded
 * picture card under the site's bar. On it: the title, the certificate, two genres, the runtime and
 * the number of cinemas, the slideshow's lines, and a "Next show" card with the movie's next real
 * show and "Showtimes". The bar's beam takes the light of the movie on show (navMotion.ts).
 *
 * It is a slideshow of up to four movies (`featuredPicks`), 8 seconds each. The running
 * progress line is the timer (its CSS animation's end moves to the next movie), so whatever
 * stops the line stops the slideshow: the pointer or the keyboard focus on it, the pause button,
 * the hero off screen, and reduced motion, which never starts it.
 *
 * Images: the first movie's picture is in the server's HTML and is the page's LCP element
 * (eager, high priority on the server's day). Another movie's is asked for only shortly before
 * its turn. Under 640px the card shows the movie's portrait poster instead of the wide backdrop,
 * through a `<picture>` source, so a phone asks for the poster only and a wider screen the
 * backdrop only. A movie without a backdrop, or whose backdrop fails, shows its poster over a
 * blurred copy of it.
 */

/** How wide the card is drawn: the screen less its gutters (`--page-x` 16 / 24 / 32px). */
export const HERO_SIZES =
  "(min-width: 1024px) calc(100vw - 64px), (min-width: 640px) calc(100vw - 48px), calc(100vw - 32px)";

/** How wide the card is on a phone, for the poster's source. */
const PHONE_SIZES = "calc(100vw - 32px)";

/** How wide the sharp poster of a movie without a backdrop is drawn (shown from 1024px). */
const POSTER_SIZES = "(min-width: 1024px) 280px, 342px";

/** The next movie's picture is asked for this long after a movie comes on. */
const PRELOAD_MS = 5000;
/** The text fades out this long before the next movie's fades in (globals.css, `.hero-swap`). */
const SWAP_MS = 300;

const lessMotion = () =>
  typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;

/** The backdrop, or the poster fallback. */
function HeroImage({ movie, priority }: { movie: MovieListItem; priority: boolean }) {
  const backdrop = movie.backdrop ? backdropSources(movie.backdrop) : null;
  const phonePoster = movie.poster ? phonePosterSrcSet(movie.poster) : null;
  const [failed, setFailed] = useState(false);
  const [posterFailed, setPosterFailed] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  // An error before hydration fires no React event: check once on mount.
  useEffect(() => {
    const el = img.current;
    if (el?.complete && el.naturalWidth === 0 && el.currentSrc)
      (el.classList.contains("hero-backdrop") ? setFailed : setPosterFailed)(true);
  }, []);

  if (backdrop && !failed && phonePoster)
    return (
      <picture className="backdrop-picture">
        <source media={BACKDROP_PHONE_MEDIA} srcSet={phonePoster} sizes={PHONE_SIZES} />
        <img
          src={backdrop.src}
          srcSet={backdrop.srcSet}
          sizes={HERO_SIZES}
          alt=""
          ref={img}
          loading="eager"
          fetchPriority={priority ? "high" : "low"}
          decoding="async"
          onError={() => setFailed(true)}
          className="hero-backdrop"
        />
      </picture>
    );
  if (backdrop && !failed)
    return (
      <BackdropPicture
        sources={backdrop}
        sizes={HERO_SIZES}
        ref={img}
        loading="eager"
        fetchPriority={priority ? "high" : "low"}
        decoding="async"
        onError={() => setFailed(true)}
        className="hero-backdrop"
      />
    );
  const poster = movie.poster ? posterUrl(movie.poster.key, 342) : null;
  const sharp = movie.poster ? posterSources(movie.poster.key, "hero") : null;
  if (!poster || posterFailed) return null;
  return (
    <>
      <picture className="backdrop-picture">
        {phonePoster ? (
          <source media={BACKDROP_PHONE_MEDIA} srcSet={phonePoster} sizes={PHONE_SIZES} />
        ) : null}
        <img src={poster} alt="" loading="eager" decoding="async" className="hero-blur" />
      </picture>
      {/* eslint-disable-next-line @next/next/no-img-element -- plan §11.3: never next/image */}
      <img
        src={poster}
        srcSet={sharp?.srcSet}
        sizes={sharp ? POSTER_SIZES : undefined}
        alt=""
        loading="eager"
        fetchPriority={priority ? "high" : "low"}
        decoding="async"
        ref={img}
        onError={() => setPosterFailed(true)}
        className="hero-poster"
      />
    </>
  );
}

/** What the "Next show" card can say: a show, only its time, or neither. */
function upcoming(movie: MovieListItem, shows: readonly NextShow[] | undefined, now: number) {
  const show = shows?.find((s) => Date.parse(s.startsAt) > now);
  if (show) return { startsAt: show.startsAt, show };
  const at = movie.nextStartsAt;
  return at && Date.parse(at) > now ? { startsAt: at, show: null } : null;
}

export function Hero({
  movies,
  shows = {},
  citySlug,
  day,
  renderedAt,
  priority = true,
}: {
  /** The slides, first the one the page opens on; at least one. */
  movies: readonly MovieListItem[];
  /** Each movie's coming shows, by movie id; absent when they could not be loaded. */
  shows?: Readonly<Record<string, readonly NextShow[]>>;
  /** The city, or null for all cities (the links' `?city=`). */
  citySlug: string | null;
  /** The day shown when it is not today, for the links' `?date=`; null for today. */
  day: string | null;
  /** The server's clock when it rendered the page. */
  renderedAt: number;
  /** High fetch priority: true for the server's day, where the picture is the LCP element. */
  priority?: boolean;
}) {
  const msg = useMessages();
  const hero = useRef<HTMLElement>(null);
  const card = useRef<HTMLDivElement>(null);
  /** The slide on show, and the one the text is for: the text follows after its fade. */
  const [slide, setSlide] = useState(0);
  const [told, setTold] = useState(0);
  /** Slides whose picture is in the page. */
  const [ready, setReady] = useState<readonly number[]>([0]);
  const [onScreen, setOnScreen] = useState(false);
  const [paused, setPaused] = useState(false);
  // The server's clock first, so the next show is in the page's HTML. A cached copy can be hours
  // old: the label names the show's date, never "today", and the visitor's clock then moves on.
  const now = useScheduleClock(
    renderedAt,
    movies.flatMap((m) => [
      ...(m.nextStartsAt ? [m.nextStartsAt] : []),
      ...(shows[m.id] ?? []).map((s) => s.startsAt),
    ]),
  );
  const count = movies.length;

  useEffect(() => {
    const el = hero.current;
    if (!el || typeof IntersectionObserver === "undefined") return;
    const io = new IntersectionObserver(([e]) => setOnScreen(e?.isIntersecting ?? false), {
      threshold: 0.25,
    });
    io.observe(el);
    return () => io.disconnect();
  }, []);

  const playing = count > 1 && onScreen && !paused;
  useEffect(() => {
    if (!playing || lessMotion()) return;
    const next = (slide + 1) % count;
    const timer = setTimeout(
      () => setReady((r) => (r.includes(next) ? r : [...r, next])),
      PRELOAD_MS,
    );
    return () => clearTimeout(timer);
  }, [playing, slide, count]);

  const go = (to: number) => {
    if (to === slide) return;
    setReady((r) => (r.includes(to) ? r : [...r, to]));
    setSlide(to);
  };
  useEffect(() => {
    if (told === slide) return;
    const timer = setTimeout(() => setTold(slide), lessMotion() ? 0 : SWAP_MS);
    return () => clearTimeout(timer);
  }, [told, slide]);

  const light = shownGenres(movies[slide]?.genres ?? [])[0];
  useEffect(() => tintBeam(light), [light]);
  useEffect(() => () => tintBeam(null), []);

  const movie = movies[told] ?? movies[0];
  if (!movie) return null;
  const cert = certification(movie.rating.certification);
  const facts = [
    ...shownGenres(movie.genres)
      .slice(0, 2)
      .map((g) => label("genre", g, msg)),
    runtimeLabel(movie.runtimeMin, msg),
    plural(msg.cinemaCount, movie.cinemaIds.length),
  ].filter((t): t is string => Boolean(t));
  const clock = now ?? renderedAt;
  const tomorrow = day === addDays(pktDate(new Date(clock)), 1);
  const next = upcoming(movie, shows[movie.id], clock);
  const href = `/movies/${movie.slug}${moviePageQuery(citySlug, day)}`;
  const swap = `hero-swap${told === slide ? "" : " hero-swap-out"}`;

  return (
    <section
      ref={hero}
      aria-label={msg.hero.label}
      aria-roledescription={count > 1 ? "carousel" : undefined}
      className="hero"
      data-play={playing ? "" : undefined}
    >
      <div ref={card} className="hero-card">
        {movies.map((m, k) =>
          ready.includes(k) ? (
            <div key={m.id} className="hero-slide" data-on={k === slide ? "" : undefined}>
              <HeroImage movie={m} priority={priority && k === 0} />
            </div>
          ) : null,
        )}
        <div className="hero-scrim" aria-hidden="true" />
        <div className="throw" aria-hidden="true" />
        <div className="hero-in">
          <div className="hero-text">
            <div className={`hero-copy ${swap}`}>
              <h2 className={movie.title.length > 24 ? "hero-title hero-title-long" : "hero-title"}>
                <Link href={href}>
                  <bdi>{movie.title}</bdi>
                </Link>
              </h2>
              {cert || facts.length > 0 ? (
                <ul className="hero-meta" aria-label={msg.hero.about}>
                  {cert ? (
                    <li className="hero-cert">
                      <span className="sr-only">{fill(msg.rated, { certificate: cert })}</span>
                      <span aria-hidden="true">{cert}</span>
                    </li>
                  ) : null}
                  {facts.map((t) => (
                    <li key={t} className="hero-chip">
                      {t}
                    </li>
                  ))}
                </ul>
              ) : null}
            </div>
            {count > 1 ? (
              <div className="hero-progress" role="group" aria-label={msg.hero.choose}>
                {movies.map((m, k) => (
                  <button
                    key={m.id}
                    type="button"
                    aria-label={m.title}
                    aria-current={k === slide}
                    data-done={k < slide ? "" : undefined}
                    onClick={() => go(k)}
                  >
                    <i
                      onAnimationEnd={(e) => {
                        if (e.animationName.startsWith("hero-fill")) go((slide + 1) % count);
                      }}
                    />
                  </button>
                ))}
                <button
                  type="button"
                  className="hero-pause"
                  aria-label={paused ? msg.hero.play : msg.hero.pause}
                  onClick={() => setPaused((p) => !p)}
                >
                  <svg viewBox="0 0 24 24" width="14" height="14" aria-hidden="true">
                    <path d={paused ? "M7 4l13 8-13 8z" : "M6 4h4v16H6zM14 4h4v16h-4z"} />
                  </svg>
                </button>
              </div>
            ) : null}
          </div>
          <div className="hero-next">
            <div className={swap}>
              <p className="hero-next-label">
                {next
                  ? fill(msg.hero.next, {
                      day: formatPktDay(pktDate(new Date(next.startsAt)), msg),
                    })
                  : tomorrow
                    ? msg.hero.showingTomorrow
                    : msg.showtimes}
              </p>
              <p className="hero-next-time">
                {next ? (
                  <time dateTime={next.startsAt}>{formatPktTime(next.startsAt)}</time>
                ) : (
                  plural(msg.cinemaCount, movie.cinemaIds.length)
                )}
              </p>
              {next?.show ? (
                <>
                  <p className="hero-next-where">
                    <bdi>{next.show.cinema}</bdi>
                  </p>
                  <ul className="hero-next-tags" aria-label={msg.hero.where}>
                    {[msg.cities[next.show.city], next.show.format].filter(Boolean).map((t) => (
                      <li key={t}>{t}</li>
                    ))}
                  </ul>
                </>
              ) : null}
              <Link href={`${href}#showtimes`} className="hero-cta">
                <span aria-hidden="true">{msg.showtimes}</span>
                <span className="sr-only">
                  {fill(msg.hero.showtimesFor, { title: movie.title })}
                </span>
                <svg
                  className="flip-rtl"
                  viewBox="0 0 24 24"
                  width="18"
                  height="18"
                  aria-hidden="true"
                >
                  <path d="M5 12h14M13 6l6 6-6 6" />
                </svg>
              </Link>
            </div>
          </div>
        </div>
      </div>

      <div className="throw throw-gap" aria-hidden="true" />
      <HeroProjector hero={hero} card={card} slide={slide} />
    </section>
  );
}
