"use client";

import { useMessages } from "../features/locale/LocaleProvider";
import { Link } from "./LocaleLink";
import { useRouter } from "../features/locale/navigation";
import { useEffect, useRef, useState } from "react";

/**
 * The movie page header's two script-backed controls (design.md §0.6 M20).
 *
 * `BackLink`: "← Back". After a move inside the site (`data-nav` on `<html>`, EnterPace.tsx)
 * it goes back a step, so the poster flies home (HistoryTransition.tsx); a page opened
 * directly (a shared link, a search result) has nothing of ours to go back to, so it is a
 * plain link to the home page.
 *
 * `ShareButton`: the system share sheet where there is one (phones), else it copies the link
 * and says so ("Link copied", announced) for two seconds.
 */

const icon = {
  width: 18,
  height: 18,
  viewBox: "0 0 24 24",
  fill: "none",
  stroke: "currentColor",
  strokeWidth: 2,
  strokeLinecap: "round",
  strokeLinejoin: "round",
  "aria-hidden": true,
} as const;

export function BackLink() {
  const msg = useMessages();
  const router = useRouter();
  return (
    <Link
      href="/"
      className="detail-back"
      onClick={(e) => {
        if (!document.documentElement.hasAttribute("data-nav") || history.length < 2) return;
        e.preventDefault();
        router.back();
      }}
    >
      <svg {...icon} className="flip-rtl">
        <path d="M19 12H5M11 6l-6 6 6 6" />
      </svg>
      {msg.movie.back}
    </Link>
  );
}

export function ShareButton({ title }: { title: string }) {
  const msg = useMessages();
  const [copied, setCopied] = useState(false);
  const timer = useRef(0);
  useEffect(() => () => clearTimeout(timer.current), []);
  return (
    <>
      <button
        type="button"
        className="detail-btn detail-btn-glass detail-btn-icon"
        aria-label={copied ? msg.movie.copied : msg.movie.share}
        onClick={async () => {
          const url = location.href;
          if (typeof navigator.share === "function") {
            try {
              await navigator.share({ title, url });
            } catch {
              // Closed without sharing: nothing to do.
            }
            return;
          }
          try {
            await navigator.clipboard.writeText(url);
          } catch {
            return;
          }
          setCopied(true);
          clearTimeout(timer.current);
          timer.current = window.setTimeout(() => setCopied(false), 2000);
        }}
      >
        {copied ? (
          <svg {...icon}>
            <path d="m5 12 5 5 9-10" />
          </svg>
        ) : (
          <svg {...icon}>
            <path d="M12 3v13M7 8l5-5 5 5" />
            <path d="M5 13v6a2 2 0 0 0 2 2h10a2 2 0 0 0 2-2v-6" />
          </svg>
        )}
      </button>
      <span role="status" className="sr-only">
        {copied ? msg.movie.copied : ""}
      </span>
    </>
  );
}
