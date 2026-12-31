import type { NextConfig } from "next";
import { HOME_REWRITE, LANGUAGE_COOKIE, localeRewrites, urduEnabled } from "./src/lib/locale";

/**
 * Content-Security-Policy (plan §12.3, P4-02). `img-src`: the page itself, `data:` and the
 * image host from `NEXT_PUBLIC_IMAGE_BASE` at build time, and no other origin (P3-14); the
 * kill switch (`NEXT_PUBLIC_IMAGES_ENABLED=false`) or no base leaves the host out.
 * Everything else is same-origin.
 *
 * `script-src` allows `'unsafe-inline'` (owner decision 2026-12-02): the App Router writes
 * page data as inline <script> tags, so `script-src 'self'` blocks hydration (tested: every
 * route, no interactivity, also with experimental SRI, which covers external files only).
 * Nonces would need dynamic rendering on every page and end ISR and page caching. No
 * outside script origin is allowed; the site renders no user-written HTML, React escapes
 * text and scraped text is stripped of HTML at ingestion (§12.3). `'unsafe-eval'` only in
 * `next dev`.
 */
export function contentSecurityPolicy(): string {
  const base = process.env.NEXT_PUBLIC_IMAGE_BASE?.trim();
  const enabled = process.env.NEXT_PUBLIC_IMAGES_ENABLED !== "false";
  const host = base && enabled ? new URL(base).origin : null;
  const dev = process.env.NODE_ENV === "development";
  return [
    "default-src 'self'",
    `script-src 'self' 'unsafe-inline'${dev ? " 'unsafe-eval'" : ""}`,
    "style-src 'self'",
    ["img-src 'self'", host, "data:"].filter(Boolean).join(" "),
    "font-src 'self'",
    "connect-src 'self'",
    "object-src 'none'",
    "base-uri 'self'",
    "form-action 'self'",
    "frame-ancestors 'none'",
    "upgrade-insecure-requests",
  ].join("; ");
}

// cacheComponents stays OFF: the plan's ISR model (plan §9.3) relies on the
// `revalidate` and `dynamicParams = false` segment configs, which Next 16
// removes when Cache Components is enabled.
const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Only the E2E kill-switch build (e2e/serve.mjs) sets this, so two builds can coexist.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  async headers() {
    return [
      {
        source: "/:path*",
        headers: [
          { key: "Content-Security-Policy", value: contentSecurityPolicy() },
          { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
          { key: "X-Content-Type-Options", value: "nosniff" },
          { key: "X-Frame-Options", value: "DENY" },
          { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(self)" },
        ],
      },
      // The Wadi footer art (legs/wadi-footer): every URL carries a content hash.
      {
        source: "/wadi/:file*",
        headers: [{ key: "Cache-Control", value: "public, max-age=31536000, immutable" }],
      },
    ];
  },
  // design.md §0.6: Near me is part of /cinemas now. 308 (permanent), so links and bookmarks
  // move over; `near=1` focuses "Use my location" there, and never asks for it on load.
  async redirects() {
    return [
      { source: "/near-me", destination: "/cinemas?near=1", permanent: true },
      ...(urduEnabled()
        ? [
            { source: "/ur/near-me", destination: "/ur/cinemas?near=1", permanent: true },
            // Someone who chose Urdu and opens the home address themselves (typed, a bookmark:
            // `none`) gets the Urdu home page. A link, from here or elsewhere, always opens in
            // the language it was shared in.
            {
              source: "/",
              has: [
                { type: "cookie" as const, key: LANGUAGE_COOKIE, value: "ur" },
                { type: "header" as const, key: "sec-fetch-site", value: "none" },
              ],
              destination: "/ur",
              permanent: false,
            },
          ]
        : []),
      // English pages have one address each, the plain one (lib/locale.ts).
      { source: "/en/:path*", destination: "/:path*", permanent: true },
    ];
  },
  // Plan §11.3: never use Vercel Image Optimization.
  images: { unoptimized: true },
  // Plan §9.2, P1-16: browser API calls stay same-origin; the rewrite goes to the API
  // project's production domain, where its Vercel-CDN-Cache-Control responses are edge-cached.
  // The rest map the public addresses to the two languages' pages (design.md §0.6, M26).
  async rewrites() {
    const origin = process.env.API_ORIGIN?.replace(/\/+$/, "");
    return {
      beforeFiles: [HOME_REWRITE],
      afterFiles: [
        // Before localeRewrites, whose last line takes every address left (app/sitemap-feed).
        { source: "/sitemap.xml", destination: "/sitemap-feed" },
        ...(origin ? [{ source: "/api/:path*", destination: `${origin}/api/:path*` }] : []),
        ...localeRewrites(urduEnabled()),
      ],
      fallback: [],
    };
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
