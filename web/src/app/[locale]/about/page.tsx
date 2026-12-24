import type { Metadata } from "next";
import { Link } from "../../../components/LocaleLink";
import { TMDB_NOTICE } from "../../../components/SiteFooter";
import { PageHeader } from "../../../components/PageHeader";
import { TmdbLogo } from "../../../components/TmdbLogo";
import { serverGetOrNull } from "../../../lib/api";
import { CITIES } from "../../../lib/cities";
import { CONTACT_EMAIL, MAIN_ID, SEATS_ENABLED, SITE_NAME } from "../../../lib/site";
import type { Cinema } from "../../../lib/types";
import { WADI_SITES } from "../../../lib/wadi";

/**
 * `/about` (design.md §E.8 and §0.6, M24; plan §9.3, OD8 "contact and data removal"): ISR
 * 3600 s, for the list of cities and cinemas covered (without it, the rest of the page still
 * renders). The page ends with "More from Wadi" (rulebook GR-UI-8): nothing goes below it.
 */
export const revalidate = 3600;

export const metadata: Metadata = {
  // absolute: the layout template would add " · ${SITE_NAME}" again after the name.
  title: { absolute: `About ${SITE_NAME}` },
  description: `Why ${SITE_NAME} exists, which cinemas in Pakistan it covers, where its showtimes come from, and how to contact us.`,
  alternates: { canonical: "/about" },
};

const STEPS = [
  ["Collect", "We read each cinema's own website several times a day."],
  ["Match", "The same movie at different cinemas goes on one page, with its poster and details."],
  ["Compare", "Pick a city and a day, and see every cinema showing it, up to two weeks ahead."],
  ["Book", "Tap a time to open the cinema's own website, and buy your ticket there."],
] as const;

export default async function AboutPage() {
  const cinemas = (await serverGetOrNull<Cinema[]>("cinemas", revalidate))?.data ?? null;
  const covered = CITIES.map((city) => ({
    city,
    cinemas: (cinemas ?? []).filter((c) => c.city === city.slug),
  })).filter((g) => g.cinemas.length > 0);
  return (
    <main id={MAIN_ID} tabIndex={-1} className="page-shell">
      <PageHeader
        label="About"
        title={`About ${SITE_NAME}`}
        lead={`What is playing at cinemas across Pakistan, with showtimes, in one place. ${SITE_NAME} is free to use: no ads, no tracking, no ticket sales.`}
      />

      <div className="prose-grid">
        <section className="prose-section">
          <h2>Why it exists</h2>
          <p>
            Cinemas in Pakistan list their showtimes on their own separate websites. Finding out
            where a movie is playing tonight can mean opening them one by one.
          </p>
          <p>
            {SITE_NAME} puts them side by side, so you can choose the movie first and then the
            cinema and time that suit you. It is made in Pakistan, for people in Pakistan.
          </p>
        </section>

        <section className="prose-section">
          <h2>How it works</h2>
          <ol className="about-steps">
            {STEPS.map(([name, text]) => (
              <li key={name}>
                <strong>{name}</strong>
                <span>{text}</span>
              </li>
            ))}
          </ol>
        </section>

        {covered.length > 0 ? (
          <section className="prose-section prose-wide" aria-labelledby="covered">
            <h2 id="covered">Cities and cinemas covered</h2>
            <ul className="grid gap-x-8 gap-y-5 sm:grid-cols-2 lg:grid-cols-4">
              {covered.map(({ city, cinemas: list }) => (
                <li key={city.slug} className="flex flex-col gap-1">
                  <Link href={`/${city.slug}`} className="font-semibold text-foreground">
                    {city.name}
                  </Link>
                  <ul className="flex flex-col gap-0.5 text-sm text-muted">
                    {list.map((c) => (
                      <li key={c.id}>
                        <Link href={`/cinemas/${c.id}`} className="text-muted">
                          {c.name}
                        </Link>
                      </li>
                    ))}
                  </ul>
                </li>
              ))}
            </ul>
          </section>
        ) : null}

        <section className="prose-section">
          <h2>Where the showtimes come from</h2>
          <ul className="flex list-disc flex-col gap-1 pl-5">
            <li>
              From each cinema&apos;s own public website, refreshed several times a day, slowly, and
              only where the site&apos;s <code>robots.txt</code> allows it. A site that refuses us
              is never worked around; that cinema is left out.
            </li>
            <li>
              Times can change at short notice. Always check the cinema&apos;s booking page before
              you go; each showtime links to it.
            </li>
            {SEATS_ENABLED ? (
              <li>
                Seat availability is shown only where a cinema publishes it on a public page we can
                read. Many cinemas show seats only once you start booking, so you will often see
                &ldquo;Seat status not available&rdquo;. The cinema&apos;s own site is always the
                source of truth.
              </li>
            ) : null}
            <li>
              How fresh each cinema&apos;s data is: <Link href="/status">status page</Link>.
            </li>
          </ul>
        </section>

        <section className="prose-section">
          <h2>Movie information and posters</h2>
          <p>
            Titles, synopses, genres and posters come from{" "}
            <a href="https://www.themoviedb.org/" target="_blank" rel="noopener noreferrer">
              The Movie Database (TMDB)
            </a>
            . {TMDB_NOTICE}
          </p>
          <TmdbLogo idSuffix="about" className="h-5 w-auto self-start" />
        </section>

        <section className="prose-section prose-wide">
          <h2>Common questions</h2>
          <dl className="about-faq">
            <div>
              <dt>Can I book a ticket here?</dt>
              <dd>
                No. We never sell tickets or take payments. You book and pay on the cinema&apos;s
                own website.
              </dd>
            </div>
            <div>
              <dt>How fresh are the showtimes?</dt>
              <dd>
                They are checked several times a day. If a cinema has not been updated for more than
                six hours, its page says so.
              </dd>
            </div>
            <div>
              <dt>Why is my cinema missing?</dt>
              <dd>
                Its website may not publish showtimes, may not allow them to be read automatically,
                or we may not have added it yet. Email us its name and city.
              </dd>
            </div>
            <div>
              <dt>Something is wrong. How do I report it?</dt>
              <dd>
                Email us the movie, the cinema and the time, and we will check it against the
                cinema&apos;s website. The address is <a href="#contact">below</a>.
              </dd>
            </div>
          </dl>
        </section>

        <section className="prose-section" id="contact">
          <h2>Contact and data removal</h2>
          <p>
            Questions, corrections, or a cinema that wants its listings removed: email{" "}
            <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. Removal requests are acted on
            promptly and confirmed by reply.
          </p>
          <p>
            <Link href="/privacy">Privacy</Link> and <Link href="/terms">Terms of use</Link>
          </p>
        </section>

        <section className="prose-section">
          <h2>Part of Wadi</h2>
          <p>
            {SITE_NAME} is one of the Wadi sites: free, informational websites made for Pakistan, by
            Pakistanis. Each one covers a single subject and aims to be a source you can trust on
            it.
          </p>
        </section>

        <section className="prose-section prose-wide" aria-labelledby="more-from-wadi">
          <h2 id="more-from-wadi">More from Wadi</h2>
          <ul className="wadi-sites">
            {WADI_SITES.map((site) => (
              <li key={site.url}>
                <a href={site.url} translate="no">
                  {site.name}
                </a>
                <p>{site.about}</p>
              </li>
            ))}
          </ul>
        </section>
      </div>
    </main>
  );
}
