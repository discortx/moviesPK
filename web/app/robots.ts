import type { MetadataRoute } from "next";
import { siteUrl } from "@/lib/site";

/** /robots.txt: tells search engines which pages they may read. */
export default function robots(): MetadataRoute.Robots {
  return {
    rules: { userAgent: "*", allow: "/", disallow: "/api/" },
    sitemap: `${siteUrl()}/sitemap.xml`,
  };
}
