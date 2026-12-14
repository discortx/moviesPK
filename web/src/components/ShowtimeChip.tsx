import { LANGUAGE_NAMES } from "../features/movies/filters";
import { SEATS_ENABLED } from "../lib/site";
import { formatPktTime, lateNightOf } from "../lib/time";
import type { SeatStatusValue, Showtime } from "../lib/types";

/**
 * One show (plan P3-07, §9.3; ui.md §4.2): the PKT time, then format (when not 2D), language
 * and hall on a quiet second line, and the booking link, which opens the cinema's own page in
 * a new tab with `rel="noopener noreferrer"`; its ↗ is always shown (design.md Δ11). A show
 * from 00:00 to 04:59 PKT is listed under the next day, so its second line starts with the
 * night it belongs to: "Fri night" (Δ10).
 *
 * Seat status (plan §10.6) stays on the chip without widening it:
 * - available: a dot before the time; the cinema's seat line carries the legend in words;
 * - filling: an amber dot and "Few seats left" (Δ9; defined, not produced at launch);
 * - sold out: a red edge and the words "Sold out". Still a link: seat data can be up to an
 *   hour old and the cinema's site is the source of truth;
 * - unknown: nothing at all. Never shown or styled as sold out.
 * The accessible name always states the time, details, status, whose site opens, and that it
 * opens in a new tab, so nothing depends on hover.
 *
 * While the site shows no seat status (`SEATS_ENABLED` off), every show reads as `unknown`:
 * no dot, no words, nothing in the accessible name.
 */
const SPOKEN: Record<SeatStatusValue, string | null> = {
  available: "seats available",
  filling: "few seats left",
  sold_out: "sold out",
  unknown: null,
};

const DOT: Partial<Record<SeatStatusValue, string>> = {
  available: "bg-status-available",
  filling: "bg-status-filling",
};

export function ShowtimeChip({
  show,
  bookOn,
  seatsShown = SEATS_ENABLED,
}: {
  show: Showtime;
  bookOn: string;
  /** Whether the site shows seat status; tests and the tokens page set it. */
  seatsShown?: boolean;
}) {
  const time = formatPktTime(show.startsAt);
  const status: SeatStatusValue = seatsShown ? show.seats.status : "unknown";
  const night = lateNightOf(show.startsAt);
  const details = [
    night ? `${night} night` : null,
    show.format !== "2D" ? show.format : null,
    show.language !== "other" ? (LANGUAGE_NAMES[show.language] ?? show.language) : null,
    show.hall ?? null,
  ].filter((d): d is string => d !== null);
  const soldOut = status === "sold_out";
  const dot = DOT[status];
  const label = [time, ...details, SPOKEN[status], `book on ${bookOn}, opens in new tab`]
    .filter(Boolean)
    .join(", ");

  const body = (
    <>
      <span className="flex items-center gap-1.5 text-base font-bold tabular-nums">
        {dot ? <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${dot}`} /> : null}
        {time}
        {status === "available" ? <span className="sr-only">, seats available</span> : null}
      </span>{" "}
      {details.length > 0 ? (
        <span className="text-xs text-muted">{details.join(" · ")}</span>
      ) : null}{" "}
      {soldOut ? (
        <span className="text-xs font-medium text-status-soldout">Sold out</span>
      ) : status === "filling" ? (
        <span className="text-xs font-medium text-status-filling">Few seats left</span>
      ) : null}
    </>
  );
  const shape = `time-chip group ${soldOut ? "time-chip-soldout" : ""}`;
  return (
    <li className="flex">
      {show.bookingUrl ? (
        <a
          href={show.bookingUrl}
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
        <span className={shape}>{body}</span>
      )}
    </li>
  );
}
