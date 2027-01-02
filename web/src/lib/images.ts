/**
 * Poster and backdrop URLs (plan §11.3.4). The ONLY file that reads the image base: no other source
 * file contains the Worker host (a unit test checks this).
 *
 * - `NEXT_PUBLIC_IMAGE_BASE` = `https://<worker host>/img` (environment configuration).
 * - `posterUrl(key, w)` = `<base>/<key>-w<w>.webp`, w ∈ {185, 342, 640, 780}.
 * - `backdropSources(backdrop)`: the wide TMDB still for the city hero, w780, w1280 and,
 *   for backdrops stored with it, w1920; plus the w640 phone copy when it exists.
 * - Kill switch `NEXT_PUBLIC_IMAGES_ENABLED=false`: no poster or backdrop URL is ever
 *   produced, so no image request is made; every poster shows the local placeholder.
 *
 * `NEXT_PUBLIC_*` values are inlined at build time, so they are read with their literal
 * names below (a computed `process.env[name]` would not be inlined).
 */

export const POSTER_WIDTHS = [185, 342, 640, 780] as const;
export type PosterWidth = (typeof POSTER_WIDTHS)[number];

export interface PosterRef {
  key: string;
  width: number;
  height: number;
  /** The w640 phone copy exists (absent on images the scraper has not given one yet). */
  phone?: true;
}

/** Width sets per use (the per-page budget in plan §11.3.4: w780 only on the movie hero). */
export const POSTER_SETS = {
  list: [185, 342],
  small: [185],
  /** The city-page hero: w342 only, and its blurred backdrop reuses the same file. */
  feature: [342],
  hero: [342, 780],
} as const satisfies Record<string, readonly PosterWidth[]>;
export type PosterSet = keyof typeof POSTER_SETS;

export function imageBase(): string | null {
  const base = process.env.NEXT_PUBLIC_IMAGE_BASE?.trim().replace(/\/+$/, "");
  return base ? base : null;
}

export function imagesEnabled(): boolean {
  return process.env.NEXT_PUBLIC_IMAGES_ENABLED !== "false" && imageBase() !== null;
}

const KEY = /^movies\/[0-9a-f]{24}\/poster-[0-9a-f]{8}$/;

/**
 * A movie's wide still (API `backdrop`): {key, width, height} of its largest variant. That is
 * w1920, at its actual size (under 1920 when TMDB's original is smaller). Backdrops stored
 * before w1920 existed have only w780 and w1280, and a width of 1280 at most.
 */
export type BackdropRef = PosterRef;

export const BACKDROP_WIDTHS = [640, 780, 1280, 1920] as const;
export type BackdropWidth = (typeof BACKDROP_WIDTHS)[number];

const BACKDROP_KEY = /^movies\/[0-9a-f]{24}\/backdrop-[0-9a-f]{8}$/;

/** The URL of one backdrop variant, or null (kill switch, no base, or a malformed key). */
export function backdropUrl(key: string, width: BackdropWidth): string | null {
  const base = imageBase();
  if (!imagesEnabled() || base === null || !BACKDROP_KEY.test(key)) return null;
  return `${base}/${key}-w${width}.webp`;
}

/**
 * Screens that get the w640 phone copy (audit F-007). A `<picture>` source, not a srcset
 * entry: the browser picks from a srcset by width times pixel density, so a 412px phone at
 * 1.75x still chose w780, and at 3x w1280. The backdrop is the hero's LCP image, and those
 * bytes made it late on mobile.
 */
export const BACKDROP_PHONE_MEDIA = "(max-width: 639px)";

export interface BackdropSources extends PosterSources {
  /** The w640 phone copy, for `BACKDROP_PHONE_MEDIA`; absent until the scraper made one. */
  phone?: string;
}

/**
 * `src` (w1280) and `srcSet` of a backdrop, or null. The srcset has w780 and w1280, plus w1920
 * (described at its stored width) only when the stored width is over 1280: so a backdrop
 * stored before w1920 existed never asks for it, and one from a small original never offers
 * a copy no sharper than w1280. `phone` only when the backdrop says the w640 copy exists.
 */
export function backdropSources(backdrop: BackdropRef): BackdropSources | null {
  const small = backdropUrl(backdrop.key, 780);
  const large = backdropUrl(backdrop.key, 1280);
  const largest = backdropUrl(backdrop.key, 1920);
  if (small === null || large === null || largest === null) return null;
  const srcSet = `${small} 780w, ${large} 1280w`;
  const phone = backdrop.phone === true ? backdropUrl(backdrop.key, 640) : null;
  return {
    src: large,
    srcSet: backdrop.width > 1280 ? `${srcSet}, ${largest} ${backdrop.width}w` : srcSet,
    ...(phone ? { phone } : {}),
  };
}

/** The URL of one variant, or null (kill switch, no base, or a malformed key). */
export function posterUrl(key: string, width: PosterWidth): string | null {
  const base = imageBase();
  if (!imagesEnabled() || base === null || !KEY.test(key)) return null;
  return `${base}/${key}-w${width}.webp`;
}

export interface PosterSources {
  src: string;
  srcSet: string;
}

/** `src` (the set's smallest width ≥ 342, else its largest) and `srcSet`, or null. */
export function posterSources(key: string, set: PosterSet): PosterSources | null {
  const widths: readonly PosterWidth[] = POSTER_SETS[set];
  const parts: string[] = [];
  for (const w of widths) {
    const url = posterUrl(key, w);
    if (url === null) return null;
    parts.push(`${url} ${w}w`);
  }
  const main = widths.find((w) => w >= 342) ?? widths[widths.length - 1];
  const src = main === undefined ? null : posterUrl(key, main);
  return src === null ? null : { src, srcSet: parts.join(", ") };
}

/**
 * The `srcSet` of the home and city hero's poster on a phone (`BACKDROP_PHONE_MEDIA`), or null.
 * The w640 phone copy alone when the poster has one: by width times pixel density every phone
 * would choose w780, over 200 KB for a detailed poster, and this is the page's LCP image.
 */
export function phonePosterSrcSet(poster: PosterRef): string | null {
  if (!poster.phone) return posterSources(poster.key, "hero")?.srcSet ?? null;
  const url = posterUrl(poster.key, 640);
  return url && `${url} 640w`;
}
