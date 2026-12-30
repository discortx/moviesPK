"use client";

import { useEffect, useState } from "react";
import { addDays, pktDate } from "../../lib/time";

/** Wake at the earliest expiry or PKT midnight, including after tab suspension.
 * No polling or data requests. A null initial value hides volatile claims in ISR HTML.
 */
export function useScheduleClock(initial: number | null, starts: readonly string[]) {
  const [now, setNow] = useState(initial);
  const boundary =
    now === null
      ? null
      : starts.reduce(
          (soonest, iso) => {
            const at = Date.parse(iso);
            return at > now && at < soonest ? at : soonest;
          },
          Date.parse(addDays(pktDate(new Date(now)), 1) + "T00:00:00+05:00"),
        );

  useEffect(() => {
    let timer: ReturnType<typeof setTimeout>;
    const tick = () => {
      clearTimeout(timer);
      const current = Date.now();
      setNow(current);
      // Focus and clock changes can move midnight without changing the date key.
      if (boundary !== null && boundary > current) timer = setTimeout(tick, boundary - current);
    };
    tick();
    window.addEventListener("focus", tick);
    window.addEventListener("pageshow", tick);
    document.addEventListener("visibilitychange", tick);
    return () => {
      clearTimeout(timer);
      window.removeEventListener("focus", tick);
      window.removeEventListener("pageshow", tick);
      document.removeEventListener("visibilitychange", tick);
    };
  }, [boundary]);
  return now;
}
