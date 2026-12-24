import { afterEach, describe, expect, it, vi } from "vitest";
import nextConfig, { contentSecurityPolicy } from "../next.config";

/** P4-02: the web CSP and security headers (plan §12.3). */

function directives(csp: string): Map<string, string[]> {
  return new Map(
    csp
      .split(";")
      .map((d) => d.trim().split(/\s+/))
      .filter((parts) => parts[0])
      .map(([name, ...values]) => [name!, values]),
  );
}

/** Every source that is an origin (scheme://host), across all directives. */
function externalOrigins(csp: string): string[] {
  return [...directives(csp).values()].flat().filter((v) => /^[a-z]+:\/\//i.test(v));
}

afterEach(() => {
  vi.unstubAllEnvs();
});

describe("Content-Security-Policy", () => {
  it("the image host is the only external origin, and only in img-src", () => {
    vi.stubEnv("NEXT_PUBLIC_IMAGE_BASE", "https://moviespk-img.moviespk.workers.dev/img");
    vi.stubEnv("NEXT_PUBLIC_IMAGES_ENABLED", "");
    const csp = contentSecurityPolicy();
    expect(externalOrigins(csp)).toEqual(["https://moviespk-img.moviespk.workers.dev"]);
    expect(directives(csp).get("img-src")).toEqual([
      "'self'",
      "https://moviespk-img.moviespk.workers.dev",
      "data:",
    ]);
  });

  it("is same-origin everywhere else, with no framing, plugins or foreign forms", () => {
    vi.stubEnv("NEXT_PUBLIC_IMAGE_BASE", "https://img.example.test/img");
    const d = directives(contentSecurityPolicy());
    expect(d.get("default-src")).toEqual(["'self'"]);
    expect(d.get("script-src")).toEqual(["'self'", "'unsafe-inline'"]); // owner decision, see next.config.ts
    expect(d.get("style-src")).toEqual(["'self'"]);
    expect(d.get("connect-src")).toEqual(["'self'"]);
    expect(d.get("font-src")).toEqual(["'self'"]);
    expect(d.get("object-src")).toEqual(["'none'"]);
    expect(d.get("base-uri")).toEqual(["'self'"]);
    expect(d.get("form-action")).toEqual(["'self'"]);
    expect(d.get("frame-ancestors")).toEqual(["'none'"]);
    expect(d.has("upgrade-insecure-requests")).toBe(true);
    expect(d.get("script-src")).not.toContain("'unsafe-eval'"); // only under `next dev`
  });

  it("the kill switch or a missing base leaves no external origin at all", () => {
    vi.stubEnv("NEXT_PUBLIC_IMAGE_BASE", "https://img.example.test/img");
    vi.stubEnv("NEXT_PUBLIC_IMAGES_ENABLED", "false");
    expect(externalOrigins(contentSecurityPolicy())).toEqual([]);
    vi.stubEnv("NEXT_PUBLIC_IMAGES_ENABLED", "");
    vi.stubEnv("NEXT_PUBLIC_IMAGE_BASE", "");
    expect(externalOrigins(contentSecurityPolicy())).toEqual([]);
  });
});

describe("security headers", () => {
  it("every route gets the CSP, Referrer-Policy, nosniff, DENY and Permissions-Policy", async () => {
    const rules = await nextConfig.headers!();
    const all = rules.find((r) => r.source === "/:path*");
    expect(all).toBeDefined();
    const h = Object.fromEntries(all!.headers.map((x) => [x.key, x.value]));
    expect(h["Content-Security-Policy"]).toContain("default-src 'self'");
    expect(h["Referrer-Policy"]).toBe("strict-origin-when-cross-origin");
    expect(h["X-Content-Type-Options"]).toBe("nosniff");
    expect(h["X-Frame-Options"]).toBe("DENY");
    expect(h["Permissions-Policy"]).toBe("camera=(), microphone=(), geolocation=(self)");
  });

  it("the Wadi footer art (content-hashed URLs) is cached for a year, immutable", async () => {
    const rules = await nextConfig.headers!();
    const wadi = rules.find((r) => r.source === "/wadi/:file*");
    expect(wadi?.headers).toEqual([
      { key: "Cache-Control", value: "public, max-age=31536000, immutable" },
    ]);
  });
});

describe("redirects (design.md §0.6)", () => {
  it("/near-me is a permanent (308) redirect to /cinemas?near=1", async () => {
    expect(await nextConfig.redirects?.()).toEqual([
      { source: "/near-me", destination: "/cinemas?near=1", permanent: true },
      { source: "/ur/near-me", destination: "/ur/cinemas?near=1", permanent: true },
      // Only someone who chose Urdu and opens the home address directly (M29).
      {
        source: "/",
        has: [
          { type: "cookie", key: "wadi_lang", value: "ur" },
          { type: "header", key: "sec-fetch-site", value: "none" },
        ],
        destination: "/ur",
        permanent: false,
      },
      // English pages have one public address each (M26).
      { source: "/en/:path*", destination: "/:path*", permanent: true },
    ]);
  });
});
