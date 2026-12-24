import { readdirSync, readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import genres from "../../shared/constants/genres.json";
import { CITIES } from "../src/lib/cities";
import { addDays, asOfLabel, formatPktDay, formatPktShortDay, lateNightOf } from "../src/lib/time";
import en from "../src/messages/en";
import { fill, plural } from "../src/messages/format";
import enPages from "../src/messages/pages.en";
import urPages from "../src/messages/pages.ur";
import ur from "../src/messages/ur";

/** design.md §0.6, M26: every line exists in both languages, with the same slots. */

type Lines = Record<string, string>;

function flat(value: unknown, path = "", out: Lines = {}): Lines {
  if (typeof value === "string") out[path] = value;
  else if (value && typeof value === "object")
    for (const [k, v] of Object.entries(value)) flat(v, path ? `${path}.${k}` : k, out);
  return out;
}
const slots = (text: string) => [...new Set(text.match(/\{\w+\}/g) ?? [])].sort();

// A headline's words are split differently in each language; genres are only listed in Urdu.
const OWN = /^(taglines|genres)\./;
const lines = (m: unknown) =>
  Object.fromEntries(Object.entries(flat(m)).filter(([k]) => !OWN.test(k)));

describe.each([
  ["interface", lines(en), lines(ur)],
  ["pages", lines(enPages), lines(urPages)],
])("%s lines", (_, english, urdu) => {
  it("are the same set in both languages", () => {
    expect(Object.keys(urdu).sort()).toEqual(Object.keys(english).sort());
  });

  it("have the same slots", () => {
    for (const [key, text] of Object.entries(english))
      // "PKT" is left out in Urdu, never the time.
      expect([key, slots(urdu[key]!)]).toEqual([key, slots(text)]);
  });

  it("are written in Urdu script, apart from names", () => {
    // Slots, addresses and names that stay in Latin letters everywhere.
    const latin = /\{\w+\}|The Movie Database \(TMDB\)|A–Z/g;
    const left = Object.entries(urdu)
      .filter(([, t]) => /[a-z]/i.test(t.replace(latin, "")) && !/[\u0600-\u06ff]/.test(t))
      .map(([k]) => k);
    expect(left).toEqual([]);
  });

  it("use Urdu letters and punctuation, not Arabic or Latin look-alikes", () => {
    for (const [key, text] of Object.entries(urdu)) {
      expect([key, /[\u064a\u0643\u0647]/.test(text)]).toEqual([key, false]); // ي ك ه
      expect([key, /[\u0600-\u06ff]\s*[,;?]|[\u0660-\u0669\u06f0-\u06f9]/.test(text)]).toEqual([
        key,
        false,
      ]);
    }
  });
});

describe("Urdu names", () => {
  it("cover every city and genre", () => {
    for (const c of CITIES) expect(ur.cities[c.slug]).toMatch(/[\u0600-\u06ff]/);
    const slugs = (genres as (string | { slug: string })[]).map((g) =>
      typeof g === "string" ? g : g.slug,
    );
    expect(slugs.length).toBeGreaterThan(10);
    for (const slug of slugs) expect([slug, ur.genres[slug] !== undefined]).toEqual([slug, true]);
  });
});

describe("dates", () => {
  it("in English read as before: the browser's own en-PK names, for a year", () => {
    const f = new Intl.DateTimeFormat("en-PK", {
      weekday: "short",
      day: "numeric",
      month: "short",
      timeZone: "UTC",
    });
    for (let i = 0, d = "2026-12-24"; i < 366; i++, d = addDays(d, 1)) {
      const parts = Object.fromEntries(
        f.formatToParts(new Date(`${d}T00:00:00Z`)).map((p) => [p.type, p.value]),
      );
      expect(formatPktDay(d, en)).toBe(`${parts.weekday}, ${parts.day} ${parts.month}`);
      expect(formatPktShortDay(d, en)).toBe(`${parts.weekday} ${parts.day}`);
    }
  });

  it("in Urdu", () => {
    expect(formatPktDay("2026-12-25", ur)).toBe("جمعہ، 25 دسمبر");
    expect(formatPktShortDay("2026-12-26", ur)).toBe("ہفتہ 26");
    expect(asOfLabel("2026-12-25T14:30:00Z", ur)).toContain("7:30");
    expect(lateNightOf("2026-12-25T19:30:00Z", ur)).toBe("جمعہ"); // 12:30 AM on Saturday
  });
});

describe("filling lines in", () => {
  it("fills every slot, wherever it stands", () => {
    expect(fill(en.list.rolled, { place: "in Lahore" })).toBe(
      "No more shows today in Lahore, so this is tomorrow's list.",
    );
    expect(plural(en.list.count, 1, { when: "today" })).toBe("1 movie today");
    expect(plural(ur.list.count, 3, { when: "آج" })).toBe("آج 3 فلمیں");
  });
});

it("no browser component imports the lines themselves: they come from the layout", () => {
  const src = join(__dirname, "../src");
  const files = readdirSync(src, { recursive: true, encoding: "utf8" }).filter((f) =>
    /\.tsx?$/.test(f),
  );
  const wrong = files.filter((f) => {
    const code = readFileSync(join(src, f), "utf8");
    return (
      code.startsWith('"use client"') &&
      /^import (?!type).*messages(\/(en|ur|index|pages\.\w+))?"/m.test(code)
    );
  });
  // And whoever reads them there is marked as a browser component: a server page can use it.
  const unmarked = files.filter((f) => {
    const code = readFileSync(join(src, f), "utf8");
    return /= useMessages\(\)/.test(code) && !code.startsWith('"use client"');
  });
  expect(unmarked).toEqual([]);
  expect(files.length).toBeGreaterThan(50);
  expect(wrong).toEqual([]);
});
