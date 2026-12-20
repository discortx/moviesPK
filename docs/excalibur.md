# Excalibur for cinema listings

MoviesPK includes the private direct HTTP runtime from Excalibur v1.2.2.
Keep this repository private. No additional GitHub token or separate checkout
is required. The other engines are excluded.

## Local setup

From the repository root in PowerShell with Node.js, npm, the scraper virtual
environment and `SCRAPER_USER_AGENT` configured, run a dry test.

```powershell
npm.cmd ci --prefix vendor/excalibur --ignore-scripts --no-audit --no-fund
$env:MOVIESPK_EXCALIBUR_DIR = (Resolve-Path vendor/excalibur).Path
scraper\.venv\Scripts\python.exe -m moviespk_scraper run --job full --cinema cinepax-amanah-mall --dry-run
```

Unset the variable with `Remove-Item Env:MOVIESPK_EXCALIBUR_DIR` to return to
the standard transport. Offline fixtures always take precedence.

## GitHub Actions rollout

The full and canary workflows keep their existing schedules and Cloudflare
dispatches. Both use the standard transport until `EXCALIBUR_ENABLED` is set
to `true` or a manual run selects `test_excalibur`.

1. From the workflow branch, dispatch `scrape-full.yml` and `scrape-canary.yml`
   with `test_excalibur=true`. Tests and runs outside main use the dev
   environment, force a dry run and skip index creation. Check that listing requests
   report `transport: excalibur`, all enabled cinemas finish successfully and
   the canary reports no new failures.
2. After review and merge, set the Actions variable `EXCALIBUR_ENABLED=true`
   for the selected environment to switch subsequent scheduled runs. Leave
   `MOVIESPK_SEATS_ENABLED` unset or false during the seat pause.

For rollback set `EXCALIBUR_ENABLED=false`. A failed engine install stops
the job before database changes. The shared action installs locked dependencies
without package scripts. See `vendor/excalibur/README.md` for updates.

## Request handling

Omit `--cinema` to run every enabled cinema. The same transport also handles
listing requests in canary runs. Enabling the transport leaves each cinema's
existing schedule and enabled flag unchanged.

| Source | Requests handled by Excalibur |
| --- | --- |
| Cinepax | Movies and advance booking JSON |
| CineStar, Universal and CUE | Vista cinema details pages |
| The Arena and CineGold | Schedule forms by date, branch and lounge |
| Nueplex | Branch selection, home page and daily showtime forms |
| Chalo | Daily branch listings |

The first listing starts one Node process for the job. Requests share Node's
HTTP connection pool. A request ID matches each response to its cinema, so
different hosts can finish out of order. MoviesPK still controls robots checks,
throttling, retries, redirects and validators. A worker crash or a 35-second
bridge timeout fails pending requests. The next attempt starts a fresh worker.
Individual fetch errors leave the worker running. Closing the client stops it.

MoviesPK supplies form bodies through the direct engine's fetch hook. Only Nueplex needs its anonymous
branch cookie, isolated by the adapter for each cinema. Listing failures follow
the normal retry policy. Robots, terms, binary downloads and unlisted URLs
use HTTPX. Check the `transport` field in `http.request` logs to confirm routing.

## Temporary seat pause

The scraper CLI and API default to seats off. The CLI disables seat handling
for every cinema before full and canary runs. Cinepax includes counts in its
listings, but the adapter ignores them. Refreshed shows get an unknown status
and the canary skips seat freshness checks. The API also masks earlier records
as `seatsEnabled: false` and `seats: { status: "unknown" }`.

To resume, set `MOVIESPK_SEATS_ENABLED=true` in the scraper environment, run
a successful full refresh, then set the same variable in the API environment
and restart it. Per-cinema permissions still apply. The website's independent
`SEATS_ENABLED` switch in `web/src/lib/site.ts` stays off until explicitly changed.
