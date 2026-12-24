"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * The entrances' pace (globals.css, "Entrances"). The first page of a visit plays them in
 * full. After the first move to another page, `data-nav` on <html> makes them quicker and
 * shorter, so moving around the site never feels slow. On Back and Forward it also sets
 * `data-history` for a moment, which turns off smooth scrolling so the browser's scroll restore
 * jumps straight to the place instead of scrolling there. Renders nothing.
 */
export function EnterPace() {
  const path = usePathname();
  const first = useRef(path);
  useEffect(() => {
    if (path === first.current) return;
    document.documentElement.setAttribute("data-nav", "");
    document.documentElement.removeAttribute("data-here"); // LanguageScript.tsx
  }, [path]);
  useEffect(() => {
    let timer: ReturnType<typeof setTimeout> | undefined;
    const onPop = () => {
      const root = document.documentElement;
      root.setAttribute("data-history", "");
      clearTimeout(timer);
      timer = setTimeout(() => root.removeAttribute("data-history"), 1000);
    };
    addEventListener("popstate", onPop);
    return () => {
      removeEventListener("popstate", onPop);
      clearTimeout(timer);
    };
  }, []);
  return null;
}
