"use client";

import { useMessages } from "../features/locale/LocaleProvider";
import { fill } from "../messages/format";
import { usePillMotion } from "./usePillMotion";

export interface ActiveFilter {
  key: string;
  text: string;
  remove: () => void;
}

/** Everything set on a list, each as a chip that removes it, then Clear all. */
export function ActiveFilters({
  active,
  onClear,
}: {
  active: readonly ActiveFilter[];
  onClear: () => void;
}) {
  const msg = useMessages();
  const row = usePillMotion<HTMLDivElement>();
  if (active.length === 0) return null;
  return (
    <div ref={row} className="city-active" role="group" aria-label={msg.list.active}>
      {active.map((a) => (
        <button
          key={a.key}
          type="button"
          className="chip chip-remove"
          aria-label={fill(msg.list.remove, { name: a.text })}
          onClick={a.remove}
        >
          {a.text}
          <svg
            width="14"
            height="14"
            viewBox="0 0 24 24"
            fill="none"
            stroke="currentColor"
            strokeWidth="2.5"
            strokeLinecap="round"
            aria-hidden="true"
          >
            <path d="M18 6L6 18M6 6l12 12" />
          </svg>
        </button>
      ))}
      <button type="button" onClick={onClear} className="min-h-11 shrink-0 px-2 text-sm underline">
        {msg.list.clearAll}
      </button>
    </div>
  );
}
