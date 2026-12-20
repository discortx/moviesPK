# Excalibur for cinema listings

MoviesPK can use the direct HTTP engine from a separate, trusted Excalibur v1.2.2
checkout. The checkout stays outside the public repository. The integration
uses a private TypeScript module, so review and retest the bridge before upgrading.

## Local setup

From the MoviesPK root in PowerShell, with Node.js, npm, the scraper virtual
environment and the usual `SCRAPER_USER_AGENT` configured, run the following
once if the sibling checkout is missing.

```powershell
git clone --depth 1 --branch v1.2.2 https://github.com/masadawan99/Excalibur.git ..\Excalibur
npm.cmd ci --prefix ..\Excalibur --ignore-scripts --no-audit --no-fund
```

Enable it for the current shell and verify one branch without database writes.

```powershell
$env:MOVIESPK_EXCALIBUR_DIR = (Resolve-Path ..\Excalibur).Path
scraper\.venv\Scripts\python.exe -m moviespk_scraper run --job full --cinema cinepax-amanah-mall --dry-run
```

Unset the variable with `Remove-Item Env:MOVIESPK_EXCALIBUR_DIR` to return to
the standard transport. Offline fixtures always take precedence.

## GitHub Actions rollout

The full and canary workflows keep their existing schedules and Cloudflare
dispatches. Both use the standard transport until `EXCALIBUR_ENABLED` is set
to `true` or a manual run selects `test_excalibur`.

1. Set the Actions secret `EXCALIBUR_READ_TOKEN` in MoviesPK or the selected
   scrape environment. Use a credential limited to reading Excalibur contents.
   Only the private checkout needs it. Keep the private source out of MoviesPK.
2. From the workflow branch, dispatch `scrape-full.yml` and `scrape-canary.yml`
   with `test_excalibur=true`. The test option forces a dry run and skips index
   creation. Runs outside main are also dry runs. Check that listing requests
   report `transport: excalibur`, all enabled cinemas finish successfully and
   the canary reports no new failures.
3. After review and merge, set the Actions variable `EXCALIBUR_ENABLED=true`
   for the selected environment to switch subsequent scheduled runs. Leave
   `MOVIESPK_SEATS_ENABLED` unset or false during the seat pause.

For rollback set `EXCALIBUR_ENABLED=false`. A missing token or failed install
with Excalibur enabled stops the job before database changes. The shared
action pins the private checkout to v1.2.2 and installs locked dependencies
without package scripts. Upgrade the pin and Python version check together.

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

MoviesPK starts a Node process for each listing and supplies the original form
body through the direct engine's fetch hook. It controls robots checks,
throttling, retries, redirects and validators. Only Nueplex needs its anonymous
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
