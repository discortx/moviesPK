# Troubleshoot from the symptom

Record the time in PKT, selected date, city, cinema ID, movie slug and affected language. Use saved responses, logs or screenshots first. Remove personal data and credentials before sharing. The recovery column describes separately authorized actions. Live checks consume resources and reruns can change records.

Symptom | Plausible cause and source | Inspect without changing data | Recovery decision
---|---|---|---
Home loads but lists are empty | Missing [API origin](../../web/src/lib/api.ts), wrong deployment or genuinely empty day | Compare recorded page, request status, city and PKT date. A 200 with empty data differs from a failed fetch | Correct configuration in its owning project or allow a successful collection to populate the day
Direct API works but browser fails | [Rewrite or headers](../../web/next.config.ts) | Check whether request uses same origin and whether the deployed build included the rewrite | Rebuild the affected web project after review
One branch vanished | [Configuration sync](../../scraper/src/moviespk_scraper/pipeline/sync_cinemas.py), blocked source or invalid output | Compare enabled flag, source evidence, last run, accepted counts and guards | Resolve permission question before live retry. Use saved fixture to investigate parser changes
Later dates empty | [Adapter window](12-cinema-specific-scrapers.md), source horizon or midnight handling | Compare listed source dates, stored UTC, PKT label and requested day | Verify intended window with fixture coverage before changing a parser
Film appears under wrong title | [Matcher](../../scraper/src/moviespk_scraper/pipeline/match.py) or overly broad alias | Compare normalized key, cinema scope, year and review suggestion | Review a narrowly scoped alias and follow subsequent relink
Good film, wrong poster | Artwork override, copied key or [old reference](14-cloudflare-r2-storage.md) | Compare movie ID, key stem, copied showtime reference, width and host | Correct art source before authorizing a rebuild. Immutable old URLs can remain cached
All posters missing | Build switch, base, policy, quota or binding | No request suggests disabled art. 404 suggests path or missing key, 503 suggests R2, 1027 indicates the recorded quota case | Review [Worker](15-workers-and-image-delivery.md) deployment and usage. Placeholder switch requires new web build
Seat labels absent | [Site switch](../../web/src/lib/site.ts) off, upstream evidence unknown | Check all three gates and provider coverage | Treat as expected while disabled. Never infer sold out
Nearby order unexpected | [Saved choice](../../web/src/features/location/storage.ts), permission or city centroid | Identify GPS versus selected city and distance estimate | User can forget local choice or choose a city. Avoid requesting coordinates in support
One visit looks stale | Multiple [caches](18-caching-and-performance.md) or fallback | Compare generated time, cached response age and last successful scrape | Allow appropriate revalidation before considering a collection rerun
All data stale | [Dispatch](../../cron-worker/src/index.ts), Actions backlog or database | Compare scheduled time, dispatch status, accepted workflow, job outcome and newest success | Restore the failed scheduling or access path before a controlled run
Canary green but issue open | [Finding vs execution](../../scraper/src/moviespk_scraper/pipeline/canary.py) | Check issue state marker and last comparable observation. Low-count check needs eight successful counts | Correct underlying problem, confirm next non-skipped observation resolves it
API health 503 | [Connection or ping](../../api/src/db.ts) | Inspect configuration presence, database name, region and saved provider errors | Restore service or correct access. Restoring a backup does not repair a network failure
Deploy failed | [Build, approval or smoke test](21-deployment-and-infrastructure.md) | Identify last published revision separately for each project | Revert affected release only. Check prior response contract before rolling back
Export unavailable | [Artifact expiry](../../.github/workflows/export.yml) or upload failure | Identify database name, run date, files and manifest | Locate an intact permitted export and rehearse on disposable storage

See the [owner guide](32-project-owner-maintenance-guide.md) and [original incident runbook](../runbook.md) before escalating from inspection to intervention.
