/**
 * Poster URLs (plan §11.3.4). The ONLY file that reads the image base: no other source
 * file contains the Worker host (a unit test checks this).
 *
 * - `NEXT_PUBLIC_IMAGE_BASE` = `https://<worker host>/img` (environment configuration).
 * - `posterUrl(key, w)` = `<base>/<key>-w<w>.webp`, w ∈ {185, 342, 780}.
 * - Kill switch `NEXT_PUBLIC_IMAGES_ENABLED=false`: no poster URL is ever produced, so no
 *   image request is made; every poster shows the local placeholder.
 *
 * `NEXT_PUBLIC_*` values are inlined at build time, so they are read with their literal
 * names below (a computed `process.env[name]` would not be inlined).
 */

export const POSTER_WIDTHS = [185, 342, 780] as const;
export type PosterWidth = (typeof POSTER_WIDTHS)[number];

export interface PosterRef {
  key: string;
  width: number;
  height: number;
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
