/**
 * The saved location (plan §9.3): kept in this browser's `localStorage` only, never sent
 * anywhere. Every access is wrapped in try/catch: storage can be disabled, full, or throw
 * in private modes, and the site must work the same without it.
 */

import type { LatLng } from "../../lib/types";

export const STORAGE_KEY = "moviespk.location.v1";

export type LocationSource = "gps" | "city";

export interface SavedLocation {
  point: LatLng;
  citySlug: string;
  source: LocationSource;
  savedAt: string;
}

function valid(value: unknown): value is SavedLocation {
  if (typeof value !== "object" || value === null) return false;
  const v = value as Record<string, unknown>;
  const p = v.point as Record<string, unknown> | undefined;
  return (
    typeof p?.lat === "number" &&
    typeof p.lng === "number" &&
    Math.abs(p.lat) <= 90 &&
    Math.abs(p.lng) <= 180 &&
    typeof v.citySlug === "string" &&
    (v.source === "gps" || v.source === "city") &&
    typeof v.savedAt === "string"
  );
}

export function readSaved(): SavedLocation | null {
  return parseSaved(rawSnapshot());
}

/** `true` when it was stored. */
export function save(location: SavedLocation): boolean {
  try {
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(location));
    notify();
    return true;
  } catch {
    return false;
  }
}

export function clearSaved(): void {
  try {
    window.localStorage.removeItem(STORAGE_KEY);
    notify();
  } catch {
    // nothing stored, or storage unavailable: either way there is nothing to clear
  }
}

// --- an external store for useSyncExternalStore ---------------------------------------------

const listeners = new Set<() => void>();

function notify(): void {
  for (const listener of listeners) listener();
}

/** Re-render subscribers on our own writes and on writes from other tabs. */
export function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  const onStorage = (e: StorageEvent) => {
    if (e.key === null || e.key === STORAGE_KEY) listener();
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

/** The raw stored string (stable between renders while unchanged); null when absent or
 * unreadable. */
export function rawSnapshot(): string | null {
  try {
    return window.localStorage.getItem(STORAGE_KEY);
  } catch {
    return null;
  }
}

/** Parse a raw snapshot; invalid values count as nothing saved. */
export function parseSaved(raw: string | null): SavedLocation | null {
  if (raw === null) return null;
  try {
    const parsed: unknown = JSON.parse(raw);
    return valid(parsed) ? parsed : null;
  } catch {
    return null;
  }
}
