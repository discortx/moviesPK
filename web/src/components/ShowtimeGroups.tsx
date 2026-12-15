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

export function byVariant(shows: readonly Showtime[]): VariantGroup[] {
  const groups = new Map<string, VariantGroup>();
  for (const s of [...shows].sort((a, b) => a.startsAt.localeCompare(b.startsAt))) {
    const label = variantParts(s).join(" · ");
    const group = groups.get(label) ?? { label, shows: [] };
    group.shows.push(s);
    groups.set(label, group);
  }
  // Map keeps insertion order: the order of each variant's first show.
  return [...groups.values()];
}

export function ShowtimeGroups({
  shows,
  cinemaName,
  listLabel,
  labels = true,
}: {
  shows: readonly Showtime[];
  /** The cinema, for each chip's accessible name. */
  cinemaName: string;
  /** What the lists are, "Showtimes at Cinepax Packages Mall"; the variant is added to it. */
  listLabel: string;
  /** Show each group's label; false when the card head already names the one variant. */
  labels?: boolean;
}) {
  return (
    <div className="showtime-groups">
      {byVariant(shows).map((g) => (
        <div key={g.label} className="showtime-group">
          {g.label && labels ? (
            <p className="showtime-group-label" aria-hidden="true">
              {g.label}
            </p>
          ) : null}
          <ul
            className="showtime-card-times"
            aria-label={g.label ? `${listLabel}, ${g.label}` : listLabel}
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
