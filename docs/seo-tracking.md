# SEO tracking log

The weekly search log for `plan_seo.md` SEO-25. It has one row per observation. Analytics is off by design (`plan.md` §7.2), so these numbers come only from Google Search Console (property `https://cinema.wadi.pk/`) and Bing Webmaster Tools.

**Rule:** compare each week with the one before. If indexed pages fall, "Crawled, currently not indexed" grows, or the sitemap stops reading "Success", the follow-up comes before any other SEO task.

## Weekly check (about 20 minutes)

1. **Performance:**
   - filter Country = Pakistan, last 7 days compared with the previous 7;
   - record clicks, impressions, CTR and average position;
   - note the top queries and top pages.
2. **Pages:**
   - indexed and not indexed, and the main reasons;
   - watch "Crawled, currently not indexed" (a thin-content signal);
   - "Alternate page with proper canonical" is expected for `?date=`, `?city=` and other `?` variants.
3. **Sitemaps:** status and the number of discovered URLs.
4. **Enhancements:** Breadcrumbs and Movie carousel, once they exist.
5. **Core Web Vitals:** likely "not enough data" for months.
6. **Links:** monthly.
7. **Bing Webmaster:** monthly, for indexed pages and clicks.

Track the brand query ("cinema ki wadi"), plus one city, one cinema and one movie query each for Lahore, Karachi and Islamabad, as they appear in the Performance report. Don't invent volumes or positions: write down only what the reports show.

## Log

| Date | Period | Metric | Target | Actual | Source | Observations | Follow-up (owner) |
|---|---|---|---|---|---|---|---|
| 2026-12-14 | setup | Search Console property | verified | verified (HTML file, #359) | GSC | URL-prefix property `https://cinema.wadi.pk/`. Sitemap `sitemap.xml` submitted. Indexing requested for `/`, `/lahore`, `/karachi`, `/islamabad`. | Keep `web/public/google9e115c007e38cb42.html` |
| 2026-12-14 | setup | Bing Webmaster | verified | imported from GSC | Bing | The sitemap comes with the import. Data can take up to 48 h. | |
| 2026-12-14 | setup | Sitemap URLs | ≈ 60 | | GSC Sitemaps | The live sitemap had 60 URLs on 2026-12-13: home, 11 cities, 24 cinemas, 24 movies. | Check the status after 1–3 days |

## Checkpoints (from `plan_seo.md` §10)

| When | Expect (no guarantee) |
|---|---|
| 2 weeks (≈ 2026-12-28) | Sitemap read. Home and most city pages indexed. The brand query shows the site. |
| 2 months (≈ 2027-02-14) | Most city, cinema and current movie pages indexed. Impressions for "<city> cinema timings" and cinema-name searches. First external links. |
| 6 months (≈ 2027-06-14) | Steady clicks from long-tail city and cinema searches. Some first-page positions for less contested phrasings. |
