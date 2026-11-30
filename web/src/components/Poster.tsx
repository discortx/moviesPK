"use client";

import { useCallback, useState } from "react";
import { PLACEHOLDER_POSTER, posterSources, type PosterRef, type PosterSet } from "../lib/images";

/**
 * A poster (plan §11.3.4): a plain `<img>` with `srcset`, never `next/image`. Movies without
 * a poster, and every poster while the kill switch is off, show the local placeholder with
 * no image request. A failed load falls back to the placeholder once (`onError`).
 * `priority` is only for the single hero poster on `/movies/[slug]`.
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
}: PosterProps) {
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
    className: `h-auto w-full rounded-md bg-surface ${className ?? ""}`.trim(),
  };
  if (sources === null) {
    // eslint-disable-next-line @next/next/no-img-element -- local placeholder, no request beyond the page's own origin
    return <img {...common} src={PLACEHOLDER_POSTER} alt={`${title} (no poster)`} />;
  }
  return (
    // eslint-disable-next-line @next/next/no-img-element -- plan §11.3: never next/image
    <img
      {...common}
      src={sources.src}
      srcSet={sources.srcSet}
      sizes={sizes}
      alt={`Poster: ${title}`}
      loading={priority || eager ? "eager" : "lazy"}
      decoding="async"
      fetchPriority={priority ? "high" : undefined}
      ref={checkEarlyFailure}
      onError={() => setFailed(true)}
    />
  );
}
