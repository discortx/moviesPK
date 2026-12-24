"use client";

import { useMessages } from "../features/locale/LocaleProvider";
import { fill } from "../messages/format";
import { SEATS_ENABLED } from "../lib/site";
import { formatPktTime } from "../lib/time";
import type { Showtime } from "../lib/types";

/**
 * One seat line per cinema (or per cinema page), instead of a badge on every chip (ui.md §4.2):
 * - a cinema without seat data, or whose shows are all `unknown`: "Seat status not available";
 * - otherwise the legend for the chips' dot ("Seats available", only when a show has seats)
 *   and when the seat data was read: "Seat info as of 1:00 PM PKT" (the newest `asOf`).
 * `unknown` is never counted or shown as sold out (plan §10.6).
 *
 * While the site shows no seat status (`SEATS_ENABLED` off), there is no line at all.
 */
export function SeatLine({
  seatsEnabled,
  showtimes,
  shown = SEATS_ENABLED,
}: {
  seatsEnabled: boolean;
  showtimes: readonly Showtime[];
  /** Whether the site shows seat status; tests and the tokens page set it. */
  shown?: boolean;
}) {
  const msg = useMessages();
  if (!shown) return null;
  const known = seatsEnabled ? showtimes.filter((s) => s.seats.status !== "unknown") : [];
  if (known.length === 0) {
    return <p className="text-sm text-muted">{msg.seats.none}</p>;
  }
  const asOf = known
    .map((s) => s.seats.asOf)
    .filter((a): a is string => typeof a === "string")
    .sort()
    .at(-1);
  const anyAvailable = known.some((s) => s.seats.status === "available");
  return (
    <p className="flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-muted">
      {anyAvailable ? (
        <span className="inline-flex items-center gap-1.5 text-foreground">
          <span aria-hidden="true" className="size-2 rounded-full bg-status-available" />
          {msg.seats.available}
        </span>
      ) : null}
      {asOf ? <span>{fill(msg.seats.info, { time: formatPktTime(asOf) })}</span> : null}
    </p>
  );
}
