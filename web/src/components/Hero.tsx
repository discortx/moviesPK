"use client";

import Link from "next/link";
import { useEffect, useRef, useState, useSyncExternalStore, type PointerEvent } from "react";
import { label } from "../features/movies/filters";
import { moviePageQuery } from "../lib/cities";
import { addDays, pktDate } from "../lib/time";
import { backdropSources, posterUrl } from "../lib/images";
import type { MovieListItem } from "../lib/types";
import { runtimeLabel } from "./MovieCard";

/**
 * The city page's hero (figma-redesign-plan.md, PR 3): a slideshow of the page's day's 5
 * movies at the most cinemas, those with a TMDB backdrop first (`heroPick`). It is rendered
 * by the server page outside the programme's Suspense boundary, so its HTML is kept at
 * hydration and slide 1 stays the LCP element; it shows the server's day, not the date tabs'. It moves on every 7 seconds,
 * and stays accessible (WCAG 2.2.2):
 * - a visible Pause/Play button;
 * - it holds while the mouse is over it, while keyboard focus is inside it and while the tab
 *   is hidden;
 * - it does not start by itself for people who prefer reduced motion (Play still works);
 * - Previous/Next and a swipe move by hand, and the "01 — 05" counter shows where you are.
 *
 * The timer is the progress line's CSS animation: the next slide comes on its `animationend`,
 * and holding sets `animation-play-state: paused`, so a hold resumes where it stopped.
 * Slides cross-fade (opacity only); the hidden ones are `inert`.
 *
 * Images: slide 1's backdrop is the page's LCP element (eager, high priority); the other
 * backdrops load once the page has loaded. A movie without a backdrop, or whose backdrop
 * fails, shows its w342 poster over a blurred copy of the same file (one request); if that
 * fails too, the slide keeps its plain surface.
 */
/** How long each slide shows (the progress animation in globals.css matches it). */
export const SLIDE_MS = 7000;
/** A horizontal drag longer than this is a swipe. */
const SWIPE_PX = 40;

// Browser state the slideshow follows (useSyncExternalStore; the server render plays, with
// the tab visible and the page not yet loaded).
const MOTION = "(prefers-reduced-motion: reduce)";
const reducedMotion = () => typeof matchMedia === "function" && matchMedia(MOTION).matches;
function onMotionChange(cb: () => void) {
  if (typeof matchMedia !== "function") return () => {};
  const q = matchMedia(MOTION);
  q.addEventListener?.("change", cb);
  return () => q.removeEventListener?.("change", cb);
}
const tabHidden = () => document.visibilityState === "hidden";
function onVisibilityChange(cb: () => void) {
  document.addEventListener("visibilitychange", cb);
  return () => document.removeEventListener("visibilitychange", cb);
}
const pageLoaded = () => document.readyState === "complete";
/** The PKT date, re-read every minute (a page left open past midnight). */
function onMinute(cb: () => void) {
  const timer = setInterval(cb, 60_000);
  return () => clearInterval(timer);
}
function onLoad(cb: () => void) {
  window.addEventListener("load", cb);
  return () => window.removeEventListener("load", cb);
}

const two = (n: number) => String(n).padStart(2, "0");

function Icon({ d, fill }: { d: string; fill?: boolean }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill={fill ? "currentColor" : "none"}
      stroke={fill ? "none" : "currentColor"}
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={d} />
    </svg>
  );
}
const PREV = "M15 18l-6-6 6-6";
const NEXT = "M9 18l6-6-6-6";
const PAUSE = "M7 5h3v14H7zM14 5h3v14h-3z";
const PLAY = "M8 5.5v13l10.5-6.5z";

/** The backdrop, or the poster fallback. `load` false: nothing is requested yet. */
function SlideImage({
  movie,
  first,
  load,
}: {
  movie: MovieListItem;
  first: boolean;
  load: boolean;
}) {
  const backdrop = movie.backdrop ? backdropSources(movie.backdrop.key) : null;
  const [failed, setFailed] = useState(false);
  const [posterFailed, setPosterFailed] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  // An error before hydration fires no React event: check once on mount.
  useEffect(() => {
    const el = img.current;
    if (el?.complete && el.naturalWidth === 0 && el.currentSrc)
      (el.classList.contains("hero-backdrop") ? setFailed : setPosterFailed)(true);
  }, []);

  if (!load) return null;
  if (backdrop && !failed)
    return (
      // eslint-disable-next-line @next/next/no-img-element -- plan §11.3: never next/image
      <img
        ref={img}
        src={backdrop.src}
        srcSet={backdrop.srcSet}
        sizes="(min-width: 1280px) 1248px, 100vw"
        alt=""
        loading={first ? "eager" : "lazy"}
        fetchPriority={first ? "high" : undefined}
        decoding="async"
        onError={() => setFailed(true)}
        className="hero-backdrop"
      />
    );
  const poster = movie.poster ? posterUrl(movie.poster.key, 342) : null;
  // The poster failed too (or there is none): the slide keeps its plain surface.
  if (!poster || posterFailed) return null;
  return (
    <>
      {/* eslint-disable-next-line @next/next/no-img-element -- the same w342 file, blurred */}
      <img
        src={poster}
        alt=""
        loading={first ? "eager" : "lazy"}
        decoding="async"
        className="hero-blur"
      />
      {/* eslint-disable-next-line @next/next/no-img-element -- plan §11.3: never next/image */}
      <img
        src={poster}
        alt=""
        loading={first ? "eager" : "lazy"}
        fetchPriority={first ? "high" : undefined}
        decoding="async"
        ref={img}
        onError={() => setPosterFailed(true)}
        className="hero-poster"
      />
    </>
  );
}

