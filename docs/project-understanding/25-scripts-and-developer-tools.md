# Tools an operator may encounter

Unless a package is named, paths below start at the repository root. Python utilities that import moviespk_scraper need that package available. Database tools generally take MONGODB_URI_SCRAPER and MONGODB_DB. Consult [configuration](19-configuration-and-environment-variables.md) before using any tool. These are descriptions, not commands run during review.

## Local evidence and generation

- [gen_constants.py](../../scripts/gen_constants.py) reads scraper/config/cities.yml. CI uses --check to fail on drift. Without it a developer rewrites shared/constants/cities.json. Review the generated diff with the source change.
- [audit_listing_seats.mjs](../../scripts/audit_listing_seats.mjs) uses web's Playwright installation and Chromium to inspect saved schedules. Optional first argument replaces the fixtures root. It counts evidence at screening selectors without booking clicks. This browser utility is separate from production collection.
- [seat_dashboard.py](../../scripts/seat_dashboard.py) accepts a JSON file or folder of seat-coverage.json reports and an output .html path outside the checkout. It removes pilotScreenings, selects report fields and embeds escaped JSON into [the HTML template](../../scripts/seat-coverage.html). Full workflow uses runner temp. Treat output as private.
- [wadi-mark.mjs](../../web/scripts/wadi-footer/wadi-mark.mjs) runs via npm run brand:mark in web. It consumes a name, accent, ground, ridge artwork and font outlines. It may download and cache a font. --public, --module and --cache set output locations. Generated files include public/wadi/mark.svg and src/components/wadi/mark.generated.ts. Preview format can write SVG to stdout. This can change shipped branding.
- [dev-mongo.mjs](../../api/scripts/dev-mongo.mjs) runs via npm run mongo:dev in api and starts a loopback Mongo process. May fetch a binary. [serve.mjs](../../web/e2e/serve.mjs) starts the mock or selected API connection and builds test sites. [mock-api.mjs](../../web/e2e/mock-api.mjs) supplies synthetic responses on MOCK_API_PORT.

## Contacting a source or service

Tool | Caller, arguments and destination | Effects
---|---|---
[snapshot_evidence.py](../../scripts/snapshot_evidence.py) | Owner supplies --cinema and --paths, optional --base-url, --terms-url and --user-agent | Live robots and permitted terms reads. Evaluates paths without fetching each listing. Prints YAML evidence for review
[capture_fixture.py](../../scripts/capture_fixture.py) | Developer supplies --cinema and optional repeated --path, --out-root and --user-agent | Uses the real source client. Writes captured bodies and manifest including robots evidence for offline replay. Inspect redaction before sharing
[check_image_cache.sh](../../scripts/check_image_cache.sh) | Operator supplies Worker base then real sized object key | Live repeated requests including negative cases. Prints performance table rows and fails unmet expectations. Consumes traffic
[smoke-images-worker.sh](../../.github/scripts/smoke-images-worker.sh) | Image deployment supplies target base | Live status and header assertions using missing and rejected inputs. Failure stops subsequent dependent jobs
[watch_day.mjs](../../scripts/watch_day.mjs) | Manual launch observation, no arguments | Fixed production site, API, Worker and anonymous GitHub reads. Prints freshness, runs, open issues and poster evidence. Private repo access can fail
[ops_report.py](../../scripts/ops_report.py) | Owner supplies --since UTC, optional --until and --repo, optional GITHUB_TOKEN | Reads GitHub runs and issues and prints Markdown including longest successful-run gap. No repository edit
[healthcheck.py](../../scripts/healthcheck.py) | Hourly monitor with SITE_URL, API_URL and IMAGE_BASE. --retry-after defaults 120 seconds | Live reads. Can post and close issues. --dry-run prints instead of posting
[keepalive.py](../../scripts/keepalive.py) | Monthly workflow with repository and token | --dry-run lists scheduled workflows locally. Normal mode changes enablement and opens or comments on an owner maintenance issue

## Data-changing tools

