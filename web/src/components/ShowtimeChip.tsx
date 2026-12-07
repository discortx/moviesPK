import { LANGUAGE_NAMES } from "../features/movies/filters";
import { formatPktTime } from "../lib/time";
import type { Showtime } from "../lib/types";
import { SeatBadge } from "./SeatBadge";

/**
 * One show (plan P3-07, §9.3): PKT time, format (when not 2D), language, hall, the seat
 * badge (text + "as of"; nothing for `unknown`) and the booking link, which opens the
 * cinema's own page in a new tab with `rel="noopener noreferrer"`.
 */
export function ShowtimeChip({ show }: { show: Showtime }) {
  const time = formatPktTime(show.startsAt);
  const details = [
    show.format !== "2D" ? show.format : null,
    show.language !== "other" ? (LANGUAGE_NAMES[show.language] ?? show.language) : null,
    show.hall ?? null,
  ].filter((d): d is string => d !== null);
  const body = (
    <>
      <span className="text-base font-semibold">{time}</span>
      {details.length > 0 ? (
        <span className="text-xs text-muted">{details.join(" · ")}</span>
      ) : null}
    </>
  );
  return (
    <li className="flex flex-col items-start gap-1">
      {show.bookingUrl ? (
        <a
          href={show.bookingUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Book ${time}${details.length ? `, ${details.join(", ")}` : ""} (opens the cinema's site)`}
          className="flex min-w-24 flex-col rounded-md border border-control px-3 py-2 text-foreground no-underline hover:border-foreground"
        >
          {body}
        </a>
      ) : (
        <span className="flex min-w-24 flex-col rounded-md border border-control px-3 py-2">
          {body}
        </span>
      )}
      <SeatBadge status={show.seats.status} asOf={show.seats.asOf} />
    </li>
  );
}
