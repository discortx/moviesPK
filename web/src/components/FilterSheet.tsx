"use client";

import { forwardRef, useId, useImperativeHandle, useRef } from "react";

/**
 * The filter sheet (design.md §0.6, M6): every genre, then Language, Format and Sort, as
 * native radio groups in a modal `<dialog>` (a bottom sheet on a phone, a centred panel from
 * 640px). Each choice applies at once through `onChange` (a URL change); "Done" or Escape
 * closes it, and the browser returns focus to the button that opened it. A group with one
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
  /** Opens the sheet; with `focus`, on that group's chosen option. */
  open: (focus?: string) => void;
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
  const dialog = useRef<HTMLDialogElement>(null);

  useImperativeHandle(ref, () => ({
    open(focus) {
      const el = dialog.current;
      if (!el) return;
      if (typeof el.showModal === "function") el.showModal();
      else el.setAttribute("open", ""); // no <dialog> support (old browsers, jsdom)
      const group = focus ? el.querySelector<HTMLElement>(`[data-group="${focus}"]`) : null;
      (group?.querySelector<HTMLInputElement>("input:checked") ?? null)?.focus();
    },
  }));

  const close = () => {
    const el = dialog.current;
    if (!el) return;
    if (typeof el.close === "function") el.close();
    else el.removeAttribute("open");
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby={`${id}-title`}
      className="sheet"
      onClick={(e) => {
        // A click on the backdrop (the dialog itself, outside its content) closes it.
        if (e.target === e.currentTarget) close();
      }}
    >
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
              <div className="sheet-options">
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
              </div>
            </fieldset>
          ))}
      </div>
      <div className="sheet-foot">
        <span />
        <button type="button" className="btn btn-primary" onClick={close}>
          Done
        </button>
      </div>
    </dialog>
  );
});
