"use client";

import { useMessages } from "../features/locale/LocaleProvider";
import type { FilterGroup, FilterKey } from "../features/movies/filters";
import { plural } from "../messages/format";
import { forwardRef, useId, useImperativeHandle } from "react";
import { FilterPills } from "./FilterPills";
import { useGlide } from "./useGlide";
import { useSheetDialog } from "./useSheetDialog";

/**
 * The filter card (design.md §0.6, M6): Genre, Language and Format as pills that can each be
 * switched on and off (native checkboxes), then Sort (native radios: a list has one order), in a
 * modal `<dialog>`: a bottom sheet on a phone, a centred panel from 640px. Each choice applies
 * at once (a URL change), so the button at the foot says how many movies are left; it, the
 * cross and Escape close the card, and focus returns to the button that opened it.
 */
export interface FilterSheetHandle {
  /** Remembers the trigger for focus restoration. */
  open: (from?: HTMLElement | null) => void;
}

interface Props {
  groups: readonly FilterGroup[];
  sort: { value: string; choices: readonly (readonly [value: string, text: string])[] };
  /** How many movies match now. */
  found: number;
  /** Something is set, so there is something to clear. */
  canClear: boolean;
  onToggle: (key: FilterKey, value: string) => void;
  onSort: (value: string) => void;
  onClear: () => void;
}

export const FilterSheet = forwardRef<FilterSheetHandle, Props>(function FilterSheet(
  { groups, sort, found, canClear, onToggle, onSort, onClear },
  ref,
) {
  const id = useId();
  const msg = useMessages();
  const { open, close, dialogProps } = useSheetDialog();
  // The chosen order's fill slides along the bar.
  const sortBar = useGlide<HTMLDivElement>("input:checked + span");
  useImperativeHandle(ref, () => ({ open }));

  return (
    <dialog {...dialogProps} aria-labelledby={`${id}-title`}>
      <div className="sheet-panel">
        <div className="sheet-content">
          <div className="sheet-head">
            <h2 id={`${id}-title`}>{msg.list.filters}</h2>
            <button type="button" className="sheet-close" aria-label={msg.close} onClick={close}>
              <svg
                width="18"
                height="18"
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
          </div>
          <div className="sheet-body">
            {groups
              // One value or fewer: nothing to choose.
              .filter((g) => g.choices.length > 1 || g.choices.some((c) => c.on))
              .map((g) => (
                <fieldset key={g.key} data-group={g.key}>
                  <legend>{g.legend}</legend>
                  <FilterPills group={g} onToggle={onToggle} />
                </fieldset>
              ))}
            <fieldset data-group="sort">
              <legend>{msg.list.sort}</legend>
              <div ref={sortBar} className="sheet-sort glide">
                <span className="glider" aria-hidden="true" />
                {sort.choices.map(([value, text]) => (
                  <label key={value} className="sheet-option">
                    <input
                      type="radio"
                      name={`${id}-sort`}
                      value={value}
                      checked={sort.value === value}
                      onChange={() => onSort(value)}
                    />
                    <span>{text}</span>
                  </label>
                ))}
              </div>
            </fieldset>
          </div>
          <div className="sheet-foot">
            <button
              type="button"
              className="sheet-clear min-h-11 px-2 text-sm underline"
              aria-disabled={!canClear || undefined}
              onClick={() => {
                if (canClear) onClear();
              }}
            >
              {msg.list.clearAll}
            </button>
            <button type="button" className="btn btn-primary" onClick={close}>
              {plural(msg.list.show, found)}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
});
