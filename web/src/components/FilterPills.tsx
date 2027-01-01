"use client";

import { useMessages } from "../features/locale/LocaleProvider";
import type { FilterGroup, FilterKey } from "../features/movies/filters";
import { plural } from "../messages/format";

/**
 * One filter's values as pills that can each be switched on and off (native checkboxes), with
 * their number of movies: in the filter card and in the nav's search (design.md §0.6, M6, M33).
 *
 * A pill keeps its width: the room for its tick and its longest count is always there, and only
 * transforms and colours move, so the pills around it never jump (globals.css, `.pick`).
 */
export function FilterPills({
  group,
  onToggle,
}: {
  group: FilterGroup;
  onToggle: (key: FilterKey, value: string) => void;
}) {
  const msg = useMessages();
  return (
    <div className="sheet-options">
      {group.choices.map((c) => {
        // Not `disabled`: a pill switched off here could lose the focus it has.
        const empty = c.count === 0 && !c.on;
        return (
          <label key={c.value} className="sheet-option">
            <input
              type="checkbox"
              value={c.value}
              checked={c.on}
              aria-label={`${c.text}${msg.listComma}${plural(msg.movieCount, c.count)}`}
              aria-disabled={empty || undefined}
              onChange={() => {
                if (!empty) onToggle(group.key, c.value);
              }}
            />
            <span className="pick">
              <span className="pick-in">
                <svg
                  className="pick-tick"
                  width="14"
                  height="14"
                  viewBox="0 0 24 24"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  aria-hidden="true"
                >
                  <path pathLength="1" d="M5 12.5l4.5 4.5L19 7.5" />
                </svg>
                <span>{c.text}</span>
                <span className="pick-count" data-most={c.most} aria-hidden="true">
                  {c.count}
                </span>
              </span>
            </span>
          </label>
        );
      })}
    </div>
  );
}