1. [create_indexes.js](../../scripts/create_indexes.js) is called by writing full jobs and normally by restore. It creates or verifies named indexes and prints the list. Existing incompatible definitions can fail. TTL indexes allow later deletion. The URI fallback chain matters.
2. [seed_dev.py](../../scripts/seed_dev.py) supplies two cinemas, three movies and 28 sample screenings relative to tomorrow in PKT. It replaces matching IDs by unordered upserts. A changed date can produce additional IDs. Non-_dev names require --force. A database suffix cannot verify its host.
3. [check_db_access.py](../../scripts/check_db_access.py) tests each supplied scraper or API URI. It inserts and deletes a scraper probe and expects an API insert to be rejected. Missing identities are skipped. Failure exits 1. This check can leave data if permissions or cleanup differ from expectations.
4. [review_aliases.py](../../scripts/review_aliases.py) with --list reads the review queue. Interactive mode can query TMDB and writes approved decisions to aliases.yml. --add accepts an alias with --tmdb-id or --local-key, optional --cinema-id and --note. --config-dir selects inputs. File-only additions can avoid MongoDB. A later full run applies merged decisions.
5. [purge_cinema.py](../../scripts/purge_cinema.py) requires --cinema and either --showtimes or --all. --dry-run counts. Normal execution asks for confirmation unless --yes. All refuses an enabled branch and also removes its cinema, run history and scoped automatic or pending aliases. Shared movies, manual mappings and R2 art remain. --config-dir can change which configuration is consulted. **Destructive**.
6. [restore_export.py](../../scripts/restore_export.py) requires --input and --target-db. After validation it deletes and inserts the three exported collections. It normally invokes the index script unless --skip-indexes. The production name requires --force. Loss or partial replacement is possible on interruption. Rehearse only with a disposable destination.

## Package entry points

[CLI](../../scraper/src/moviespk_scraper/cli.py) supports --version and run --job with --cinema, --config-dir, --debug-dir, --dry-run, --offline, --export-dir and --rebuild-images depending on job. The [job guide](11-scraper-architecture.md) explains restrictions. Dry live collection can still call outside services. The [composite action](../../.github/actions/setup-excalibur/action.yml) installs a local runtime and passes its path to subsequent steps. See [schedule flags](16-cron-jobs-and-scheduled-automation.md).

- [api/package.json](../../api/package.json) — `dev` runs `tsx watch src/server.ts`, `mongo:dev` runs `node scripts/dev-mongo.mjs`, `build` runs `tsc -p tsconfig.build.json`, `lint` runs `eslint .`, `typecheck` runs `tsc --noEmit`, `test` runs `vitest run`, `format` runs `prettier --write .`
- [cron-worker/package.json](../../cron-worker/package.json) — `lint` runs `eslint .`, `typecheck` runs `tsc --noEmit`, `test` runs `vitest run --coverage`, `format` runs `prettier --write .`, `check:deploy` runs `wrangler deploy --dry-run --outdir dist`
- [images-worker/package.json](../../images-worker/package.json) — `dev` runs `wrangler dev --env dev`, `lint` runs `eslint .`, `typecheck` runs `tsc --noEmit`, `test` runs `vitest run --coverage`, `format` runs `prettier --write .`, `check:deploy` runs `wrangler deploy --env="" --dry-run --outdir dist && wrangler deploy --env dev --dry-run --outdir dist`
- [scripts/package.json](../../scripts/package.json) — dependency installation only, no npm scripts declared
- [vendor/excalibur/package.json](../../vendor/excalibur/package.json) — dependency installation only, no npm scripts declared
- [web/package.json](../../web/package.json) — `dev` runs `next dev`, `build` runs `next build`, `start` runs `next start`, `lint` runs `eslint .`, `typecheck` runs `next typegen && tsc --noEmit`, `test` runs `vitest run`, `format` runs `prettier --write .`, `brand:mark` runs `node scripts/wadi-footer/wadi-mark.mjs --name "Cinema ki Wadi" --accent "#F3EBDD" --ground "#34392B"`

Format scripts edit source. Build and test scripts can write output. Development servers keep listening. Wrangler check:deploy creates a dry bundle. Actual deployment steps are in [release workflows](21-deployment-and-infrastructure.md).
