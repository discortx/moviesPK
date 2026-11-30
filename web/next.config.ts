import type { NextConfig } from "next";

/**
 * CSP `img-src` (plan §11.3.4, P3-14): the page itself, `data:` and the image host taken
 * from `NEXT_PUBLIC_IMAGE_BASE` at build time, and no other origin. With the kill switch
 * (`NEXT_PUBLIC_IMAGES_ENABLED=false`) or no base, the image host is left out as well.
 * Only `img-src` for now; P4-02 adds the rest of the policy (§12.3).
 */
function imgSrc(): string {
  const base = process.env.NEXT_PUBLIC_IMAGE_BASE?.trim();
  const enabled = process.env.NEXT_PUBLIC_IMAGES_ENABLED !== "false";
  const host = base && enabled ? new URL(base).origin : null;
  return ["img-src 'self'", host, "data:"].filter(Boolean).join(" ");
}

// cacheComponents stays OFF: the plan's ISR model (plan §9.3) relies on the
// `revalidate` and `dynamicParams = false` segment configs, which Next 16
// removes when Cache Components is enabled.
const nextConfig: NextConfig = {
  poweredByHeader: false,
  // Only the E2E kill-switch build (e2e/serve.mjs) sets this, so two builds can coexist.
  distDir: process.env.NEXT_DIST_DIR || ".next",
  async headers() {
    return [{ source: "/:path*", headers: [{ key: "Content-Security-Policy", value: imgSrc() }] }];
  },
  // Plan §11.3: never use Vercel Image Optimization.
  images: { unoptimized: true },
  // Plan §9.2, P1-16: browser API calls stay same-origin; the rewrite goes to the API
  // project's production domain, where its Vercel-CDN-Cache-Control responses are edge-cached.
  async rewrites() {
    const origin = process.env.API_ORIGIN?.replace(/\/+$/, "");
    return origin ? [{ source: "/api/:path*", destination: `${origin}/api/:path*` }] : [];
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
