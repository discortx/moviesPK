import type { Metadata } from "next";
import { localeOf, localPath } from "../../../../lib/locale";
import { pagesOf } from "../../../../messages";
import { fill } from "../../../../messages/format";
import { notFound } from "next/navigation";
import { remaining } from "../../../../lib/schedule";
import {
  CinemaShowtimes,
  type CinemaShowtimesPayload,
} from "../../../../components/CinemaShowtimes";
import { JsonLdScript } from "../../../../components/JsonLdScript";
import { CinemaFlight } from "../../../../components/CinemaFlight";
import { StaleNote } from "../../../../components/StaleNote";
import { FRESH, serverGet, serverGetOrNull } from "../../../../lib/api";
import { directionsUrl } from "../../../../lib/maps";
import {
  alternatesOf,
  metaDescription,
  screeningEventsJsonLd,
  theaterJsonLd,
} from "../../../../lib/seo";
import { addDays, later, nowMs, pktDate } from "../../../../lib/time";
import type { Cinema } from "../../../../lib/types";
import { chainLogo } from "../../../../lib/chainLogos";
import { MAIN_ID } from "../../../../lib/site";

/**
 * Cinema page (plan §9.3, P3-08; ui.md §4.4; figma-redesign-plan.md, PR 5): rendered per
 * request, with the times asked for anew for every visitor (`FRESH`). A full-width header with
 * the name, full address, Directions (Google Maps to the cinema), the cinema's website and
 * phone, and a stale note when the times are over 6 hours old (time rule only: ui.md §10, PR 2);
 * then the programme with the day pills (today in the HTML, other days in the browser).
 * Unknown or disabled cinemas are the custom 404.
 */
export const revalidate = 0;
/** The list of cinemas changes rarely, so Next may keep a copy. */
const fetchSeconds = 300;

const PIN =
  "M20 10c0 5-8 11-8 11S4 15 4 10a8 8 0 1 1 16 0ZM12 12.5a2.5 2.5 0 1 0 0-5 2.5 2.5 0 0 0 0 5Z";
const EXTERNAL = "M14 4h6v6M20 4l-9 9M18 13v6H5V6h6";
const PHONE =
  "M22 16.9v3a2 2 0 0 1-2.2 2 19.8 19.8 0 0 1-8.6-3.1 19.5 19.5 0 0 1-6-6A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2Z";

function Icon({ d }: { d: string }) {
  return (
    <svg
      width="16"
      height="16"
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className="shrink-0"
    >
      <path d={d} />
    </svg>
  );
}

/**
 * The cinema, looked up in the list of **enabled** cinemas (`/api/v1/cinemas`), not with
 * `/api/v1/cinemas/:id`. Next's fetch cache stores only 200 responses: once a cinema is
 * disabled, the 404 from `/cinemas/:id` never replaces the cached 200, and the page would
 * keep showing the cinema indefinitely (found in the P4-05 kill-switch drill). The list always
 * answers 200, so a refreshed copy simply no longer contains the cinema → 404 page.
 */
async function loadCinema(id: string): Promise<Cinema> {
  if (!/^[a-z0-9]+(-[a-z0-9]+)*$/.test(id) || id.length > 80) notFound();
  const cinemas = await serverGet<Cinema[]>("cinemas", fetchSeconds);
  const cinema = cinemas.data.find((c) => c.id === id);
  if (!cinema) notFound();
  return cinema;
}

export async function generateMetadata({
  params,
}: PageProps<"/[locale]/cinemas/[id]">): Promise<Metadata> {
  const { id, ...rest } = await params;
  const cinema = await loadCinema(id);
  const locale = localeOf(rest);
  const t = pagesOf(locale).cinema;
  const title = fill(t.title, { cinema: cinema.name });
  const url = localPath(locale, `/cinemas/${cinema.id}`);
  return {
    title,
    description: metaDescription(
      fill(t.description, { cinema: cinema.name, address: cinema.address }),
    ),
    alternates: alternatesOf(locale, `/cinemas/${cinema.id}`),
    openGraph: {
      type: "website",
      title,
      url,
    },
  };
}

