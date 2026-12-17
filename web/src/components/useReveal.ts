"use client";

import { type RefObject, useEffect } from "react";

/**
 * Entrances for the part of a list below the screen (globals.css, "Entrances"). Every item
 * plays its entrance as the page loads; the ones that start below the screen would play
 * unseen, so on mount they wait (`data-reveal="wait"`, hidden) and play as they scroll into
 * view (`"go"`), staggered with the others that arrive in the same frame (`--reveal-i`).
 *
 * Items already on screen are never touched, so nothing that was painted disappears. Without
 * JavaScript, with reduced motion or without IntersectionObserver nothing waits.
 */
export function useReveal(ref: RefObject<HTMLElement | null>, selector: string) {
  useEffect(() => {
    const root = ref.current;
    if (
      !root ||
      typeof IntersectionObserver === "undefined" ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return;
    const below = [...root.querySelectorAll<HTMLElement>(selector)].filter(
      (el) => el.getBoundingClientRect().top > window.innerHeight,
    );
    if (below.length === 0) return;
    const io = new IntersectionObserver(
      (entries) => {
        let i = 0;
        for (const e of entries) {
          if (!e.isIntersecting) continue;
          const el = e.target as HTMLElement;
          io.unobserve(el);
          el.style.setProperty("--reveal-i", String(i++));
          el.setAttribute("data-reveal", "go");
        }
      },
      { rootMargin: "0px 0px -40px 0px" },
    );
    for (const el of below) {
      el.setAttribute("data-reveal", "wait");
      io.observe(el);
    }
    return () => {
      io.disconnect();
      for (const el of below)
        if (el.getAttribute("data-reveal") === "wait") el.removeAttribute("data-reveal");
    };
  }, [ref, selector]);
}
