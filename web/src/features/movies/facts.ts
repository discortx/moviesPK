import type { Messages } from "../../messages/en";
import { fill } from "../../messages/format";

// Used by server pages and browser components alike.

/** The poster's shared View Transition name; slugs are unique and start with a letter. */
export const posterTransitionName = (slug: string) => `movie-poster-${slug}`;

/** "2h 10m". */
export function runtimeLabel(min: number | undefined, msg: Messages): string | null {
  if (!min) return null;
  const h = Math.floor(min / 60);
  const m = min % 60;
  return fill(h === 0 ? msg.runtime.m : m === 0 ? msg.runtime.h : msg.runtime.hm, { h, m });
}
