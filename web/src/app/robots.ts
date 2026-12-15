import type { MetadataRoute } from "next";
import { absoluteUrl } from "../lib/seo";

/**
 * `/robots.txt` (plan §9.3, P3-10): every page may be crawled except the API (data, not
 * pages) and the test-only routes; `/search` carries `noindex` itself. `/near-me` is a 308
 * redirect to `/cinemas?near=1`, whose canonical is `/cinemas`.
 */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: [{ userAgent: "*", allow: "/", disallow: ["/api/", "/e2e/"] }],
    sitemap: absoluteUrl("/sitemap.xml"),
  };
}
