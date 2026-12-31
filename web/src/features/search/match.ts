/**
 * Search matching in the browser (plan P3-09). The same rules as the API's `/search`
 * (api/src/lib/searchMatch.ts): `q` trimmed, spaces collapsed, lowercased, 2–40 characters;
 * a name matches when one of its words starts with `q` ("aveng" finds "Avengers: Endgame").
 * Punctuation need not be typed, or typed the same way: "spiderman", "spider man" and
 * "spider-man" all find "Spider-Man". A space in `q` needs a space or punctuation in the name, so
 * "in her" does not find "Inherit"; a space in the name must be typed.
 * Both sides are tested with shared/fixtures/search-match.json.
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

// The punctuation people leave out of a name, or type another way: hyphens and dashes,
// apostrophes, full stop, colon and comma. Always first inside [...], where the hyphen is
// a hyphen and not a range.
const MARKS = "-\u2010\u2011\u2013\u2014'\u2018\u2019`.:,";
const GAP = new RegExp(`^[${MARKS}\\s]`);
const RUNS = new RegExp(`[${MARKS}\\s]+|[^${MARKS}\\s]+`, "g");

const escapeRegex = (s: string): string => s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** The pattern for a normalized query; see the rules above. */
function queryPattern(query: string): string {
  const runs = query.match(RUNS) ?? [];
  const letters = runs.filter((run) => !GAP.test(run)).join("");
  // Nearly all punctuation ("a-", "..."): exactly as typed, or it would match every name.
  if (Array.from(letters).length < Q_MIN) return escapeRegex(query);
  return runs
    .map((run, i) => {
      if (!GAP.test(run)) return Array.from(run, escapeRegex).join(`[${MARKS}]*`);
      if (i === 0) return "";
      if (i === runs.length - 1) return `[${MARKS}]*`;
      return `[${MARKS}\\s]${/\s/.test(run) ? "+" : "*"}`;
    })
    .join("");
}

/** A word of `text` starts with `q` (case-insensitive); `q` is never read as a pattern. */
export function wordPrefixMatch(text: string | undefined, q: string): boolean {
  if (!text) return false;
  const query = normalizeQuery(q);
  if (query.length < Q_MIN) return false;
  return wordStart(query).test(text);
}

/** `query` at the start of a word: group 1 is what precedes it, group 2 the match. */
function wordStart(query: string): RegExp {
  return new RegExp(`(^|[${MARKS}\\s(])(${queryPattern(query)})`, "i");
}

/**
 * `text` split into parts, with `match: true` on the part that matched `q` (the first word
 * start, as in `wordPrefixMatch`), for highlighting results. One part when nothing matches.
 */
export function matchParts(text: string, q: string): { text: string; match: boolean }[] {
  const query = normalizeQuery(q);
  if (query.length < Q_MIN) return [{ text, match: false }];
  const m = wordStart(query).exec(text);
  if (!m) return [{ text, match: false }];
  const start = m.index + (m[1]?.length ?? 0);
  const end = start + (m[2]?.length ?? 0);
  return [
    { text: text.slice(0, start), match: false },
    { text: text.slice(start, end), match: true },
    { text: text.slice(end), match: false },
  ].filter((p) => p.text.length > 0);
}
