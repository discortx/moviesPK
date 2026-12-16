"use client";

import { forwardRef, useId, useImperativeHandle, useRef } from "react";
import { canMorph, morphFrames, playMorph, stopMorph } from "./cardMorph";

/**
 * The filter sheet (design.md §0.6, M6): every genre, then Language, Format and Sort, as
 * native radio groups in a modal `<dialog>` (a bottom sheet on a phone, a centred panel from
 * 640px). Each choice applies at once through `onChange` (a URL change); "Done" or Escape
 * closes it, and the browser returns focus to the button that opened it. A group with one
 * value or fewer is left out: there is nothing to choose.
 *
 * Opening grows the panel out of the "Filters" button and closing shrinks it back, the same
 * container transform as the cinema card's "All showtimes" (cardMorph.ts, owner 2026-12-17);
 * the button is hidden while it is "in" the panel. Escape and a click outside close with the
 * same motion.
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
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  /** The button the sheet grew out of, while it is open. */
  const source = useRef<HTMLElement | null>(null);
  const closing = useRef(false);

  const frames = (from: HTMLElement, box: HTMLElement) =>
    morphFrames(
      from.getBoundingClientRect(),
      box.getBoundingClientRect(),
      parseFloat(getComputedStyle(from).borderTopLeftRadius) || 0,
      getComputedStyle(box).borderRadius,
    );

  useImperativeHandle(ref, () => ({
    open(from) {
      const el = dialog.current;
      const box = panel.current;
      if (!el || el.open) return;
      if (typeof el.showModal === "function") el.showModal();
      else el.setAttribute("open", ""); // no <dialog> support (old browsers, jsdom)
      if (!from || !box || !canMorph(el)) return;
      source.current = from;
      const f = frames(from, box);
      from.dataset.lifted = "";
      void playMorph(el, box, f, "normal", content.current);
    },
  }));

  const close = () => {
    const el = dialog.current;
    const box = panel.current;
    const from = source.current;
    if (!el || closing.current) return;
    const finish = () => {
      closing.current = false;
      source.current = null;
      if (from) delete from.dataset.lifted;
      if (typeof el.close === "function") el.close();
      else el.removeAttribute("open");
    };
    if (!from || !box || !canMorph(el) || !from.isConnected) return finish();
    closing.current = true;
    stopMorph(el);
    void playMorph(el, box, frames(from, box), "reverse", content.current).then(finish);
  };

  return (
    <dialog
      ref={dialog}
      aria-labelledby={`${id}-title`}
      className="sheet"
      onClick={(e) => {
        // A click on the backdrop (the dialog itself, outside its panel) closes it.
        if (e.target === e.currentTarget) close();
      }}
      onCancel={(e) => {
        // Escape: close with the same motion instead of at once.
        e.preventDefault();
        close();
      }}
    >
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
        </div>
      </div>
    </dialog>
  );
});
