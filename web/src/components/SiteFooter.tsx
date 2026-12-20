import Link from "next/link";
import { CITIES } from "../lib/cities";
import { CONTACT_EMAIL, SITE_NAME } from "../lib/site";
import { TmdbLogo } from "./TmdbLogo";
import WadiFooterStrip from "./wadi/WadiFooterStrip";

/**
 * Site footer (design.md §0.6): three quiet lines, no collapsible groups.
 * - The cities, as plain links: the city menu is a button list, so these are the crawlable
 *   links to the city pages.
 * - About, Privacy, Status and Contact: their only place (the nav has no More menu).
 * - The TMDB logo and the notice TMDB's API terms (§3) require, naming the site; the logo
 *   stays smaller than the site's name.
 * The nav's own links are not repeated, and neither is the booking reminder: it is said once,
 * beside the showtimes.
 *
 * Last comes the shared Wadi network strip (rulebook legs/wadi-footer, GR-UI-7): "Cinema ki
 * Wadi" behind the ridge, with the credits line. Nothing may sit below it. Its art is
 * public/wadi/mark.svg, rebuilt with `npm run brand:mark`.
 */
export const TMDB_NOTICE = `${SITE_NAME} uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.`;

const SITE_LINKS = [
  { href: "/about", text: "About" },
  { href: "/privacy", text: "Privacy" },
  { href: "/status", text: "Status" },
];

const LINK = "footer-link text-muted no-underline hover:text-foreground";

export function SiteFooter() {
  return (
    <footer className="mt-16 border-t border-border">
      <div className="mx-auto flex max-w-(--container-max) flex-col gap-4 px-(--page-x) py-8 text-sm">
        <nav aria-label="Cities">
          <ul className="footer-line">
            {CITIES.map((c) => (
              <li key={c.slug}>
                <Link href={`/${c.slug}`} className={LINK}>
                  {c.name}
                </Link>
              </li>
            ))}
          </ul>
        </nav>
        <nav aria-label="Site">
          <ul className="footer-line">
            {SITE_LINKS.map((l) => (
              <li key={l.href}>
                <Link href={l.href} className={LINK}>
                  {l.text}
                </Link>
              </li>
            ))}
            <li>
              <a href={`mailto:${CONTACT_EMAIL}`} className={LINK}>
                Contact
              </a>
            </li>
          </ul>
        </nav>
        <div className="flex items-center gap-3 text-muted">
          <a
            href="https://www.themoviedb.org/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="The Movie Database (TMDB)"
            className="shrink-0"
          >
            <TmdbLogo idSuffix="footer" className="h-3 w-auto" />
          </a>
          <p className="m-0">{TMDB_NOTICE}</p>
        </div>
      </div>
      <WadiFooterStrip
        armName="Cinema ki Wadi"
        siteHost="cinema.wadi.pk"
        madeBy="For Pakistanis by Pakistanis"
        networkUrl="https://wadi.pk"
        networkLabel="WADI.PK"
      />
    </footer>
  );
}
