/**
 * The cinema chains' logos (owner, 2026-12-16; used with the chains' permission), shown above a
 * cinema's name on its page. Taken from each chain's own website, trimmed and resized to 168px
 * tall (sharp at 3× for the 56px they are drawn at) and served from `public/logos/` with the
 * site's own files, so the image host and its budget are not involved. Every cinema name already
 * says its chain, so the logo is decorative (`alt=""`). A chain not listed here shows no logo.
 */
export interface ChainLogo {
  src: string;
  /** The file's pixel size, for the `<img>` box (no layout shift). */
  width: number;
  height: number;
}

export const CHAIN_LOGOS: Readonly<Record<string, ChainLogo>> = {
  arena: { src: "/logos/arena.webp", width: 183, height: 168 },
  cinegold: { src: "/logos/cinegold.webp", width: 180, height: 54 },
  cinepax: { src: "/logos/cinepax.webp", width: 429, height: 168 },
  cinestar: { src: "/logos/cinestar.webp", width: 314, height: 98 },
  nueplex: { src: "/logos/nueplex.webp", width: 226, height: 168 },
  universal: { src: "/logos/universal.webp", width: 248, height: 162 },
};

export function chainLogo(chain: string): ChainLogo | null {
  return Object.hasOwn(CHAIN_LOGOS, chain) ? (CHAIN_LOGOS[chain] ?? null) : null;
}
