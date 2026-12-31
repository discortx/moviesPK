/**
 * Name matching of `/search` (plan P3-09). The same rules as the website's
 * (web/src/features/search/match.ts): a name matches when one of its words starts with `q`
 * ("aveng" finds "Avengers: Endgame").
 * Punctuation need not be typed, or typed the same way: "spiderman", "spider man" and
 * "spider-man" all find "Spider-Man". A space in `q` needs a space or punctuation in the name, so
 * "in her" does not find "Inherit"; a space in the name must be typed.
 * Both sides are tested with shared/fixtures/search-match.json.
 */

const Q_MIN = 2;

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

/**
 * A word starts with `q` (normalized by `SearchQuery`; case-insensitive). MongoDB runs it as
 * PCRE, which has no `\uXXXX`: the characters themselves are in the pattern.
 */
export function wordPrefix(q: string): RegExp {
  return new RegExp(`(^|[${MARKS}\\s(])(${queryPattern(q)})`, "i");
}
