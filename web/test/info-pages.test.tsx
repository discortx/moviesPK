import { cleanup, render, screen } from "@testing-library/react";
import { readdirSync, readFileSync, statSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import AboutPage, { generateMetadata as aboutMetadata } from "../src/app/[locale]/about/page";
import PrivacyPage from "../src/app/[locale]/privacy/page";
import StatusPage from "../src/app/[locale]/status/page";
import TermsPage from "../src/app/[locale]/terms/page";
import { CONTACT_EMAIL, SITE_NAME } from "../src/lib/site";

const PROPS = { params: Promise.resolve({ locale: "en" }), searchParams: Promise.resolve({}) };

/** P3-11: /about, /privacy and /status render the required content (plan §9.3), and the
 * privacy text matches what the code does. */

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("/about", () => {
  const CINEMAS = [
    { id: "cinestar-township-lahore", name: "CineStar Township", city: "lahore" },
    { id: "cinepax-ocean-mall", name: "Cinepax Ocean Mall", city: "karachi" },
  ];

  it("states sources, robots, booking check, seats, TMDB, contact", async () => {
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.resolve(Response.json({ data: CINEMAS, meta: {} }))),
    );
    const { container } = render(await AboutPage(PROPS));
    const text = container.textContent ?? "";
    expect(text).toMatch(/each cinema's own public website, refreshed several times a day/);
    expect(text).not.toMatch(/once an hour/);
    expect(text).toMatch(/robots\.txt allows it/);
    expect(text).toMatch(/check the cinema's booking page/);
    // Seats are off for the site (SEATS_ENABLED), so the page says nothing about them.
    expect(text).not.toMatch(/seat/i);
    // The cities and cinemas covered, from the API.
    expect(screen.getByRole("link", { name: "Lahore" }).getAttribute("href")).toBe("/lahore");
    expect(screen.getByRole("link", { name: "Cinepax Ocean Mall" }).getAttribute("href")).toBe(
      "/cinemas/cinepax-ocean-mall",
    );
    expect(text).toMatch(
      /Cinema Ki Wadi uses TMDB and the TMDB APIs but is not endorsed, certified, or otherwise approved by TMDB/,
    );
    expect(text).toMatch(/no ads, no tracking, no ticket sales/);
    // The page no longer explains the API (owner, 2026-12-24; rulebook GR-NF-32).
    expect(text).not.toMatch(/\/api\/v1/);
    expect(screen.getByRole("link", { name: CONTACT_EMAIL }).getAttribute("href")).toBe(
      `mailto:${CONTACT_EMAIL}`,
    );
    expect(container.querySelector("img")).toBeNull(); // no image requests (§11.3.4)
  });

  it("ends with More from Wadi: the other launched sites by name, never this one (GR-UI-8)", async () => {
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new Error("down"))),
    );
    const { container } = render(await AboutPage(PROPS));
    const last = [...container.querySelectorAll("main section")].at(-1)!;
    expect(last.querySelector("h2")?.textContent).toBe("More from Wadi");
    expect([...last.querySelectorAll("a")].map((a) => [a.textContent, a.href])).toEqual([
      ["Mobile ki Wadi", "https://mobile.wadi.pk/"],
      ["Tekken ki Wadi", "https://tekken.wadi.pk/"],
      ["Internet ki Wadi", "https://internet.wadi.pk/"],
    ]);
  });

  it("API down → the page still renders, without the coverage list", async () => {
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new Error("down"))),
    );
    render(await AboutPage(PROPS));
    expect(screen.getByRole("heading", { level: 1 }).textContent).toMatch(/^About /);
    expect(screen.queryByRole("heading", { name: "Cities and cinemas covered" })).toBeNull();
  });

  it("names the site once in its title (the layout template is bypassed)", async () => {
    expect((await aboutMetadata(PROPS)).title).toEqual({ absolute: `About ${SITE_NAME}` });
  });
});

