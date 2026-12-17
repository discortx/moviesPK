"use client";

import { usePathname } from "next/navigation";
import { useEffect, useRef } from "react";

/**
 * The entrances' pace (globals.css, "Entrances"). The first page of a visit plays them in
 * full. After the first move to another page, `data-nav` on <html> makes them quicker and
 * shorter, so moving around the site never feels slow. Renders nothing.
 */
export function EnterPace() {
  const path = usePathname();
  const first = useRef(path);
  useEffect(() => {
    if (path !== first.current) document.documentElement.setAttribute("data-nav", "");
  }, [path]);
  return null;
}
