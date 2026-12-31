import ur from "../src/messages/ur";
import { cleanup, render, screen } from "@testing-library/react";
import { existsSync, readdirSync } from "node:fs";
import { join } from "node:path";
import { afterEach, describe, expect, it, vi } from "vitest";
import nextConfig from "../next.config";
import { Link } from "../src/components/LocaleLink";
import { LocaleProvider } from "../src/features/locale/LocaleProvider";
import { usePathname, useRouter } from "../src/features/locale/navigation";
import { CITIES } from "../src/lib/cities";
import {
  localeOf,
  localeRewrites,
  localPath,
  MISSING,
  splitLocale,
  urduEnabled,
  URDU_LIVE,
} from "../src/lib/locale";

/** The two languages' addresses (design.md §0.6, M26). */

const next = vi.hoisted(() => ({ path: "/", push: vi.fn(), replace: vi.fn(), prefetch: vi.fn() }));
vi.mock("next/navigation", () => ({ usePathname: () => next.path, useRouter: () => next }));

afterEach(() => {
  cleanup();
  vi.unstubAllEnvs();
  vi.clearAllMocks();
});

describe("addresses", () => {
  it("Urdu is the plain address after /ur; English has no prefix", () => {
    expect(localPath("ur", "/")).toBe("/ur");
    expect(localPath("ur", "/?a=1")).toBe("/ur?a=1");
    expect(localPath("ur", "/movies?city=lahore#showtimes")).toBe(
      "/ur/movies?city=lahore#showtimes",
    );
    expect(localPath("en", "/movies?city=lahore")).toBe("/movies?city=lahore");
    expect(localPath("en", "/ur/movies")).toBe("/movies");
    expect(localPath("ur", "/ur/movies")).toBe("/ur/movies");
  });

  it("other sites, anchors, mail and phone links are left alone", () => {
    for (const href of ["https://wadi.pk", "//wadi.pk", "#showtimes", "mailto:a@b.c", "tel:+92"])
      expect(localPath("ur", href)).toBe(href);
  });

  it("splits an address; a name that only starts with ur or en is not a language", () => {
    expect(splitLocale("/ur")).toEqual({ locale: "ur", path: "/" });
    expect(splitLocale("/ur/movies/x")).toEqual({ locale: "ur", path: "/movies/x" });
    expect(splitLocale("/en/lahore")).toEqual({ locale: "en", path: "/lahore" });
    expect(splitLocale("/urban")).toEqual({ locale: "en", path: "/urban" });
    expect(localeOf({})).toBe("en");
  });

  it("every page folder has a rewrite, in both languages", () => {
    const sources = localeRewrites(true).map((r) => r.source);
    const pages = readdirSync(join(__dirname, "../src/app/[locale]"), { withFileTypes: true })
      .filter((d) => d.isDirectory() && !["[city]", "e2e", MISSING].includes(d.name))
      .map((d) => d.name);
    expect(pages.length).toBeGreaterThan(5);
    for (const name of [...pages, ...CITIES.map((c) => c.slug)])
      for (const prefix of ["/", "/ur/"])
        expect(sources.some((s) => s.startsWith(`${prefix}:page(`) && s.includes(name))).toBe(true);
  });

  it("the home address is rewritten before Vercel renames it for a link's background request", async () => {
    const all = await nextConfig.rewrites!();
    if (Array.isArray(all)) throw new Error("rewrites need their beforeFiles list");
    expect(all.beforeFiles).toEqual([{ source: "/", destination: "/en" }]);
    expect(all.afterFiles?.some((r) => r.source === "/")).toBe(false);
    // Then it meets the rest, where the last line answers everything unknown with the 404 page.
    expect(all.afterFiles).toContainEqual({ source: "/en", destination: "/en" });
  });

  it("/sitemap.xml goes to the feed Next can rebuild, ahead of the 404 line (QA-03)", async () => {
    const all = await nextConfig.rewrites!();
    if (Array.isArray(all)) throw new Error("rewrites need their afterFiles list");
    expect(all.afterFiles?.[0]).toEqual({ source: "/sitemap.xml", destination: "/sitemap-feed" });
    // An address ending in sitemap.xml would be shipped as a file that never changes again.
    expect(existsSync(join(__dirname, "../src/app/sitemap-feed/route.ts"))).toBe(true);
    for (const f of ["sitemap.ts", "sitemap.xml"])
      expect(existsSync(join(__dirname, "../src/app", f))).toBe(false);
  });

  it("the public site has no Urdu addresses until the owner turns them on", () => {
    vi.stubEnv("MOVIESPK_E2E", "");
    vi.stubEnv("VERCEL_ENV", "production");
    expect(urduEnabled()).toBe(URDU_LIVE);
    vi.stubEnv("VERCEL_ENV", "preview");
    expect(urduEnabled()).toBe(true);
    expect(localeRewrites(false).some((r) => /^\/ur/.test(r.source))).toBe(false);
  });
});

describe("links and moves keep the language", () => {
  function Probe() {
    const router = useRouter();
    return (
      <>
        <p>{usePathname()}</p>
        <Link href="/movies">Movies</Link>
        <button onClick={() => router.push("/lahore")}>Go</button>
      </>
    );
  }

  it("on an Urdu page", () => {
    next.path = "/ur/cinemas";
    render(
      <LocaleProvider locale="ur" messages={ur}>
        <Probe />
      </LocaleProvider>,
    );
    expect(screen.getByText("/cinemas")).toBeTruthy();
    expect(screen.getByRole("link").getAttribute("href")).toBe("/ur/movies");
    screen.getByRole("button").click();
    expect(next.push).toHaveBeenCalledWith("/ur/lahore");
  });

  it("on an English page, built under its internal /en address", () => {
    next.path = "/en/cinemas";
    render(<Probe />);
    expect(screen.getByText("/cinemas")).toBeTruthy();
    expect(screen.getByRole("link").getAttribute("href")).toBe("/movies");
  });
});
