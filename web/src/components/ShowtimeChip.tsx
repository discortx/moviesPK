"use client";

import { useMessages } from "../features/locale/LocaleProvider";
import type { Messages } from "../messages/en";
import { fill } from "../messages/format";
import { SEATS_ENABLED } from "../lib/site";
import { formatPktTime, lateNightOf } from "../lib/time";
import type { SeatStatusValue, Showtime } from "../lib/types";

/**
 * One show (design.md §0.6, M12): the PKT time, large and tabular, on the raised fill. Its
 * variant (format and language) is the label over its group of times (`ShowtimeGroups`), not
 * repeated on every chip. A quiet second line holds only what differs per show: the night a
 * show from 00:00 to 04:59 PKT belongs to ("Fri night", Δ10) and the hall, when the data has
 * one (never a blank line).
 *
 * With a `bookingUrl` the whole chip is the link: the cinema's own booking page, in a new tab
 * with `rel="noopener noreferrer"`, with its ↗ always shown (Δ11). Its accessible name says
 * everything, so nothing depends on the label above it or on hover: "7:15 PM, Hall 2, 3D,
 * Urdu, Cinepax Packages Mall, opens the cinema's site in a new tab". It starts with the chip's
 * own words in their order, so saying what is on the chip works by voice (WCAG 2.5.3). Without
 * a `bookingUrl` the chip is plain text: no ↗, no hover, not focusable.
 *
 * Seat status (plan §10.6), only while the site shows it (`SEATS_ENABLED`):
 * - available: a dot before the time; the cinema's seat line carries the legend in words;
 * - filling: an amber dot and "Few seats left" (Δ9);
 * - sold out: a red edge and the words "Sold out", still a link (the cinema's site decides);
 * - unknown: nothing at all. Never shown or styled as sold out.
 */
const DOT: Partial<Record<SeatStatusValue, string>> = {
  available: "bg-status-available",
  filling: "bg-status-filling",
};

/** The show's format and language, when known: ["3D", "Urdu"]. */
export function variantParts(show: Pick<Showtime, "format" | "language">, msg: Messages): string[] {
  const format = show.format && show.format !== "other" ? show.format : null;
  const language =
    show.language && show.language !== "other"
      ? (msg.languages[show.language] ?? show.language)
      : null;
  return [format, language].filter((p): p is string => p !== null);
}

export function ShowtimeChip({
  show,
  cinemaName,
  seatsShown = SEATS_ENABLED,
}: {
  show: Showtime;
  /** The cinema, for the accessible name. */
  cinemaName: string;
  /** Whether the site shows seat status; tests and the tokens page set it. */
  seatsShown?: boolean;
}) {
  const msg = useMessages();
  const spoken: Record<SeatStatusValue, string | null> = {
    available: msg.chip.available,
    filling: msg.chip.fillingLabel,
    sold_out: msg.chip.soldOutLabel,
    unknown: null,
  };
  const time = formatPktTime(show.startsAt);
  const status: SeatStatusValue = seatsShown ? show.seats.status : "unknown";
  const nightDay = lateNightOf(show.startsAt, msg);
  const night = nightDay ? fill(msg.chip.night, { day: nightDay }) : null;
  const hall = show.hall?.trim() || null;
  const second = [night, hall].filter((d): d is string => d !== null);
  const soldOut = status === "sold_out";
  const dot = DOT[status];
  const label = [
    time,
    night,
    hall,
    spoken[status],
    ...variantParts(show, msg),
    cinemaName,
    msg.chip.opens,
  ]
    .filter(Boolean)
    .join(msg.listComma);

  const body = (
    <>
      <span className="time-chip-time">
        {dot ? <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${dot}`} /> : null}
        <bdi>{time}</bdi>
        {status === "available" ? (
          <span className="sr-only">{`${msg.listComma}${msg.chip.available}`}</span>
        ) : null}
      </span>{" "}
      {second.length > 0 ? <span className="text-xs text-muted">{second.join(" · ")}</span> : null}{" "}
      {soldOut ? (
        <span className="text-xs font-medium text-status-soldout">{msg.chip.soldOutLabel}</span>
      ) : status === "filling" ? (
        <span className="text-xs font-medium text-status-filling">{msg.chip.fillingLabel}</span>
      ) : null}
    </>
  );
  const shape = `time-chip ${soldOut ? "time-chip-soldout" : ""}`;
  return (
    <li className="flex" data-showtime-id={show.id}>
      {show.bookingUrl ? (
        <a
          href={show.bookingUrl}
          onClick={(event) => {
            if (!(Date.parse(show.startsAt) > Date.now())) event.preventDefault();
          }}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={label}
          className={shape}
        >
          {body}
          <span aria-hidden="true" className="time-chip-arrow">
            ↗
          </span>
        </a>
      ) : (
        <span className={`${shape} time-chip-static`}>{body}</span>
      )}
    </li>
  );
}
