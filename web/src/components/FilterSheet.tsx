"use client";

import { useMessages } from "../features/locale/LocaleProvider";
import { forwardRef, useId, useImperativeHandle } from "react";
import { useSheetDialog } from "./useSheetDialog";

/**
 * The filter sheet (design.md §0.6, M6): every genre, then Language, Format and Sort, as
 * native radio groups in a modal `<dialog>` (a bottom sheet on a phone, a centred panel from
 * 640px). Each choice applies at once through `onChange` (a URL change); "Done" or Escape
 * closes it, and focus returns to the button that opened it. A group with one
 * value or fewer is left out: there is nothing to choose.
 */
export interface SheetGroup {
  /** The URL key (`genre`, `lang`, `format`, `sort`). */
  key: string;
  legend: string;
  /** The chosen value; "" is the group's default ("All", or the default sort). */
  value: string;
  choices: readonly (readonly [value: string, text: string])[];
}

export interface FilterSheetHandle {
  /** Remembers the trigger for focus restoration. */
  open: (from?: HTMLElement | null) => void;
}

export const FilterSheet = forwardRef<
  FilterSheetHandle,
  {
    groups: readonly SheetGroup[];
    onChange: (key: string, value: string | null) => void;
    /** Shown only when something is set. */
    onClear?: () => void;
  }
>(function FilterSheet({ groups, onChange, onClear }, ref) {
  const id = useId();
  const msg = useMessages();
  const { open, close, dialogProps } = useSheetDialog();
  useImperativeHandle(ref, () => ({ open }));

  return (
    <dialog {...dialogProps} aria-labelledby={`${id}-title`}>
      <div className="sheet-panel">
        <div className="sheet-content">
          <div className="sheet-head">
            <h2 id={`${id}-title`}>{msg.list.filters}</h2>
            {onClear ? (
              <button
                type="button"
                className="sheet-clear min-h-11 px-2 text-sm underline"
                onClick={() => {
                  // Clear disappears after reset. Keep focus inside the sheet.
                  dialogProps.ref.current
                    ?.querySelector<HTMLElement>('input[value=""], .sheet-foot button')
                    ?.focus();
                  onClear();
                }}
              >
                {msg.list.clearAll}
              </button>
            ) : null}
          </div>
          <div className="sheet-body">
            {groups
              .filter((g) => g.choices.length > 1)
              .map((g) => (
                <fieldset key={g.key} data-group={g.key}>
                  <legend>{g.legend}</legend>
                  <div className="sheet-options">
                    {g.choices.map(([value, text]) => (
                      <label key={value} className="sheet-option">
                        <input
                          type="radio"
                          name={`${id}-${g.key}`}
                          value={value}
                          checked={g.value === value}
                          // Drawn from the URL, which follows a moment later. A click on the
                          // option still drawn as chosen fires no change event, so an undo made
                          // before then is heard here. Arrow keys send a click too.
                          onChange={() => undefined}
                          onClick={() => onChange(g.key, value === "" ? null : value)}
                        />
                        <span>{text}</span>
                      </label>
                    ))}
                  </div>
                </fieldset>
              ))}
          </div>
          <div className="sheet-foot">
            <span />
            <button type="button" className="btn btn-primary" onClick={close}>
              {msg.done}
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
});
