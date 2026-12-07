"use client";

import { useSyncExternalStore } from "react";
import { STALE_AFTER_MS } from "../lib/booking";
import { formatPktDay, formatPktTime, pktDate } from "../lib/time";

/**
 * "Last updated …" for a cinema whose showtimes have not been refreshed for 6 hours
 * (ui.md §5.5). Judged in the browser against the visitor's clock, so a page cached by ISR
 * never carries a stale verdict: the server and the first client render show nothing, then
 * the note appears if it applies. `lastScrapedAt` moves only on a successful full scrape.
 */
const MINUTE = 60_000;
const subscribe = () => () => {};
const clientMinute = () => Math.floor(Date.now() / MINUTE);
const serverMinute = () => null;

export function StaleNote({ lastScrapedAt }: { lastScrapedAt?: string }) {
  const minute = useSyncExternalStore(subscribe, clientMinute, serverMinute);
  if (minute === null || !lastScrapedAt) return null;
  const at = Date.parse(lastScrapedAt);
  if (Number.isNaN(at) || minute * MINUTE - at <= STALE_AFTER_MS) return null;
  const sameDay = pktDate(new Date(at)) === pktDate(new Date(minute * MINUTE));
  const when = `${sameDay ? "" : `${formatPktDay(pktDate(new Date(at)))}, `}${formatPktTime(lastScrapedAt)} PKT`;
  return (
    <p role="note" className="text-sm text-foreground">
      Last updated {when}. Times may have changed, so check the cinema&apos;s website.
    </p>
  );
}