export function Hero({
  movies,
  place,
  citySlug,
  day,
  serverToday,
}: {
  movies: readonly MovieListItem[];
  /** "Lahore" or "all cities", for "Featured in …". */
  place: string;
  /** The city, or null for all cities (the Showtimes link's `?city=`). */
  citySlug: string | null;
  /** The day shown when it is not today (after the late-evening rollover), else null. */
  day: string | null;
  /** The PKT date when the server rendered. Once the browser is a day past it (and the page
   * was not already showing that day), the programme loads the new day and the hero, which
   * shows the server's day, steps aside. */
  serverToday: string;
}) {
  const n = movies.length;
  const [at, setAt] = useState(0);
  // null until someone presses Pause or Play: then it plays unless they prefer reduced motion.
  const [choice, setChoice] = useState<boolean | null>(null);
  const [hover, setHover] = useState(false);
  const [focused, setFocused] = useState(false);
  const reduced = useSyncExternalStore(onMotionChange, reducedMotion, () => false);
  const hidden = useSyncExternalStore(onVisibilityChange, tabHidden, () => false);
  // Slide 1's image is in the page HTML; the others wait for the page's `load`.
  const later = useSyncExternalStore(onLoad, pageLoaded, () => false);
  const today = useSyncExternalStore(
    onMinute,
    () => pktDate(),
    () => serverToday,
  );
  const playing = choice ?? !reduced;
  const swipe = useRef<{ x: number; y: number; moved: boolean } | null>(null);

  const go = (step: number) => setAt((i) => (i + step + n) % n);
  const running = playing && n > 1;
  const held = hover || focused || hidden;

  const onPointerDown = (e: PointerEvent) => {
    swipe.current = { x: e.clientX, y: e.clientY, moved: false };
  };
  const onPointerUp = (e: PointerEvent) => {
    const s = swipe.current;
    if (!s) return;
    const dx = e.clientX - s.x;
    if (Math.abs(dx) > SWIPE_PX && Math.abs(dx) > Math.abs(e.clientY - s.y)) {
      s.moved = true;
      go(dx < 0 ? 1 : -1);
    } else swipe.current = null;
  };

  if (day === null && today === addDays(serverToday, 1)) return null;

  return (
    <section
      aria-roledescription="carousel"
      aria-label="Featured movies"
      className="hero"
      onPointerEnter={(e) => e.pointerType === "mouse" && setHover(true)}
      onPointerLeave={(e) => e.pointerType === "mouse" && setHover(false)}
      onPointerDown={onPointerDown}
      onPointerUp={onPointerUp}
      onPointerCancel={() => (swipe.current = null)}
      // A swipe that ends on a link is not a click on it.
      onClickCapture={(e) => {
        if (swipe.current?.moved) e.preventDefault();
        swipe.current = null;
      }}
      onFocus={() => setFocused(true)}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget as Node | null)) setFocused(false);
      }}
    >
      <div className="hero-slides" aria-live={running ? "off" : "polite"}>
        {movies.map((m, i) => {
          const current = i === at;
          const meta = [
            m.rating.certification,
            runtimeLabel(m.runtimeMin),
            m.genres
              .slice(0, 3)
              .map((g) => label("genre", g))
              .join(", "),
          ].filter(Boolean);
          return (
            <div
              key={m.id}
              role="group"
              aria-roledescription="slide"
              aria-label={`${i + 1} of ${n}: ${m.title}`}
              aria-hidden={!current}
              inert={!current}
              data-current={current ? "" : undefined}
              className="hero-slide"
            >
              <SlideImage movie={m} first={i === 0} load={i === 0 || later} />
              <div className="hero-copy">
                <p className="eyebrow hero-kicker">Featured in {place}</p>
                <h2 className="hero-title">{m.title}</h2>
                {meta.length > 0 ? <p className="hero-meta">{meta.join(", ")}</p> : null}
                {m.synopsis ? <p className="hero-synopsis">{m.synopsis}</p> : null}
                <p className="hero-actions">
                  <Link
                    href={`/movies/${m.slug}${moviePageQuery(citySlug, day)}#showtimes`}
                    className="btn btn-primary"
                  >
                    Showtimes<span className="sr-only">: {m.title}</span>
                  </Link>
                  <Link href={`/movies/${m.slug}`} className="btn btn-glass">
                    Details<span className="sr-only">: {m.title}</span>
                  </Link>
                </p>
              </div>
            </div>
          );
        })}
      </div>
      {n > 1 ? (
        <div className="hero-controls">
          <p className="hero-count" aria-hidden="true">
            <span>{two(at + 1)}</span>
            <span className="hero-line">
              {running ? (
                <span
                  key={at}
                  className="hero-progress"
                  data-held={held ? "" : undefined}
                  ref={(el) => {
                    if (!el) return;
                    const end = () => go(1);
                    el.addEventListener("animationend", end);
                    return () => el.removeEventListener("animationend", end);
                  }}
                />
              ) : null}
            </span>
            <span>{two(n)}</span>
          </p>
          <button
            type="button"
            aria-label="Previous movie"
            onClick={() => go(-1)}
            className="hero-btn"
          >
            <Icon d={PREV} />
          </button>
          <button
            type="button"
            aria-label={running ? "Pause slideshow" : "Play slideshow"}
            onClick={() => setChoice(!running)}
            className="hero-btn"
          >
            <Icon d={running ? PAUSE : PLAY} fill />
          </button>
          <button type="button" aria-label="Next movie" onClick={() => go(1)} className="hero-btn">
            <Icon d={NEXT} />
          </button>
        </div>
      ) : null}
    </section>
  );
}
