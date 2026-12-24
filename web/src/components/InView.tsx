"use client";

import { useEffect, useRef, type ReactNode } from "react";

/**
 * A block whose entrance plays when it scrolls into view (globals.css, `[data-in]`): "wait"
 * holds it, "go" plays it. `held` puts "wait" in the server's HTML, for a decorative headline
 * that can be partly on the first screen; it holds only where scripts and motion are on.
 * Otherwise only a block that starts below the screen waits, so nothing already painted
 * disappears, and without JavaScript everything is simply there.
 */
export function InView({
  as: Tag = "div",
  className,
  held = false,
  children,
}: {
  as?: "div" | "section" | "footer";
  className?: string;
  held?: boolean;
  children: ReactNode;
}) {
  const ref = useRef<HTMLElement>(null);
  useEffect(() => {
    const el = ref.current;
    // Already there: the reader has just changed language here (LanguageScript.tsx).
    if (!el || el.getAttribute("data-in") === "go") return;
    const go = () => el.setAttribute("data-in", "go");
    if (
      typeof IntersectionObserver === "undefined" ||
      matchMedia("(prefers-reduced-motion: reduce)").matches
    )
      return go();
    if (!held && el.getBoundingClientRect().top <= window.innerHeight) return;
    el.setAttribute("data-in", "wait");
    const io = new IntersectionObserver(
      (entries) => {
        if (!entries.some((e) => e.isIntersecting)) return;
        go();
        io.disconnect();
      },
      { threshold: 0.15 },
    );
    io.observe(el);
    return () => io.disconnect();
  }, [held]);
  return (
    <Tag
      ref={ref as never}
      className={className}
      data-in={held ? "wait" : undefined}
      suppressHydrationWarning
    >
      {children}
    </Tag>
  );
}
