"use client";

import { useEffect, useRef, useState } from "react";
import { hasSharpBackdrop } from "../features/movies/hero";
import { backdropSources, posterSources, type BackdropRef, type PosterRef } from "../lib/images";

/**
 * The picture behind the movie page's header (figma-redesign-plan.md, PR 4 follow-up):
 * - the TMDB backdrop, when it is sharp enough for a full-width header (the city hero's rule,
 *   `HERO_BACKDROP_MIN_WIDTH`). It is then the page's largest image, so it is the one with
 *   high priority, and the poster only loads eagerly;
 * - otherwise a blurred copy of the poster. That copy has the poster's own srcset and sizes,
 *   so the browser fetches the same file (no extra request);
 * - if the backdrop fails, nothing: the header keeps its plain surface.
 */
export function DetailBackdrop({
  backdrop,
  poster,
  posterSizes,
}: {
  backdrop?: BackdropRef;
  poster?: PosterRef;
  /** The header poster's `sizes`, so the blurred copy picks the same file. */
  posterSizes: string;
}) {
  const [failed, setFailed] = useState(false);
  const img = useRef<HTMLImageElement>(null);
  // An error before hydration fires no React event: check once on mount.
  useEffect(() => {
    const el = img.current;
    if (el?.complete && el.naturalWidth === 0 && el.currentSrc) setFailed(true);
  }, []);

  const wide = hasSharpBackdrop(backdrop) ? backdropSources(backdrop) : null;
  // A failed backdrop leaves the header's plain surface. Not the blurred poster: when the
  // image host is failing, that would ask again for a poster that already failed.
  if (wide && failed) return null;
  if (wide)
    return (
      // eslint-disable-next-line @next/next/no-img-element -- plan §11.3: never next/image
      <img
        ref={img}
        src={wide.src}
        srcSet={wide.srcSet}
        sizes="100vw"
        alt=""
        loading="eager"
        fetchPriority="high"
        decoding="async"
        onError={() => setFailed(true)}
        className="detail-backdrop"
      />
    );
  const blurred = poster ? posterSources(poster.key, "hero") : null;
  if (!blurred) return null;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- the poster's file, blurred
    <img
      src={blurred.src}
      srcSet={blurred.srcSet}
      sizes={posterSizes}
      alt=""
      decoding="async"
      className="detail-ambience"
    />
  );
}
