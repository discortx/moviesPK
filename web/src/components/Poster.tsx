"use client";

import { useMessages } from "../features/locale/LocaleProvider";
import { fill } from "../messages/format";
import { useCallback, useState } from "react";
import { posterSources, type PosterRef, type PosterSet } from "../lib/images";

/**
 * A poster (plan §11.3.4): a plain `<img>` with `srcset`, never `next/image`. Movies without
 * a poster, and every poster while the kill switch is off, show the placeholder: drawn in
 * the page with the steel tokens, so it makes no request at all and is never the page's
 * largest image. A failed load falls back to the placeholder once (`onError`).
 * `priority` (eager, `fetchpriority="high"`) is for the one poster that is the page's LCP
 * element: the hero on `/movies/[slug]` and the first card of the city grid.
 *
 * Every poster is drawn in a 2:3 frame (`object-cover`), like the placeholder, so cards in a
 * row line up even when TMDB's file is a little wider (Inherit is 780x1092): such a poster
 * loses a thin strip at each side instead of coming out shorter (owner, 2026-12-17).
 */
export interface PosterProps {
  poster: PosterRef | null;
  title: string;
  set?: PosterSet;
  sizes?: string;
  priority?: boolean;
  /** Load at once without raising priority (posters in the first row). */
  eager?: boolean;
  className?: string;
  /** The placeholder is the movie's name set large, not "No poster" (Coming soon, M34). */
  titled?: boolean;
  /** A flag lies on the poster's corner: the `titled` placeholder leaves its icon out. */
  flagged?: boolean;
}

const RATIO = 1.5; // a poster's usual height/width when the stored size is unknown

export function Poster({
  poster,
  title,
  set = "list",
  sizes = "(min-width: 640px) 185px, 45vw",
  priority = false,
  eager = false,
  className,
  titled = false,
  flagged = false,
}: PosterProps) {
  const msg = useMessages();
  const [failed, setFailed] = useState(false);
  // An image that failed before React hydrated fired its error event with no handler
  // attached (the server sent the <img>, the browser tried it first). On mount, a finished
  // load with no pixels means exactly that: show the placeholder.
  const checkEarlyFailure = useCallback((img: HTMLImageElement | null) => {
    if (img?.complete && img.naturalWidth === 0) setFailed(true);
  }, []);
  const sources = poster && !failed ? posterSources(poster.key, set) : null;
  const width = poster?.width ?? 342;
  const height = poster?.height ?? Math.round(width * RATIO);
  const common = {
    width,
    height,
    className:
      `aspect-[2/3] h-auto w-full rounded-md bg-surface object-cover ${className ?? ""}`.trim(),
  };
  if (sources === null) {
    const icon = (
      <svg
        aria-hidden="true"
        viewBox="0 0 48 44"
        className="w-1/3 max-w-14"
        fill="none"
        stroke="currentColor"
        strokeWidth="3"
        strokeLinejoin="round"
      >
        <rect x="4" y="14" width="40" height="28" rx="4" />
        <path d="M16 14 11 4M32 14l5-10" />
      </svg>
    );
    if (titled)
      return (
        <div
          role="img"
          aria-label={fill(msg.card.noPosterFor, { title })}
          data-placeholder=""
          className={`poster-titled ${className ?? ""}`.trim()}
        >
          {flagged ? null : icon}
          <span dir="auto">{title}</span>
        </div>
      );
    return (
      <div
        role="img"
        aria-label={fill(msg.card.noPosterFor, { title })}
        data-placeholder=""
        // A class, not `style`: the CSP (style-src 'self') blocks a server-rendered style
        // attribute, and the placeholder then lost its poster shape (audit F-017).
        className={`flex aspect-[2/3] w-full flex-col items-center justify-center gap-2 rounded-md bg-foreground/8 text-muted ${className ?? ""}`.trim()}
      >
        {icon}
        <span className="text-xs">{msg.card.noPoster}</span>
      </div>
    );
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- plan §11.3: never next/image
    <img
      {...common}
      src={sources.src}
      srcSet={sources.srcSet}
      sizes={sizes}
      alt={fill(msg.card.poster, { title })}
      loading={priority || eager ? "eager" : "lazy"}
      decoding="async"
      fetchPriority={priority ? "high" : undefined}
      ref={checkEarlyFailure}
      onError={() => setFailed(true)}
    />
  );
}
