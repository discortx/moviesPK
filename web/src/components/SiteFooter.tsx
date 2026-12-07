import Link from "next/link";
import { TmdbLogo } from "./TmdbLogo";

/**
 * Site footer (plan P3-04, §11.3.5): TMDB attribution (logo and notice) and the links to
 * /about, /privacy and /status. The notice wording is TMDB's required one.
 */
export const TMDB_NOTICE =
  "This product uses the TMDB API but is not endorsed or certified by TMDB.";

export function SiteFooter() {
  return (
    <footer className="mt-auto border-t border-border bg-surface">
      <div className="mx-auto flex max-w-5xl flex-col gap-3 px-4 py-6 text-sm text-muted sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3">
          <a
            href="https://www.themoviedb.org/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="The Movie Database (TMDB)"
            className="shrink-0"
          >
            <TmdbLogo idSuffix="footer" className="h-3 w-auto" />
          </a>
          <p>{TMDB_NOTICE}</p>
        </div>
        <nav aria-label="Site information">
          <ul className="flex gap-4">
            <li>
              <Link href="/about" className="text-muted no-underline hover:text-foreground">
                About
              </Link>
            </li>
            <li>
              <Link href="/privacy" className="text-muted no-underline hover:text-foreground">
                Privacy
              </Link>
            </li>
            <li>
              <Link href="/status" className="text-muted no-underline hover:text-foreground">
                Status
              </Link>
            </li>
          </ul>
        </nav>
      </div>
    </footer>
  );
}
