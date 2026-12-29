import { Link } from "./LocaleLink";
import type { ReactNode } from "react";
import type { Locale } from "../lib/locale";
import { messagesOf, pagesOf } from "../messages";
import { fill } from "../messages/format";
import { CITIES } from "../lib/cities";
import { CONTACT_EMAIL, SITE_NAME } from "../lib/site";
import { InView } from "./InView";
import { LanguageLink } from "./LanguageSwitch";
import { TmdbLogo } from "./TmdbLogo";
import { TomorrowLink } from "./TomorrowLink";
import WadiFooterStrip from "./wadi/WadiFooterStrip";

/**
 * Site footer (design.md §0.6, M22; owner, 2026-12-23): the page's colours inverted, sandstone
 * on olive, laid out like the other Wadi sites' footers.
 * - WADI | the site's name, one line and one sentence about it.
 * - Browse; the cities, as plain links (the city menu is a button list, so these are the
 *   crawlable links to the city pages); About, Privacy, Terms, Status and Contact (their main place).
 * - The TMDB logo and the notice TMDB's API terms (§3) require, naming the site; the logo
 *   stays smaller than the site's name.
 *
 * Last comes the shared Wadi network strip (rulebook legs/wadi-footer, GR-UI-7): "Cinema ki
 * Wadi" behind the ridge, with the credits line. Nothing may sit below it. Its art is
 * public/wadi/mark.svg, rebuilt with `npm run brand:mark`.
 */
export const TMDB_NOTICE = `${SITE_NAME} uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB.`;

const LINK = "footer-link";

function Column({
  title,
  className,
  children,
}: {
  title: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <nav aria-label={title} className={className ? `footer-col ${className}` : "footer-col"}>
      <h2>{title}</h2>
      <ul>{children}</ul>
    </nav>
  );
}

const item = (href: string, text: string) => (
  <li key={href}>
    <Link href={href} className={LINK}>
      {text}
    </Link>
  </li>
);

export function SiteFooter({
  locale = "en",
  languages = false,
}: {
  locale?: Locale;
  /** Whether the site has its Urdu pages. */
  languages?: boolean;
}) {
  const msg = messagesOf(locale);
  const t = pagesOf(locale).footer;
  return (
    <InView as="footer" className="site-footer">
      <div className="footer-in">
        <div className="footer-intro">
          {/* eslint-disable-next-line @next/next/no-img-element -- next/image adds CSP-blocked inline styles */}
          <img
            className="mb-4 h-auto w-32"
            src="/logo-footer-on-dark.webp"
            alt="Wadi"
            width={128}
            height={131}
            loading="lazy"
          />
          <p className="footer-brand" translate="no">
            <a href="https://wadi.pk">WADI</a>
            <span aria-hidden="true" />
            <Link href="/">{SITE_NAME}</Link>
          </p>
          <p className="footer-tag">{t.tag}</p>
          <p className="footer-about">{fill(t.about, { n: CITIES.length })}</p>
        </div>
        <Column title={t.browse}>
          {item("/movies", t.allMovies)}
          {item("/", t.now)}
          {item("/cinemas", t.allCinemas)}
          <li>
            <TomorrowLink className={LINK}>{t.tomorrow}</TomorrowLink>
          </li>
        </Column>
        <Column title={t.cities} className="footer-cities">
          {CITIES.map((c) => item(`/${c.slug}`, msg.cities[c.slug] ?? c.name))}
        </Column>
        <Column title={t.company}>
          {item("/about", t.links.about)}
          {item("/privacy", t.links.privacy)}
          {item("/terms", t.links.terms)}
          {item("/status", t.links.status)}
          <li>
            <a href={`mailto:${CONTACT_EMAIL}`} className={LINK}>
              {t.links.contact}
            </a>
          </li>
          {languages ? (
            <li>
              <LanguageLink className={LINK} />
            </li>
          ) : null}
        </Column>
        <div className="footer-legal">
          <a
            href="https://www.themoviedb.org/"
            target="_blank"
            rel="noopener noreferrer"
            aria-label="The Movie Database (TMDB)"
            className="shrink-0"
          >
            <TmdbLogo idSuffix="footer" className="h-3 w-auto" />
          </a>
          {/* TMDB asks for this sentence as it is, so it stays in English on Urdu pages. */}
          <p className="m-0" lang="en" dir="ltr">
            {TMDB_NOTICE}
          </p>
        </div>
      </div>
      <WadiFooterStrip
        armName="Cinema ki Wadi"
        siteHost="cinema.wadi.pk"
        madeBy={t.madeBy}
        networkUrl="https://wadi.pk"
        networkLabel="WADI.PK"
      />
    </InView>
  );
}
