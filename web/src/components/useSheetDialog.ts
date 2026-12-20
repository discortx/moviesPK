"use client";

import { useRef, type MouseEvent, type SyntheticEvent } from "react";

// CSS keeps the exit in the top layer while focus returns to the trigger.
export function useSheetDialog() {
  const dialog = useRef<HTMLDialogElement>(null);
  const source = useRef<HTMLElement | null>(null);
  const open = (from?: HTMLElement | null) => {
    const el = dialog.current;
    if (!el || el.open) return;
    source.current = from ?? null;
    if (typeof el.showModal === "function") el.showModal();
    else el.setAttribute("open", ""); // no <dialog> support (old browsers, jsdom)
  };

  const close = () => {
    const el = dialog.current;
    if (!el?.open) return;
    if (typeof el.close === "function") el.close();
    else el.removeAttribute("open");
    if (source.current?.isConnected) source.current.focus({ preventScroll: true });
    source.current = null;
  };

  const dialogProps = {
    ref: dialog,
    className: "sheet",
    onClick: (e: MouseEvent<HTMLDialogElement>) => {
      // A click on the backdrop (the dialog itself, outside its panel) closes it.
      if (e.target === e.currentTarget) close();
    },
    onCancel: (e: SyntheticEvent<HTMLDialogElement>) => {
      e.preventDefault();
      close();
    },
  };

  return { open, close, dialogProps };
}
