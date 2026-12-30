"use client";

import { useEffect, useState } from "react";
import { pktDate } from "../../lib/time";

/** How often a page re-reads the PKT date, so an open page moves on at midnight. */
export const DAY_CHECK_MS = 60_000;

/**
 * The current PKT date, re-read every minute. `initial` (the server's date) on the server and
 * on the first render, so hydration reuses the server's HTML.
 */
export function usePktToday(initial: string): string {
  const [today, setToday] = useState(initial);
  useEffect(() => {
    const check = () => setToday(pktDate());
    check(); // after hydration, so the first render matches the server HTML
    const timer = setInterval(check, DAY_CHECK_MS);
    window.addEventListener("focus", check);
    document.addEventListener("visibilitychange", check);
    return () => {
      clearInterval(timer);
      window.removeEventListener("focus", check);
      document.removeEventListener("visibilitychange", check);
    };
  }, []);
  return today;
}