export default async function CinemaPage({ params }: PageProps<"/[locale]/cinemas/[id]">) {
  const { id, ...rest } = await params;
  const cinema = await loadCinema(id);
  const t = pagesOf(localeOf(rest)).cinema;
  // After the evening's last show, today's programme is empty
  // (past shows are not listed): the page then opens on tomorrow's.
  const load = (date: string) =>
    serverGetOrNull<CinemaShowtimesPayload>(`cinemas/${cinema.id}/showtimes?date=${date}`, FRESH);
  const date = pktDate();
  const todays = await load(date);
  const tomorrow =
    todays && !remaining(todays.data.movies, nowMs()).length ? await load(addDays(date, 1)) : null;
  const at = nowMs();
  const source = tomorrow?.data.movies.length ? tomorrow : todays;
  const today = source
    ? { ...source, data: { ...source.data, movies: remaining(source.data.movies, at) } }
    : null;
  // The list of cinemas may be an old copy; the programme says when it was read itself.
  const asOf = [todays, tomorrow].reduce(
    (at, day) => later(at, day?.data.cinema?.lastScrapedAt),
    cinema.lastScrapedAt,
  );
  const logo = chainLogo(cinema.chain);
  return (
    <main id={MAIN_ID} tabIndex={-1} className="flex w-full flex-col pb-8">
      <JsonLdScript
        data={[theaterJsonLd(cinema), ...screeningEventsJsonLd(cinema, today?.data.movies ?? [])]}
      />
      {/* The cinema header (owner, 2026-12-19): a ticket, like the cinema's card it grew from:
          the logo, the name and the address, and on the stub Directions, the website and the
          phone. */}
      <CinemaFlight id={cinema.id} part="body">
        <header className="ticket cinema-hero" data-actions={cinema.phone ? 3 : 2}>
          <CinemaFlight id={cinema.id} part="surface">
            <span className="ticket-shape" aria-hidden="true" />
          </CinemaFlight>
          <div className="ticket-main cinema-hero-copy">
            {logo ? (
              // The chain's logo (lib/chainLogos.ts): decorative, the name below says the chain. The
              // logo and the name are where the cinema's card flew to (CinemaFlight.tsx).
              <CinemaFlight id={cinema.id} part="logo">
                {/* eslint-disable-next-line @next/next/no-img-element -- a small static file, no next/image */}
                <img
                  src={logo.src}
                  width={logo.width}
                  height={logo.height}
                  alt=""
                  decoding="async"
                  className="cinema-logo"
                />
              </CinemaFlight>
            ) : null}
            <CinemaFlight id={cinema.id} part="name">
              <h1 className="detail-title">
                <bdi>{cinema.name}</bdi>
              </h1>
            </CinemaFlight>
            <p className="cinema-hero-address">
              <Icon d={PIN} />
              <bdi>{cinema.address}</bdi>
            </p>
            {/* No "Showtimes as of" line (owner, 2026-12-16): the stale note still shows when
                this cinema's times are over 6 hours old. */}
            <StaleNote lastScrapedAt={asOf} renderedAt={nowMs()} />
          </div>
          <div className="ticket-stub">
            <ul className="cinema-hero-actions">
              <li>
                <a
                  href={directionsUrl(cinema)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-primary"
                >
                  {t.directions}
                  <Icon d={EXTERNAL} />
                </a>
              </li>
              <li>
                <a
                  href={cinema.websiteUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="btn btn-ghost"
                >
                  {t.website}
                  <Icon d={EXTERNAL} />
                </a>
              </li>
              {cinema.phone ? (
                <li>
                  <a href={`tel:${cinema.phone.replace(/[^\d+]/g, "")}`} className="btn btn-ghost">
                    <Icon d={PHONE} />
                    <bdi dir="ltr">{cinema.phone}</bdi>
                  </a>
                </li>
              ) : null}
            </ul>
          </div>
        </header>
      </CinemaFlight>

      <div className="detail-body mx-auto flex w-full max-w-(--container-max) flex-col gap-12 px-(--page-x)">
        <CinemaShowtimes cinema={cinema} today={today} renderedAt={at} />
      </div>
    </main>
  );
}
