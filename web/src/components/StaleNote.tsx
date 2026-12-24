"use client";

import { useMessages } from "../features/locale/LocaleProvider";
import { fill } from "../messages/format";
import { useSyncExternalStore } from "react";
import { STALE_AFTER_MS } from "../lib/booking";
import { formatPktDay, formatPktTime, pktDate } from "../lib/time";

/**
 * "Last updated …" for a cinema whose showtimes have not been refreshed for 6 hours
 * (ui.md §5.5). Judged in the browser against the visitor's clock, so a page cached by ISR
 * never carries a stale verdict. With `renderedAt` (the server's clock when it rendered the
 * page, at most an ISR period old), the server HTML already carries the verdict for that
 * moment, so the note is not a late element that delays LCP or shifts the layout; the browser
 * then re-judges with its own clock. Without it, the server shows nothing and the note
 * appears after hydration. `lastScrapedAt` moves only on a successful full scrape.
 */
const MINUTE = 60_000;
const subscribe = () => () => {};
const clientMinute = () => Math.floor(Date.now() / MINUTE);
const noMinute = () => null;

/** "9:10 AM PKT" (or "Mon, 7 Dec, 9:10 AM PKT") when `iso` is over 6 hours old, else null. */
function useStaleSince(iso: string | undefined, renderedAt?: number): string | null {
  const msg = useMessages();
  const minute = useSyncExternalStore(
    subscribe,
    clientMinute,
    renderedAt === undefined ? noMinute : () => Math.floor(renderedAt / MINUTE),
  );
  if (minute === null || !iso) return null;
  const at = Date.parse(iso);
  if (Number.isNaN(at) || minute * MINUTE - at <= STALE_AFTER_MS) return null;
  const sameDay = pktDate(new Date(at)) === pktDate(new Date(minute * MINUTE));
  const time = fill(msg.dates.time, { time: formatPktTime(iso) });
  return sameDay
    ? time
    : fill(msg.dates.dayTime, { day: formatPktDay(pktDate(new Date(at)), msg), time });
}

export function StaleNote({
  lastScrapedAt,
  renderedAt,
}: {
  lastScrapedAt?: string;
  renderedAt?: number;
}) {
  const msg = useMessages();
  const when = useStaleSince(lastScrapedAt, renderedAt);
  if (when === null) return null;
  return (
    <p role="note" className="text-sm text-foreground">
      {fill(msg.stale.note, { when })}
    </p>
  );
}

/**
 * The short flag beside a cinema's name in a list of showtimes (design.md §0.6, M11): its times
 * are over 6 hours old. Judged in the browser only (the lists are client-rendered anyway).
 */
export function StaleFlag({ lastScrapedAt }: { lastScrapedAt?: string }) {
  const msg = useMessages();
  const when = useStaleSince(lastScrapedAt);
  if (when === null) return null;
  return (
    <span className="stale-flag" title={fill(msg.stale.title, { when })}>
      {" "}
      {msg.stale.flag}
      <span className="sr-only"> {fill(msg.stale.flagMore, { when })}</span>
    </span>
  );
}

/**
 * The city page's warning bar (ui.md §3.11): every cinema in the city is over 6 hours old
 * (`dataAsOf` is the newest one), so the whole page may be out of date.
 */
export function DataAgeBar({ dataAsOf, renderedAt }: { dataAsOf?: string; renderedAt?: number }) {
  const msg = useMessages();
  const when = useStaleSince(dataAsOf, renderedAt);
  if (when === null) return null;
  return (
    <p
      role="note"
      className="rounded-md border border-status-filling/60 bg-seat-filling-bg px-4 py-3 text-sm text-seat-filling-fg"
    >
      {fill(msg.stale.bar, { when })}
    </p>
  );
}
