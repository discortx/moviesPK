"use client";

import { useMessages } from "../features/locale/LocaleProvider";

/**
 * Loading placeholders for the parts that load in the browser (ui.md §5.1): olive blocks in
 * the shape of what is coming, so nothing jumps when it arrives. The pulse is opacity only
 * and stops under reduced motion. The words are for screen readers.
 */
const block = "rounded-md bg-foreground/20 animate-pulse motion-reduce:animate-none";

export function ShowtimesSkeleton({ groups = 2 }: { groups?: number }) {
  const msg = useMessages();
  return (
    <div role="status" className="flex flex-col gap-4">
      <span className="sr-only">{msg.loading}</span>
      {Array.from({ length: groups }, (_, i) => (
        <div key={i} aria-hidden="true" className="flex flex-col gap-3 py-2">
          <div className={`${block} h-5 w-48`} />
          <div className={`${block} h-4 w-64 max-w-full`} />
          <div className="flex flex-wrap gap-2">
            {Array.from({ length: 4 }, (_, j) => (
              <div key={j} className={`${block} h-11 w-24`} />
            ))}
          </div>
        </div>
      ))}
    </div>
  );
}

/** Rows of a list (search results, Near me). */
export function ListSkeleton({ label, rows = 3 }: { label: string; rows?: number }) {
  return (
    <div role="status" className="flex flex-col gap-3">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} aria-hidden="true" className="flex items-center gap-3">
          <div className={`${block} h-12 w-12 shrink-0`} />
          <div className={`${block} h-4 w-56 max-w-full`} />
        </div>
      ))}
    </div>
  );
}
