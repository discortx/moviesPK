/**
 * Search matching in the browser (plan P3-09). The same rules as the API's `/search`
 * (api/src/routes/search.ts): `q` trimmed, spaces collapsed, lowercased, 2–40 characters;
 * a name matches when one of its words starts with `q` ("aveng" finds "Avengers: Endgame").
 */

export const Q_MIN = 2;
export const Q_MAX = 40;

export function normalizeQuery(raw: string): string {
  return raw.trim().replace(/\s+/g, " ").toLowerCase().slice(0, Q_MAX);
}

/** `true` when `q` is long enough to search (shorter queries never call the API). */
export function searchable(q: string): boolean {
  return normalizeQuery(q).length >= Q_MIN;
}

const escapeRegex = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** A word of `text` starts with `q` (case-insensitive); `q` is treated as plain text. */
export function wordPrefixMatch(text: string | undefined, q: string): boolean {
  if (!text) return false;
  const query = normalizeQuery(q);
  if (query.length < Q_MIN) return false;
  return new RegExp(`(^|[\\s\\-:'(])${escapeRegex(query)}`, "i").test(text);
}
