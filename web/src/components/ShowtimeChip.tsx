import { LANGUAGE_NAMES } from "../features/movies/filters";
import { formatPktTime } from "../lib/time";
import type { SeatStatusValue, Showtime } from "../lib/types";

/**
 * One show (plan P3-07, §9.3; ui.md §4.2): the PKT time, then format (when not 2D), language
 * and hall on a quiet second line, and the booking link, which opens the cinema's own page in
 * a new tab with `rel="noopener noreferrer"`.
 *
 * Seat status (plan §10.6) stays on the chip without widening it:
 * - available: a dot before the time; the cinema's seat line carries the legend in words;
 * - filling: an amber dot and "Filling fast" (defined; not produced at launch);
 * - sold out: a red edge and the words "Sold out". Still a link: seat data can be up to an
 *   hour old and the cinema's site is the source of truth;
 * - unknown: nothing at all. Never shown or styled as sold out.
 * The accessible name always states the time, details, status, whose site opens, and that it
 * opens in a new tab, so nothing depends on hover.
 */
const SPOKEN: Record<SeatStatusValue, string | null> = {
  available: "seats available",
  filling: "filling fast",
  sold_out: "sold out",
  unknown: null,
};

const DOT: Partial<Record<SeatStatusValue, string>> = {
  available: "bg-status-available",
  filling: "bg-status-filling",
};

export function ShowtimeChip({ show, bookOn }: { show: Showtime; bookOn: string }) {
  const time = formatPktTime(show.startsAt);
  const status = show.seats.status;
  const details = [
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
      <span className="flex items-center gap-1.5 text-base font-semibold tabular-nums">
        {dot ? <span aria-hidden="true" className={`size-2 shrink-0 rounded-full ${dot}`} /> : null}
        {time}
        {status === "available" ? <span className="sr-only">, seats available</span> : null}
      </span>
      {details.length > 0 ? (
        <span className="text-xs text-muted">{details.join(" · ")}</span>
      ) : null}
      {soldOut ? (
        <span className="text-xs font-medium text-status-soldout">Sold out</span>
      ) : status === "filling" ? (
        <span className="text-xs font-medium text-status-filling">Filling fast</span>
      ) : null}
    </>
  );
  const shape = `group relative flex min-h-11 min-w-24 flex-col justify-center rounded-md border px-3 py-2 ${
    soldOut ? "border-status-soldout" : "border-control"
  }`;
  return (
    <li className="flex">
      {show.bookingUrl ? (
        <a
          href={show.bookingUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={label}
          className={`${shape} text-foreground no-underline hover:border-foreground hover:bg-foreground/5 active:scale-[0.98] motion-reduce:active:scale-100`}
        >
          {body}
          <span
            aria-hidden="true"
            className="absolute top-1 right-1.5 text-xs leading-none text-muted opacity-0 transition-opacity group-hover:opacity-100 group-focus-visible:opacity-100"
          >
            ↗
          </span>
        </a>
      ) : (
        <span className={shape}>{body}</span>
      )}
    </li>
  );
}
