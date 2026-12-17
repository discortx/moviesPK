"use client";

import { forwardRef, useId, useImperativeHandle, type ReactNode } from "react";
import { useGlide } from "./useGlide";
import { useMorphDialog } from "./useMorphDialog";

/**
 * The filter sheet (design.md §0.6, M6): every genre, then Language, Format and Sort, as
 * native radio groups in a modal `<dialog>` (a bottom sheet on a phone, a centred panel from
 * 640px). Each choice applies at once through `onChange` (a URL change); "Done" or Escape
 * closes it, and focus returns to the button that opened it. A group with one
 * value or fewer is left out: there is nothing to choose.
 *
 * Opening grows the panel out of the "Filters" button and closing shrinks it back, the same
 * container transform as the cinema card's "All showtimes" (useMorphDialog, cardMorph.ts;
 * owner 2026-12-17). Escape and a click outside close with the same motion.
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
  /** Opens the sheet, growing it out of `from` (the button that opened it) when given. */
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
  const { open, close, dialogProps, panel, content } = useMorphDialog();
  useImperativeHandle(ref, () => ({ open }));

  return (
    <dialog {...dialogProps} aria-labelledby={`${id}-title`}>
      <div ref={panel} className="sheet-panel">
        <div ref={content} className="sheet-content">
          <div className="sheet-head">
            <h2 id={`${id}-title`}>Filters</h2>
            {onClear ? (
              <button type="button" className="min-h-11 px-2 text-sm underline" onClick={onClear}>
                Clear all
              </button>
            ) : null}
          </div>
          <div className="sheet-body">
            {groups
              .filter((g) => g.choices.length > 1)
              .map((g) => (
                <fieldset key={g.key} data-group={g.key}>
                  <legend>{g.legend}</legend>
                  <SheetOptions>
                    {g.choices.map(([value, text]) => (
                      <label key={value} className="sheet-option">
                        <input
                          type="radio"
                          name={`${id}-${g.key}`}
                          value={value}
                          checked={g.value === value}
                          onChange={() => onChange(g.key, value === "" ? null : value)}
                        />
                        <span>{text}</span>
                      </label>
                    ))}
                  </SheetOptions>
                </fieldset>
              ))}
          </div>
          <div className="sheet-foot">
            <span />
            <button type="button" className="btn btn-primary" onClick={close}>
              Done
            </button>
          </div>
        </div>
      </div>
    </dialog>
  );
});

/** One group's choices; the chosen one's fill slides between them (useGlide). */
function SheetOptions({ children }: { children: ReactNode }) {
  const group = useGlide<HTMLDivElement>("input:checked + span");
  return (
    <div ref={group} className="sheet-options glide">
      <span className="glider" aria-hidden="true" />
      {children}
    </div>
  );
}
