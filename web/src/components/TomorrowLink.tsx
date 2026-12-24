"use client";

import { Link } from "./LocaleLink";
import { useSyncExternalStore } from "react";
import { addDays, pktDate } from "../lib/time";

const subscribe = () => () => {};

/**
 * A link to tomorrow's movies. Pages are cached, so the date is worked out in the browser;
 * without JavaScript it opens the full list.
 */
export function TomorrowLink({ className, children }: { className?: string; children: string }) {
  const date = useSyncExternalStore(
    subscribe,
    () => addDays(pktDate(), 1),
    () => null,
  );
  return (
    <Link href={date ? `/movies?date=${date}` : "/movies"} className={className}>
      {children}
    </Link>
  );
}
