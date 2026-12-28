# What the checks can prove

A unit test exercises a small piece of logic. An integration test joins real components. A browser journey checks the rendered result. A fixture supplies a known input. A snapshot saves the expected output. No tests were executed for this documentation. Commands assume an already prepared development environment and may write local caches or reports.

Suite and location | Command from package directory | What happens and what remains uncertain
---|---|---
[API](../../api/test) | npm test | Vitest and Supertest send requests to Express, assert response shape, policies, dates and errors. [Global setup](../../api/test/global-setup.ts) may download MongoDB 7.0.14 before temporary local databases start. Does not exercise a deployed CDN
[Web](../../web/test) | npm test | Vitest, React Testing Library and jsdom exercise navigation, filters, language, messages, location, SEO, presentation and image logic. A simulated document cannot prove actual rendering performance
[Browser](../../web/e2e) | npx playwright test | Requires installed Chromium. [Harness](../../web/e2e/serve.mjs) builds Next against a local mock by default. Specs cover journeys, midnight, motion, scroll, RTL, CSP, placeholders and accessibility. A real E2E_API_ORIGIN changes traffic. Some cases skip without it
[Performance](../../web/lighthouserc.json) | npx lhci autorun | Local home page, three runs, median-run thresholds 2500 ms largest contentful paint and 204800 script bytes. CI supplies local art. Reports go to disk. This is one synthetic device scenario
[Python unit](../../scraper/tests/unit) | pytest tests/unit | Local fake transports, captured listings, parser snapshots, time and identity rules, retries, reporting and script tests. Node may be required. Leave UPDATE_SNAPSHOTS unset. Historical HTML cannot guarantee today's layout
[Contract](../../scraper/tests/contract) | pytest tests/contract | Checks valid and invalid shared examples alongside [TypeScript tests](../../api/test/contract.test.ts). Passing examples cannot prove every possible value
[Mongo integration](../../scraper/tests/integration) | pytest tests/integration -m integration | Real Mongo, temporary names and cleanup. Use only an isolated disposable server. [Setup](../../scraper/tests/integration/conftest.py) skips unreachable Mongo. Tests exercise upserts, reconciliation, maintenance, exports, relinking and operator tools
[R2 integration](../../scraper/tests/integration_r2) | python -m pytest tests/integration_r2 -v -m r2 -p no:cacheprovider | **External writes and deletes** using real dev credentials. Only the manual [integration workflow](../../.github/workflows/integration-r2.yml) targets this suite in Actions. Never assume generic pytest is isolated
[Image Worker](../../images-worker/test) | npm test | Vitest in workerd with simulated dev bindings and remoteBindings false. Tests response methods, paths, headers, storage behavior. Edge caching remains outside simulation
[Clock Worker](../../cron-worker/test) | npm test | Node Vitest with stub fetch, synthetic dates and retry checks. No real dispatch. Both Worker packages use Istanbul thresholds of 80% for statements, branches, functions and lines

## Continuous integration

[Workflow files](../../.github/workflows) define ci-api, ci-web, ci-scraper, ci-images-worker, ci-cron-worker and ci-secrets. Check the event and changed-file filter in the individual job. The JavaScript suites use npm ci, ESLint, Prettier check, type checking and tests. API and web build and audit runtime packages at high severity. Workers check Wrangler dry builds and audit including developer packages. Dry packaging creates output. Browser installation retries up to three times. Web failure reports last seven days. Playwright uses two CI workers with one retry and a New York timezone to expose accidental device-date use.

[Python CI](../../.github/workflows/ci-scraper.yml) uses a Mongo 7 service, hashed runtime installs, developer tools, Ruff checks, mypy, generated-city comparison and pytest coverage of core and pipeline. Reporting coverage alone is different from enforcing a minimum. pip-audit conditionally excludes CVE-2026-137940 for Pillow 13.0.0, citing lack of ImageMath usage. This describes the workflow, without reassessing the advisory.

[Dependabot](../../.github/dependabot.yml) proposes weekly updates for scraper, api, web, scripts, both Workers and GitHub Actions. The vendor package is a separate maintenance responsibility. [Pre-commit](../../.pre-commit-config.yaml) includes automatic fixes, so running all hooks is not a read-only review. The secret scan uses the pull request range or broader main history. Registry, audit, action and browser downloads can all require network access.

See [case names and paths](file-reference/tests-and-fixtures.md), [shared cases](file-reference/shared-files.md) and [remaining gaps](30-current-limitations-and-findings.md).
