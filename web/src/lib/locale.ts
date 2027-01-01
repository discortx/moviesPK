import { CITIES } from "./cities";

/**
 * The site's two languages (design.md §0.6, M26). English pages keep their plain addresses
 * (`/movies`); Urdu pages have the same address after `/ur` (`/ur/movies`). Inside the app both
 * live under `app/[locale]`; `next.config.ts` maps the plain addresses to `/en/…`, an address
 * no visitor sees.
 */
export const LOCALES = ["en", "ur"] as const;
export type Locale = (typeof LOCALES)[number];

export const isLocale = (value: string | undefined): value is Locale =>
  LOCALES.some((l) => l === value);

/** The language of a page's `params`; English when a caller passes none. */
export const localeOf = (params: { locale?: string }): Locale =>
  params.locale === "ur" ? "ur" : "en";

/** `<html lang dir>` for each language. */
export const HTML_LANG = {
  en: { lang: "en", dir: "ltr" },
  ur: { lang: "ur-PK", dir: "rtl" },
} as const satisfies Record<Locale, { lang: string; dir: "ltr" | "rtl" }>;

/**
 * Whether the public site has its Urdu pages (the owner approved the wording on 2026-12-24).
 * False takes them all back: `/ur` is a 404, and the switch, the search engines' links between
 * the languages and the sitemap's Urdu entries are gone.
 */
export const URDU_LIVE: boolean = true;

/** Remembers the language chosen with the switch (components/LanguageScript.tsx). */
export const LANGUAGE_COOKIE = "wadi_lang";

/** Server and build only: reads the environment. */
export function urduEnabled(): boolean {
  return URDU_LIVE || process.env.MOVIESPK_E2E === "1" || process.env.VERCEL_ENV === "preview";
}

/** An address split into its language and the plain (English) address. */
export function splitLocale(pathname: string): { locale: Locale; path: string } {
  const prefix = /^\/(en|ur)(?=\/|$)/i.exec(pathname);
  if (!prefix) return { locale: "en", path: pathname };
  return {
    locale: prefix[1]!.toLowerCase() === "ur" ? "ur" : "en",
    path: pathname.slice(prefix[0].length) || "/",
  };
}

/** A plain site address in the given language; anything else (`#a`, `https:`, `//x`) unchanged. */
export function localPath(locale: Locale, href: string): string {
  if (!/^\/(?!\/)/.test(href)) return href;
  const end = href.search(/[?#]/);
  const pathname = end < 0 ? href : href.slice(0, end);
  const rest = end < 0 ? "" : href.slice(end);
  const { path } = splitLocale(pathname);
  if (locale === "en") return path + rest;
  return (path === "/" ? "/ur" : `/ur${path}`) + rest;
}

/** The page that answers every address the site does not have (404), one per language. */
export const MISSING = "missing";

/** The pages with a fixed address, as `next.config.ts` maps them. */
const FIXED_PAGES = [
  "movies",
  "coming-soon",
  "cinemas",
  "search",
  "about",
  "privacy",
  "terms",
  "status",
];

/**
 * The home address's own rewrite, which must run before the others (`beforeFiles`). For a link's
 * background request Vercel renames `/` to `/index…` before the ordinary rewrites, so among them
 * it missed the home page, ended as a 404 and made every step to Home a full page load.
 */
export const HOME_REWRITE = { source: "/", destination: "/en" };

/**
 * The other rewrites from public addresses to `app/[locale]`. Every known address goes to its page
 * and everything else to that language's 404 page, which is static: a made-up address never
 * becomes a cached page of its own. Next matches sources without regard to case, so the
 * address is passed on as typed and `/LAHORE` still ends as a 404.
 */
export function localeRewrites(urdu: boolean): { source: string; destination: string }[] {
  const one = `:page(${[...FIXED_PAGES, ...CITIES.map((c) => c.slug)].join("|")})`;
  const known = [`/${one}`, "/:list(movies|cinemas)/:id", "/:e2e(e2e)/:fixture"];
  const to = (source: string) => source.replace(/\([^)]*\)/g, "");
  return [
    // The home pages stay as they are: without these the last line would take them.
    { source: "/en", destination: "/en" },
    ...(urdu
      ? [
          { source: "/ur", destination: "/ur" },
          ...known.map((s) => ({ source: `/ur${s}`, destination: `/ur${to(s)}` })),
          { source: "/ur/:rest*", destination: `/ur/${MISSING}` },
        ]
      : []),
    ...known.map((s) => ({ source: s, destination: `/en${to(s)}` })),
    { source: "/:rest((?!api/|_next/).*)", destination: `/en/${MISSING}` },
  ];
}