describe("/privacy", () => {
  it("says what the site does", async () => {
    const { container } = render(await PrivacyPage(PROPS));
    const text = container.textContent ?? "";
    expect(text).toMatch(/only when you press “Use my location”/);
    expect(text).toMatch(/never sent to Cinema Ki Wadi or anyone else: no request contains them/);
    expect(text).toMatch(/local storage/);
    expect(text).toMatch(/no analytics, no advertising and no third-party scripts/);
    expect(text).toMatch(/a cookie called wadi_lang/);
    expect(text).not.toMatch(/no cookies/i);
    expect(text).toMatch(/Poster images load from Cloudflare \(a workers\.dev address\)/);
    expect(container.querySelector("img")).toBeNull();
  });

  it("matches the code: no cookie but the language switch's, no analytics, no third-party scripts in the web source", () => {
    const files: string[] = [];
    const walk = (dir: string): void => {
      for (const name of readdirSync(dir)) {
        const path = join(dir, name);
        if (statSync(path).isDirectory()) walk(path);
        else if (/\.(tsx?|css)$/.test(name)) files.push(path);
      }
    };
    walk(join(__dirname, "..", "src"));
    const offenders = files.filter((f) => {
      const src = readFileSync(f, "utf8");
      return (
        (/document\.cookie\s*=/.test(src) && !f.endsWith("LanguageScript.tsx")) ||
        /googletagmanager|google-analytics|gtag\(|@vercel\/analytics|plausible|posthog|sentry/i.test(
          src,
        ) ||
        /<script[^>]+src=/.test(src) ||
        /next\/script/.test(src)
      );
    });
    expect(offenders).toEqual([]);
    const pkg = JSON.parse(readFileSync(join(__dirname, "..", "package.json"), "utf8"));
    expect(Object.keys(pkg.dependencies)).toEqual(
      expect.not.arrayContaining(["@vercel/analytics", "@vercel/speed-insights"]),
    );
  });
});

describe("/terms", () => {
  it("links the Wadi terms and adds what is particular to showtimes", async () => {
    const { container } = render(await TermsPage(PROPS));
    const text = container.textContent ?? "";
    expect(screen.getByRole("link", { name: "Wadi Terms of Service" }).getAttribute("href")).toBe(
      "https://auth.wadi.pk/terms",
    );
    expect(text).toMatch(/A cinema can change or cancel a show at any time/);
    expect(text).toMatch(/We do not sell tickets or take payments/);
    expect(screen.getByRole("link", { name: CONTACT_EMAIL })).toBeTruthy();
    expect(container.querySelector("img")).toBeNull();
  });
});

describe("/status", () => {
  const STATUS = [
    {
      id: "cinestar-township-lahore",
      name: "CineStar Township",
      city: "lahore",
      status: "ok",
      lastSuccessAt: "2026-11-30T14:08:00.000Z",
      lastScrapedAt: "2026-11-30T14:08:00.000Z",
      runs: [
        { job: "full", status: "ok", startedAt: "2026-11-30T14:07:00.000Z", errors: [] },
        {
          job: "full",
          status: "drift",
          startedAt: "2026-11-30T13:07:00.000Z",
          errors: [{ type: "SchemaDriftError", summary: "vista: no div.film-list" }],
        },
      ],
    },
    {
      id: "cinepax-ocean-mall",
      name: "Cinepax Ocean Mall",
      city: "karachi",
      status: "blocked",
      runs: [],
    },
  ];

  it("a table, one row per cinema: state in words, last success, showtimes as of, runs", async () => {
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    const fetchMock = vi.fn(() => Promise.resolve(Response.json({ data: STATUS, meta: {} })));
    vi.stubGlobal("fetch", fetchMock);
    render(await StatusPage(PROPS));
    expect(screen.getByRole("link", { name: "CineStar Township" }).getAttribute("href")).toBe(
      "/cinemas/cinestar-township-lahore",
    );
    const heads = screen.getAllByRole("columnheader").map((th) => th.textContent);
    expect(heads).toEqual(["Cinema", "State", "Last successful update", "Showtimes as of"]);
    const rows = screen.getAllByRole("row").slice(1);
    expect(rows).toHaveLength(2);
    const [lahore, karachi] = rows.map((r) => r.textContent ?? "");
    expect(lahore).toMatch(/Schedule may be outdated/);
    expect(lahore).toMatch(/7:08 PM PKT.*7:08 PM PKT/);
    expect(karachi).toMatch(/Blocked by the site/);
    expect(karachi).toMatch(/KarachiBlocked by the siteNot yetNot yet$/);
    expect(screen.getByText(/\(SchemaDriftError: vista: no div\.film-list\)/)).toBeTruthy();
    expect(fetchMock).toHaveBeenCalledWith("https://api.example.test/api/v1/status", {
      next: { revalidate: 0 }, // never an old copy from Next (QA-04)
      signal: expect.any(AbortSignal),
    });
  });

  it("API down → a message", async () => {
    vi.stubEnv("API_ORIGIN", "https://api.example.test");
    vi.stubGlobal(
      "fetch",
      vi.fn(() => Promise.reject(new Error("down"))),
    );
    render(await StatusPage(PROPS));
    expect(screen.getByText(/^The status is not available right now\./)).toBeTruthy();
  });
});
