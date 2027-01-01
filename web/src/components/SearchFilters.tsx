"use client";

import { useId } from "react";
import { useMessages } from "../features/locale/LocaleProvider";
import type { FilterGroup, FilterKey } from "../features/movies/filters";
import { FilterPills } from "./FilterPills";

/**
 * The filters at the top of the nav's search panel (design.md §0.6, M33): a row of dropdowns
 * (Genre, Language, Format), one open at a time, whose pills unfold under the row. The movies
 * below follow each choice. A closed fold is `visibility: hidden`, so it takes no focus.
 */
export function SearchFilters({
  id,
  groups,
  open,
  group,
  onGroup,
  onToggle,
}: {
  /** What the Filters button controls. */
  id: string;
  groups: readonly FilterGroup[];
  open: boolean;
  /** The dropdown that is open. */
  group: FilterKey | null;
  onGroup: (key: FilterKey | null) => void;
  onToggle: (key: FilterKey, value: string) => void;
}) {
  const msg = useMessages();
  const own = useId();
  const on = (g: FilterGroup) => g.choices.filter((c) => c.on).length;
  return (
    <div
      id={id}
      role="group"
      aria-label={msg.list.filters}
      className="nav-fold"
      data-open={open ? "" : undefined}
    >
      <div>
        <div className="nav-filters">
          {groups.map((g) => (
            <button
              key={g.key}
              type="button"
              className="chip nav-filters-tab"
              aria-expanded={group === g.key}
              aria-controls={`${own}-${g.key}`}
              onClick={() => onGroup(group === g.key ? null : g.key)}
            >
              {g.legend}
              {on(g) > 0 ? <span className="chip-count">{on(g)}</span> : null}
              <svg
                width="14"
                height="14"
                viewBox="0 0 24 24"
                fill="none"
                stroke="currentColor"
                strokeWidth="2.5"
                strokeLinecap="round"
                strokeLinejoin="round"
                aria-hidden="true"
              >
                <path d="M6 9l6 6 6-6" />
              </svg>
            </button>
          ))}
        </div>
        {groups.map((g) => (
          <div
            key={g.key}
            id={`${own}-${g.key}`}
            role="group"
            aria-label={g.legend}
            className="nav-fold"
            data-open={group === g.key ? "" : undefined}
          >
            <div>
              <FilterPills group={g} onToggle={onToggle} />
            </div>
          </div>
        ))}
        <div className="nav-divider" aria-hidden="true" />
      </div>
    </div>
  );
}
