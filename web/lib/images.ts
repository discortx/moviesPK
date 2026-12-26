import type { Image } from "./types";

// Posters and backdrops are files on our image server, one file for each width:
// <NEXT_PUBLIC_IMAGE_BASE>/<key>-w342.webp

/** The address of an image, or null when images are turned off. */
function imageUrl(key: string, width: number): string | null {
  const base = process.env.NEXT_PUBLIC_IMAGE_BASE?.trim().replace(/\/+$/, "");
  if (!base || process.env.NEXT_PUBLIC_IMAGES_ENABLED === "false") return null;
  return `${base}/${key}-w${width}.webp`;
}

/** Portrait picture. The widths that exist are 185, 342 and 780. */
export function posterUrl(key: string, width: 185 | 342 | 780): string | null {
  return imageUrl(key, width);
}

/** Wide picture. The widths that exist for every movie are 780 and 1280. */
export function backdropUrl(key: string, width: 780 | 1280 | 1920): string | null {
  return imageUrl(key, width);
}

/** The sharpest file of a wide picture. 1920 exists only when the original was big enough. */
export function bestBackdropUrl({ key, width }: Image): string | null {
  return backdropUrl(key, width > 1280 ? 1920 : 1280);
}

/** The logo of each cinema chain, with its size in pixels. The files are in public/logos. */
export const CHAIN_LOGOS: Record<string, { file: string; width: number; height: number }> = {
  arena: { file: "/logos/arena.webp", width: 183, height: 168 },
  chalo: { file: "/logos/chalo.webp", width: 160, height: 78 },
  cinegold: { file: "/logos/cinegold.webp", width: 180, height: 54 },
  cinepax: { file: "/logos/cinepax.webp", width: 429, height: 168 },
  cinestar: { file: "/logos/cinestar.webp", width: 314, height: 98 },
  cue: { file: "/logos/cue.webp", width: 182, height: 87 },
  nueplex: { file: "/logos/nueplex.webp", width: 226, height: 168 },
  universal: { file: "/logos/universal.webp", width: 248, height: 162 },
};
