"use client";

import { useMessages } from "../features/locale/LocaleProvider";
import { formatDistance } from "../features/location/distance";

/**
 * A cinema's distance (design.md §F.12): "2.4 km · approx. straight-line distance". The
 * qualifier is always in the text, not only in a tooltip, because it is a straight line from
 * the visitor's point (or their city's centre), not a route. Shown only when a point is known.
 */
export function DistanceLabel({ km, className = "" }: { km: number; className?: string }) {
  const msg = useMessages();
  return (
    <p className={`m-0 text-sm text-muted ${className}`.trim()}>
      <span className="font-semibold text-foreground tabular-nums">{formatDistance(km, msg)}</span>
      {` · ${msg.distance.label}`}
    </p>
  );
}
