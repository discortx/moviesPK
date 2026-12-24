"use client";

import { useMessages } from "../features/locale/LocaleProvider";
import { fill, plural } from "../messages/format";
import { Link } from "./LocaleLink";
import { chainLogo, logoDrawSize } from "../lib/chainLogos";
import { CinemaFlight } from "./CinemaFlight";
import { DistanceLabel } from "./DistanceLabel";

/**
 * One cinema as a ticket, on /cinemas and in the home page's Cinemas row. The look is `.ticket*` in globals.css: `.ticket-shape` is the card (its
 * border, fill and the two notches cut into it), the main part and the stub sit on top of it.
 * A screen reader gets one sentence for the count ("2 movies · today"); the large numeral and its
 * label beside it are the same thing drawn for the eye. `movies` is null while the day's list
 * has not loaded, and then the stub shows only the action.
 */
export function Ticket({
  id,
  href,
  chain,
  heading: Heading,
  name,
  area,
  city,
  km,
  movies,
  dayLabel,
}: {
  id: string;
  href: string;
  chain: string;
  heading: "h2" | "h3";
  name: string;
  area: string;
  /** The city's name in the page's language, when the list has more than one. */
  city?: string | null;
  km: number | null;
  movies: number | null;
  dayLabel: string;
}) {
  const msg = useMessages();
  const logo = chainLogo(chain);
  const size = logo ? logoDrawSize(logo) : null;
  return (
    <CinemaFlight id={id} part="body">
      <Link href={href} className="ticket">
        <CinemaFlight id={id} part="surface">
          <span className="ticket-shape" aria-hidden="true" />
        </CinemaFlight>
        <span className="ticket-main">
          <span className="ticket-logo">
            {logo && size ? (
              // The chain's logo (lib/chainLogos.ts): decorative, the name says the chain. It and the
              // name fly into the cinema page's header (CinemaFlight.tsx).
              <CinemaFlight id={id} part="logo">
                {/* eslint-disable-next-line @next/next/no-img-element -- a small static file, no next/image */}
                <img
                  src={logo.src}
                  width={size.width}
                  height={size.height}
                  alt=""
                  loading="lazy"
                  decoding="async"
                />
              </CinemaFlight>
            ) : (
              <svg
                width="34"
                height="34"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.4"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M6 22V4a2 2 0 0 1 2-2h8a2 2 0 0 1 2 2v18M6 12H4a2 2 0 0 0-2 2v6a2 2 0 0 0 2 2h2M18 9h2a2 2 0 0 1 2 2v9a2 2 0 0 1-2 2h-2M10 6h4M10 10h4M10 14h4M10 18h4" />
              </svg>
            )}
          </span>
          <CinemaFlight id={id} part="name">
            <Heading className="ticket-name">
              <bdi>{name}</bdi>
            </Heading>
          </CinemaFlight>
          <span className="ticket-place">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M20 10c0 6-8 12-8 12S4 16 4 10a8 8 0 0 1 16 0Z" />
              <circle cx="12" cy="10" r="3" />
            </svg>
            <span>
              <bdi>{area}</bdi>
              {city ? ` · ${city}` : null}
            </span>
          </span>
          {km !== null ? <DistanceLabel km={km} /> : null}
        </span>
        <span className="ticket-stub">
          {movies === null ? null : (
            <span className="ticket-count">
              <span className="sr-only">
                {movies === 0
                  ? fill(msg.ticket.none, { when: dayLabel })
                  : plural(msg.ticket.count, movies, { when: dayLabel })}
              </span>
              <span
                className="ticket-num"
                data-none={movies === 0 ? "" : undefined}
                aria-hidden="true"
              >
                {movies === 0 ? "–" : movies}
              </span>
              <span className="ticket-label" aria-hidden="true">
                {movies === 0
                  ? fill(msg.ticket.noneLabel, { when: dayLabel })
                  : plural(msg.ticket.label, movies, { when: dayLabel })}
              </span>
            </span>
          )}
          <span className="ticket-go">
            {msg.ticket.go}
            <svg
              className="flip-rtl"
              width="16"
              height="16"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              aria-hidden="true"
            >
              <path d="M5 12h14M13 6l6 6-6 6" />
            </svg>
          </span>
        </span>
      </Link>
    </CinemaFlight>
  );
}
