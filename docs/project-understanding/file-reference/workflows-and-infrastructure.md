# Automation and vendored transport

GitHub discovers workflows by path. Changes can affect checks, scheduling and credentialed deployments. The vendored direct engine is conditional runtime code. See [calendar](../16-cron-jobs-and-scheduled-automation.md).

[Reading key and cross-reference limits](README.md) · 25 paths

### [`.github/actions/setup-excalibur/action.yml`](../../../.github/actions/setup-excalibur/action.yml)

Install direct transport and publish its directory to later workflow steps.

### [`.github/dependabot.yml`](../../../.github/dependabot.yml)

Dependency update targets, grouping and scheduling for automated pull requests.

### [`.github/pull_request_template.md`](../../../.github/pull_request_template.md)

Review checklist for pull requests

### [`.github/scripts/smoke-images-worker.sh`](../../../.github/scripts/smoke-images-worker.sh)

Post-deploy HTTP probes of the Worker status and headers.

### [`.github/workflows/ci-api.yml`](../../../.github/workflows/ci-api.yml)

GitHub Actions definition for ci api. Runs lint, format check, typecheck, Vitest, build and runtime package audit.

### [`.github/workflows/ci-cron-worker.yml`](../../../.github/workflows/ci-cron-worker.yml)

GitHub Actions definition for ci cron worker. Checks code, runs coverage, packages a dry deploy and audits dependencies.

### [`.github/workflows/ci-images-worker.yml`](../../../.github/workflows/ci-images-worker.yml)

GitHub Actions definition for ci images worker. Checks code, runs coverage, packages a dry deploy and audits dependencies.

### [`.github/workflows/ci-scraper.yml`](../../../.github/workflows/ci-scraper.yml)

GitHub Actions definition for ci scraper. Steps include Mypy, cities.json up to date, Pytest (unit, contract, integration), pip-audit

### [`.github/workflows/ci-secrets.yml`](../../../.github/workflows/ci-secrets.yml)

GitHub Actions definition for ci secrets. Steps include gitleaks

### [`.github/workflows/ci-web.yml`](../../../.github/workflows/ci-web.yml)

GitHub Actions definition for ci web. Steps include Install Playwright's Chromium, E2E (Playwright, mock API), Lighthouse CI (LCP and script size budgets gzipped on /), Upload the Playwright and Lighthouse reports

### [`.github/workflows/deploy-cron-worker.yml`](../../../.github/workflows/deploy-cron-worker.yml)

GitHub Actions definition for deploy cron worker. Checks code, runs coverage, packages a dry deploy and audits dependencies. Deploy moviespk-cron

### [`.github/workflows/deploy-images-worker.yml`](../../../.github/workflows/deploy-images-worker.yml)

GitHub Actions definition for deploy images worker. Checks code, runs coverage, packages a dry deploy and audits dependencies. Deploy moviespk-img-dev, Smoke test dev, Deploy moviespk-img (production), Smoke test production

### [`.github/workflows/export.yml`](../../../.github/workflows/export.yml)

GitHub Actions definition for export. Steps include Install, Export, Upload export

### [`.github/workflows/healthcheck.yml`](../../../.github/workflows/healthcheck.yml)

GitHub Actions definition for healthcheck. Steps include Install, Check site, API, one poster and data freshness

### [`.github/workflows/integration-r2.yml`](../../../.github/workflows/integration-r2.yml)

GitHub Actions definition for integration r2. Steps include Install, Image step and maintenance (P2-10) against moviespk-dev

### [`.github/workflows/keepalive.yml`](../../../.github/workflows/keepalive.yml)

GitHub Actions definition for keepalive. Steps include Install, Enable scheduled workflows and open the maintenance issue

### [`.github/workflows/scrape-canary.yml`](../../../.github/workflows/scrape-canary.yml)

GitHub Actions definition for scrape canary. Steps include Prepare Excalibur, Install, Canary, Upload debug payloads

### [`.github/workflows/scrape-full.yml`](../../../.github/workflows/scrape-full.yml)

GitHub Actions definition for scrape full. Steps include Save private seat observations, Render private seat dashboard, Save private seat dashboard, Upload debug payloads

### [`vendor/excalibur/README.md`](../../../vendor/excalibur/README.md)

Excalibur direct runtime

### [`vendor/excalibur/VERSION`](../../../vendor/excalibur/VERSION)

Vendored Excalibur revision record.

### [`vendor/excalibur/package-lock.json`](../../../vendor/excalibur/package-lock.json)

Generated npm dependency tree and integrity information used by npm ci.

### [`vendor/excalibur/package.json`](../../../vendor/excalibur/package.json)

npm entry points, package identity and dependency ranges for this directory.

### [`vendor/excalibur/packages/gateway/src/ssrf.ts`](../../../vendor/excalibur/packages/gateway/src/ssrf.ts)

Direct transport URL and private address checks.

Definitions include `UrlGuardOpts`, `privateV4`, `privateV6`, `checkUrl`.

### [`vendor/excalibur/packages/gateway/src/tiers/direct.ts`](../../../vendor/excalibur/packages/gateway/src/tiers/direct.ts)

T0: plain HTTP from the gateway with the arm's honest User-Agent.

Definitions include `MAX_BODY_BYTES`, `charsetOf`, `decodeBody`, `readCapped`, `headersToRecord`, `directTier`, `storeCookies`, `cookieHeader`.

### [`vendor/excalibur/packages/gateway/src/types.ts`](../../../vendor/excalibur/packages/gateway/src/types.ts)

Tier numbers, cheapest first.

Definitions include `TierId`, `TIER_NAMES`, `TierRequest`, `TierResult`, `Tier`, `TierError`, `Verdict`, `FINAL_VERDICTS`, `Attempt`, `ScrapeRequest`, `ScrapeOutcome`.
