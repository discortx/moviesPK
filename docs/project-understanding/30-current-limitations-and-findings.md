# Findings for owner review

Confidence refers to reading this checkout. Confirmed code paths do not establish that any visitor was affected. The suggested investigations are separate from the work performed. No fixes or external checks were made.

## Data and user experience

Finding and evidence | Assessment and possible impact | Suggested next investigation
---|---|---
[Nueplex](../../scraper/src/moviespk_scraper/adapters/nueplex.py) list_movies calls _shows with seven days. [Runner](../../scraper/src/moviespk_scraper/runner.py) asks for movies first. The cached result ignores the later days argument | High, confirmed path. The requested 14-day collection can miss later published dates | Replay a source listing with more than seven selectable dates and compare calls and output
[CLI](../../scraper/src/moviespk_scraper/cli.py) and [sync](../../scraper/src/moviespk_scraper/pipeline/sync_cinemas.py) apply the whole cinema configuration even on a filtered writing full job | High, confirmed. An operator investigating one cinema could change unrelated branch enablement | Review the whole YAML diff before a targeted run and verify in a disposable database
[Upserts](../../scraper/src/moviespk_scraper/pipeline/upsert.py) set nowShowing true. No corresponding false reset was identified despite [purge commentary](../../scripts/purge_cinema.py) | High for observed writes, uncertain outside this repository. Reports using that flag alone may overcount. Public lists rely on shows | Compare a synthetic film after its last screening against actual API query criteria
[MovieGrid](../../web/src/components/MovieGrid.tsx) builds the detail query using the city only | High, confirmed link shape. A visitor on a later date may have to reselect it | Check expected product behavior on a later-day film and return navigation
[DateTabs](../../web/src/components/DateTabs.tsx) validDate compares strings while [API](../../api/src/lib/dates.ts) has calendar logic | Medium, suspected inconsistency on manually entered query values. A string in range can still be invalid | Compare a malformed in-range day in browser and API unit cases
[Seat gate](../../web/src/lib/site.ts), API masking and scraper collection are independent | High, intentional partial feature. An operator can see evidence without public labels | Check source reliability and all gates before making any public promise
Chalo Central Park lacks a dedicated directory in [saved captures](../../scraper/tests/fixtures) | High for directory absence. Shared adapter tests may miss branch-specific markup | Review branch coverage against existing samples and permission evidence
[Runner](../../scraper/src/moviespk_scraper/runner.py) contains historical stage descriptions and [Urdu copy](../../web/src/messages/pages.ur.ts) still uses draft language | High, stale comments. Images and alerts are wired in CLI and URDU_LIVE is true | Reconcile comments with the release record in a later maintenance change

## Operations and trust

Finding and evidence | Assessment and possible impact | Suggested next investigation
---|---|---
[Vendor notice](../../vendor/excalibur/README.md) requires private handling while [cost audit](../infrastructure-and-legal-audit.md), keepalive and [watch tool](../../scripts/watch_day.mjs) assume a public repository | High, confirmed assumptions conflict. Actual visibility unknown. Confidentiality, anonymous reads and included minutes may differ | Verify owner permissions, visibility and account usage before publishing or sharing material
[Security audit](../security.md) records shared Atlas users across databases | High for historical record. Actual isolation unverified. Wrong target can cross environments | Review grants and effective target names without copying credentials
[Image deployment](../../.github/workflows/deploy-images-worker.yml) uses production environment for dev deploy before images-approval | High, confirmed. Approval gates the later job, while credential use already occurs for dev | Verify branch restrictions, deploy scope and review policy separately
[Export](../../.github/workflows/export.yml) lacks the full job's off-main dev override | High for YAML, actual exposure depends on protections. A manual run can select the configured environment | Review protected branches and artifact access
[clean_body](../../scraper/src/moviespk_scraper/core/redact.py) returns original bytes for malformed JSON | High for code, suspected disclosure only. A capture can bypass normal field filtering | Review retention and permissions privately and exercise a synthetic malformed response
[load_export](../../scraper/src/moviespk_scraper/services/export.py) compares a checksum only when the manifest supplies a string | High, confirmed conditional check. [Restore](../../scripts/restore_export.py) describes stronger validation and uses replacement writes | Verify every digest independently before rehearsal. Test incomplete manifests in isolation
[Clock](../../cron-worker/src/index.ts) and native schedules can dispatch adjacent or simultaneous jobs | High for configuration. Duplicate work and delayed pending jobs can affect quotas and freshness | Compare accepted dispatches to actual starts and completions over a representative window
[Health monitor](../../scripts/healthcheck.py) uses newest success and skips unavailable image samples | High, intentional scope. Green aggregate checks can hide a single stale cinema or missing art | Compare per-cinema canary findings and image coverage separately
[Infrastructure](../infrastructure.md) contains an earlier dev image-base instruction while [launch](../launch.md) records production art | High, dated snapshots differ. A stale copied setting could point to the wrong bucket | Match build, public base and actual binding. No live verification performed
[Nearby and cinema detail](../../api/src/routes/cinemas.ts) have no corresponding direct data request identified in the current web UI | Medium, possible maintenance overhead. External API consumers unknown | Check supported API commitments before considering removal

See [troubleshooting](28-troubleshooting-guide.md) for safe inspection and [verification limits](35-documentation-verification-report.md).
