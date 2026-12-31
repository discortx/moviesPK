import { sitemapXml } from "../../lib/sitemap";

/**
 * `/sitemap.xml`, which `next.config.ts` rewrites to this address (QA-03).
 *
 * Not `app/sitemap.ts`: on Vercel, Next 16.4 ships any page built ahead whose address ends in
 * `/sitemap.xml` as a plain file and drops its `revalidate`, so the live sitemap stayed as it
 * was at the last deployment (vercel/next.js issue 99055, fixed in 16.5.0). That includes
 * `app/sitemap.xml/route.ts`. After the upgrade this can go back to `app/sitemap.ts`.
 *
 * Rebuilt at most hourly. An error is not caught here, so a failed rebuild keeps the last good
 * XML. No `Cache-Control` either: Next adds the one for a rebuilt page only when there is none.
 */
export const revalidate = 3600;

export async function GET(): Promise<Response> {
  return new Response(await sitemapXml(), { headers: { "Content-Type": "application/xml" } });
}
