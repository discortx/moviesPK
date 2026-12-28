# Operating costs and outside services

The owner chose a non-commercial design intended to fit free allowances. The repository specifically accepts residual R2 spending risk. A budget forecast, a usage observation and a provider limit answer different questions.

All numbers below come from the [infrastructure audit](../infrastructure-and-legal-audit.md) and [Cloudflare review](../free-tier-verification.md) dated 23 November 2026 unless otherwise stated. These are historical planning figures. Current terms, usage, repository visibility and billing were not checked.

Service | What uses the allowance | Recorded constraint and likely failure | What to review
---|---|---|---
Atlas Free | Data, indexes, pooled connections, queries, scraping and backups | 512 MB, 500 connections, 100 operations/s, 10 GB each direction over rolling seven days. Queueing, slowdown or storage pressure. Inactivity pause described after 30 days | Canary storage warning at 70%, TTL indexes, query volume and pool counts
Vercel Hobby | Page generation, functions, CDN requests and transfers across web and API | 1 million function calls, 4 CPU hours, 360 GB-hours memory, 100 GB fast data and 10 GB origin transfer monthly in audit. Possible service pause | Check both projects, cache hits and bandwidth. Images normally go elsewhere
Cloudflare Workers Free | Image requests and scheduled dispatch work | 100,000 requests/day planning limit. Image monitor recognizes 1027. Review records reset at 00:00 UTC, 05:00 PKT | Compare account and Worker graphs. Do not assume a cache hit is free against every metric
R2 Standard | Object size over time, uploads and lists (A), reads and HEAD (B) | 10 GB-month, one million A and ten million B monthly. Historical excess rates $0.015 per GB-month, $4.50 per million A and $0.36 per million B | Check combined dev and production billable usage, object churn, cache misses, alerts and subscriptions
GitHub Actions and API | Runner time, artifacts, dispatch calls, Issues, keepalive and reports | Audit assumes public standard-runner minutes, 1–90 day artifact retention and a public inactivity rule at 60 days. Private plan allowance and charges unknown | Verify visibility before budgeting. Duplicate dispatches increase work. Check token expiry and quota errors
TMDB | Searches, details, configuration and artwork downloads | Audit cites roughly 40 requests/s upper guidance, 429 and six-month caching terms. Attribution and non-commercial status matter | [Client](../../scraper/src/moviespk_scraper/services/tmdb.py) limits starts to five/s per shared client and retries transient errors. Review [retention](17-data-lifecycle-and-business-rules.md)
Cinema sites | Listing, robots and terms requests | No uniform entitlement or price in source. Refusal, source changes or timeouts can reduce coverage | Respect evidence, per-host limits and circuit breakers. Avoid repeated live diagnostics

[Storage code](../../scraper/src/moviespk_scraper/services/r2.py) limits each object to 1 MiB and each run to 200 uploads. That does not cap monthly reads, repeated runs or total storage. The [capacity record](../capacity.md) dated 2 December projected 7,708 average daily image requests at 50,000 monthly views and about 63 MB stored. It separately recorded 130 Worker invocations over seven days. Those are different metrics. The record calls for reassessment above half of a planning allowance.

## Other external relationships

Google Maps directions are outbound links built from cinema name and address. The site does not supply a Maps API key there. Booking and trailer destinations can receive visits independently. Domain routing uses the owner's DNS arrangement. Search verification assets and [SEO log](../seo-tracking.md) concern discovery. Browser geolocation depends on browser permission and device services. Brand regeneration can fetch fonts. npm, Python package repositories, GitHub actions, container registries, Mongo binary and Chromium downloads affect build reliability. Their current terms and any owner account costs are unknown.

Compare [usage and recovery checks](32-project-owner-maintenance-guide.md) with the [automation timeline](16-cron-jobs-and-scheduled-automation.md) before attributing a spike to visitors.
