import type { Metadata } from "next";
import Link from "next/link";
import { TMDB_NOTICE } from "../../components/SiteFooter";
import { TmdbLogo } from "../../components/TmdbLogo";
import { serverGetOrNull } from "../../lib/api";
import { CITIES } from "../../lib/cities";
import { imageBase } from "../../lib/images";
import { CONTACT_EMAIL, SITE_NAME } from "../../lib/site";
import type { Cinema } from "../../lib/types";

/**
 * `/about` (plan §9.3, P3-11; OD8 "contact and data removal"; ui.md §4.8): ISR 3600 s, for
 * the list of cities and cinemas covered (without it, the rest of the page still renders).
 * The image base is read from configuration through lib/images (no host is written here).
 */
export const revalidate = 3600;

export const metadata: Metadata = {
  title: `About ${SITE_NAME}`,
  description: `Where ${SITE_NAME}'s showtimes come from, how to use its data, and how to contact us.`,
  alternates: { canonical: "/about" },
};

export default async function AboutPage() {
  const base = imageBase();
  const cinemas = (await serverGetOrNull<Cinema[]>("cinemas", revalidate))?.data ?? null;
  const covered = CITIES.map((city) => ({
    city,
    cinemas: (cinemas ?? []).filter((c) => c.city === city.slug),
  })).filter((g) => g.cinemas.length > 0);
  return (
    <main className="mx-auto flex w-full max-w-3xl flex-col gap-8 px-4 py-8">
      <h1 className="text-2xl font-semibold sm:text-4xl">About {SITE_NAME}</h1>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">What this is</h2>
        <p>
          {SITE_NAME} shows what is playing at cinemas in Pakistan, with showtimes, in one place. It
          is a personal, non-commercial project: no ads, no tracking, no ticket sales.
        </p>
      </section>

      {covered.length > 0 ? (
        <section className="flex flex-col gap-3" aria-labelledby="covered">
          <h2 id="covered" className="text-lg font-semibold">
            Cities and cinemas covered
          </h2>
          <ul className="grid gap-4 sm:grid-cols-2">
            {covered.map(({ city, cinemas: list }) => (
              <li key={city.slug} className="flex flex-col gap-1">
                <Link href={`/${city.slug}`} className="font-semibold">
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

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Where the showtimes come from</h2>
        <ul className="flex list-disc flex-col gap-1 pl-5">
          <li>
            From each cinema&apos;s own public website, refreshed several times a day, slowly, and
            only where the site&apos;s <code>robots.txt</code> allows it. A site that refuses us is
            never worked around; that cinema is left out.
          </li>
          <li>
            Times can change at short notice. Always check the cinema&apos;s booking page before you
            go; each showtime links to it.
          </li>
          <li>
            Seat availability is shown only where a cinema publishes it on a public page we can
            read. Many cinemas show seats only once you start booking, so you will often see
            &ldquo;Seat status not available&rdquo;. The cinema&apos;s own site is always the source
            of truth.
          </li>
          <li>
            How fresh each cinema&apos;s data is: <Link href="/status">status page</Link>.
          </li>
        </ul>
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Movie information and posters</h2>
        <p>
          Titles, synopses, genres and posters come from{" "}
          <a href="https://www.themoviedb.org/" target="_blank" rel="noopener noreferrer">
            The Movie Database (TMDB)
          </a>
          . {TMDB_NOTICE}
        </p>
        <TmdbLogo idSuffix="about" className="h-5 w-auto self-start" />
      </section>

      <section className="flex flex-col gap-2">
        <h2 className="text-lg font-semibold">Using the data</h2>
        <p>
          The read-only API is at <code>/api/v1</code> (for example{" "}
          <code>/api/v1/movies?city=lahore</code>). It returns poster <em>keys</em>; build an image
          URL as <code>&lt;image base&gt;/&lt;key&gt;-w&lt;width&gt;.webp</code> with a width of
          185, 342 or 780.
        </p>
        <p>
          Image base: <code>{base ?? "not configured"}</code>
        </p>
        <p className="text-sm text-muted">
          Please cache responses and keep request rates low; the service runs on free tiers.
        </p>
      </section>

      <section className="flex flex-col gap-2" id="contact">
        <h2 className="text-lg font-semibold">Contact and data removal</h2>
        <p>
          Questions, corrections, or a cinema that wants its listings removed: email{" "}
          <a href={`mailto:${CONTACT_EMAIL}`}>{CONTACT_EMAIL}</a>. Removal requests are acted on
          promptly and confirmed by reply.
        </p>
        <p>
          <Link href="/privacy">Privacy</Link>
        </p>
      </section>
    </main>
  );
}
