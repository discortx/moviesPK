"use client";

import { useMessages } from "../features/locale/LocaleProvider";
import { plural } from "../messages/format";
import { forwardRef, useId, useImperativeHandle } from "react";
import { useGlide } from "./useGlide";
import { useSheetDialog } from "./useSheetDialog";

/**
 * The filter card (design.md §0.6, M6): Genre, Language and Format as pills that can each be
 * switched on and off (native checkboxes), then Sort (native radios: a list has one order), in a
 * modal `<dialog>`: a bottom sheet on a phone, a centred panel from 640px. Each choice applies
 * at once (a URL change), so the button at the foot says how many movies are left; it, the
 * cross and Escape close the card, and focus returns to the button that opened it.
 *
 * A pill keeps its width: the room for its tick and its longest count is always there, and only
 * transforms and colours move, so the pills around it never jump (globals.css, `.pick`).
 */
export interface SheetChoice {
  value: string;
  text: string;
  /** How many movies it has with the other groups' choices. */
  count: number;
  /** How many it has with nothing chosen, its highest count: the pill keeps room for it. */
  most: number;
  on: boolean;
}

export interface SheetGroup {
  /** The URL key (`genre`, `lang`, `format`). */
  key: string;
  legend: string;
  choices: readonly SheetChoice[];
}

export interface FilterSheetHandle {
  /** Remembers the trigger for focus restoration. */
  open: (from?: HTMLElement | null) => void;
}

interface Props {
  groups: readonly SheetGroup[];
  sort: { value: string; choices: readonly (readonly [value: string, text: string])[] };
  /** How many movies match now. */
  found: number;
  /** Something is set, so there is something to clear. */
  canClear: boolean;
  onToggle: (key: string, value: string) => void;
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
                  <div className="sheet-options">
                    {g.choices.map((c) => {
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
                              if (!empty) onToggle(g.key, c.value);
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
