"use client";

import { useMessages } from "../features/locale/LocaleProvider";
import type { Messages } from "../messages/en";
import type { Showtime } from "../lib/types";
import { ShowtimeChip, variantParts } from "./ShowtimeChip";

/**
 * One cinema's times for one movie, grouped by variant (design.md §0.6, M11): format and
 * language, "2D · Urdu". One variant: its label once, before the chips. Several: one labelled
 * line each. The same time in two variants is two chips on two lines, never one merged chip.
 * A variant with nothing known (no format, no language) has no label rather than a blank one.
 * Variants are in the order of their first show, then by label.
 */
export interface VariantGroup {
  /** "3D · Urdu"; "" when nothing is known. */
  label: string;
  shows: Showtime[];
}

export function byVariant(shows: readonly Showtime[], msg: Messages): VariantGroup[] {
  const groups = new Map<string, VariantGroup>();
  for (const s of [...shows].sort((a, b) => a.startsAt.localeCompare(b.startsAt))) {
    const label = variantParts(s, msg).join(" · ");
    const group = groups.get(label) ?? { label, shows: [] };
    group.shows.push(s);
    groups.set(label, group);
  }
  // Map keeps insertion order: the order of each variant's first show.
  return [...groups.values()];
}

function VariantBadges({ show }: { show: Showtime }) {
  const msg = useMessages();
  return variantParts(show, msg).map((part) => (
    <span key={part}>
      {part === show.format ? (
        <svg
          viewBox="0 0 24 24"
          width="18"
          height="18"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.8"
        >
          {show.format === "3D" ? (
            <>
              <path d="M2 11 5 5h3m14 6-3-6h-3m-6 8q2-2 4 0" />
              <rect x="2" y="11" width="8" height="7" rx="2" />
              <rect x="14" y="11" width="8" height="7" rx="2" />
            </>
          ) : (
            <>
              <rect x="2" y="4" width="20" height="13" rx="2" />
              <path d="M7 21h10" />
            </>
          )}
        </svg>
      ) : null}
      {part}
    </span>
  ));
}

export function ShowtimeGroups({
  shows,
  cinemaName,
  listLabel,
  labels = true,
  badges = false,
}: {
  shows: readonly Showtime[];
  /** The cinema, for each chip's accessible name. */
  cinemaName: string;
  /** What the lists are, "Showtimes at Cinepax Packages Mall"; the variant is added to it. */
  listLabel: string;
  /** Show each group's label; false when the card head already names the one variant. */
  labels?: boolean;
  /** Movie-page tickets display format and language separately. */
  badges?: boolean;
}) {
  const msg = useMessages();
  return (
    <div className="showtime-groups">
      {byVariant(shows, msg).map((g) => (
        <div key={g.label} className="showtime-group">
          {g.label && labels ? (
            <p className="showtime-group-label" aria-hidden="true">
              {badges && g.shows[0] ? <VariantBadges show={g.shows[0]} /> : g.label}
            </p>
          ) : null}
          <ul
            className="showtime-card-times"
            aria-label={g.label ? [listLabel, g.label].join(msg.listComma) : listLabel}
          >
            {g.shows.map((show) => (
              <ShowtimeChip key={show.id} show={show} cinemaName={cinemaName} />
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
