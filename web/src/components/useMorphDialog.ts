"use client";

import { useRef, type MouseEvent, type SyntheticEvent } from "react";
import { canMorph, morphFrames, playMorph, stopMorph } from "./cardMorph";

/**
 * A modal `<dialog>` that grows out of the button that opened it and shrinks back into it
 * (cardMorph.ts): the filter sheet and the date picker (owner, 2026-12-17). The dialog is a
 * transparent box (`.sheet`) around a visible panel (`.sheet-panel`) whose content
 * (`.sheet-content`) fades in once the box has started to grow. The button is hidden
 * (`data-lifted`) while it is "in" the dialog. Escape and a click on the backdrop close with
 * the same motion; focus then goes back to the button. With reduced motion, or without
 * `Element.animate`, the dialog simply opens and closes.
 */
export function useMorphDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const content = useRef<HTMLDivElement>(null);
  /** The button the dialog grew out of, while it is open. */
  const source = useRef<HTMLElement | null>(null);
  const closing = useRef(false);

  const frames = (from: HTMLElement, box: HTMLElement) =>
    morphFrames(
      from.getBoundingClientRect(),
      box.getBoundingClientRect(),
      parseFloat(getComputedStyle(from).borderTopLeftRadius) || 0,
      getComputedStyle(box).borderRadius,
    );

  /** Opens the dialog, growing it out of `from` (the button that opened it) when given. */
  const open = (from?: HTMLElement | null) => {
    const el = dialog.current;
    const box = panel.current;
    if (!el || el.open) return;
    source.current = from ?? null;
    if (typeof el.showModal === "function") el.showModal();
    else el.setAttribute("open", ""); // no <dialog> support (old browsers, jsdom)
    if (!from || !box || !canMorph(el)) return;
    const f = frames(from, box);
    from.dataset.lifted = "";
    void playMorph(el, box, f, "normal", content.current);
  };

  /** Closes it, shrinking it back into its button, then gives that button focus. */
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
      if (from?.isConnected) from.focus();
    };
    if (!from?.isConnected || !box || !canMorph(el) || from.dataset.lifted === undefined)
      return finish();
    closing.current = true;
    stopMorph(el);
    void playMorph(el, box, frames(from, box), "reverse", content.current).then(finish);
  };

  /** Props for the `<dialog>`: a click on the backdrop and Escape close with the motion. */
  const dialogProps = {
    ref: dialog,
    className: "sheet",
    onClick: (e: MouseEvent<HTMLDialogElement>) => {
      // A click on the backdrop (the dialog itself, outside its panel) closes it.
      if (e.target === e.currentTarget) close();
    },
    onCancel: (e: SyntheticEvent<HTMLDialogElement>) => {
      // Escape: close with the same motion instead of at once.
      e.preventDefault();
      close();
    },
  };

  return { open, close, dialogProps, panel, content };
}
