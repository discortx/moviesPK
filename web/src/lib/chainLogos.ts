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
  chalo: { src: "/logos/chalo.webp", width: 160, height: 78 },
  cinegold: { src: "/logos/cinegold.webp", width: 180, height: 54 },
  cinepax: { src: "/logos/cinepax.webp", width: 429, height: 168 },
  cinestar: { src: "/logos/cinestar.webp", width: 314, height: 98 },
  cue: { src: "/logos/cue.webp", width: 182, height: 87 },
  nueplex: { src: "/logos/nueplex.webp", width: 226, height: 168 },
  universal: { src: "/logos/universal.webp", width: 248, height: 162 },
};

export function chainLogo(chain: string): ChainLogo | null {
  return Object.hasOwn(CHAIN_LOGOS, chain) ? (CHAIN_LOGOS[chain] ?? null) : null;
}

/**
 * The size, in px, to draw a chain's logo at in a ticket (/cinemas): every logo is drawn at the
 * same area, so a wide mark (CineGold, 3.3:1) and a squarish one (The Arena, 1.1:1) weigh the
 * same. The proportions are the file's own; the files are about 3x this size, so they are sharp.
 * Capped so no mark is wider than 117 or taller than 50. Used as the `<img>` width and height
 * attributes: the site's CSP (`style-src 'self'`) refuses inline `style`, and attributes also
 * reserve the box, so nothing shifts as the logos load.
 */
const LOGO_AREA = 3650;
const LOGO_MAX_W = 117;
const LOGO_MAX_H = 50;

export function logoDrawSize(logo: ChainLogo): { width: number; height: number } {
  const ratio = logo.width / logo.height;
  const w = Math.sqrt(LOGO_AREA * ratio);
  const h = w / ratio;
  const k = Math.min(1, LOGO_MAX_W / w, LOGO_MAX_H / h);
  return { width: Math.round(w * k), height: Math.round(h * k) };
}
