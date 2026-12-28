# Project owner maintenance guide

Use this guide to decide which evidence to collect before making a change. **Inspect** means reviewing local records or existing authorized evidence. **Development** can write local files and test data. **Live** includes external reads, quotas, issue updates and production changes. **Destructive** means existing data or service state can be lost. No operation below was executed as part of this review.

## Start a local copy

1. **Inspect** [setup](../dev-setup.md), [.nvmrc](../../.nvmrc), [environment names](19-configuration-and-environment-variables.md) and the active shell's intended targets without printing secrets. Use an isolated local database. The root example describes settings, while individual processes need to receive them.
2. **Development** uses a prepared Python 3.12 environment and separate Node installs in api, web and scripts. The setup guide uses python -m venv .venv and pip install -e ".[dev]" from scraper, and npm ci in each relevant Node directory. Installs download packages and replace local dependencies.
3. **Development** choose one Mongo process. The root command `docker compose up mongo` uses a persistent volume. Alternatively run `npm run mongo:dev` in api. Check the intended database suffix, host and roles first.
4. **Development writes** on disposable local storage only. The documented root commands are `node scripts/create_indexes.js` and `python scripts/seed_dev.py`. Expect sample screenings around tomorrow PKT. Confirm the date before diagnosing an empty today.
5. **Development** run `npm run dev` in api and web in separate terminals. Match the web API_ORIGIN to the local API on port 4000. Use the local health path and then the site on 3000. Confirm the browser uses the local service and that remote images are disabled for isolated testing. No scrape is necessary.
6. **Inspect** [suite boundaries](24-testing-and-quality-assurance.md) before testing. A live dry run, a browser run with a real override and the access probe are unsuitable as isolated smoke tests.

## Change coverage or correct a match

Task | Inspect first | Development procedure | Live implication
---|---|---|---
Add a city | [Cities](../../scraper/config/cities.yml), reserved paths, coordinates and supported radius | Add a unique slug and center in the expected order. Regenerate with python scripts/gen_constants.py. Review JSON and --check output, API vocabulary, web city navigation and localized metadata | Publish coordinated readers and configuration. A city needs enabled branches with shows
Add a cinema | [Onboarding guide](../adding-a-cinema.md), permission evidence, source family and existing IDs | Keep unapproved entry disabled. Review branch ID, adapter mode, city, booking template and coordinate order. Use approved saved fixtures and compare normalized PKT dates and expected counts | New evidence capture contacts outside sites. Enabling changes future jobs. Any writing full job syncs all configured cinemas
Correct a match | [Aliases](../../scraper/config/aliases.yml), normalized title, branch scope, year, suggested TMDB and existing manual decision | Review proposed alias in a branch, narrow scope where titles collide, check duplicate validation and relink tests | Queue listing reads Mongo, interactive search can use TMDB. A merged decision affects later full jobs. Check movie and copied poster references afterwards
Investigate a poster | Compare expected movie ID, [artwork decisions](13-tmdb-integration.md), stored key stem, requested width, base and HTTP status | Test URL helper and placeholder cases locally | Image rebuild consumes requests and may upload. Deleted R2 objects are outside database rollback

## Operational review

- **Inspect** for missing shows by recording the branch, cinema local date and last successful collection. Compare retained run counts with rejected rows, blocked paths and the last accepted schedule. Check a second cinema on the same adapter. Follow [symptom table](28-troubleshooting-guide.md) before concluding that a cancellation occurred.
- **Inspect** saved Actions logs in job order. Compare run name and event, commit, environment, setup, index, collection and artifact steps. A successful dispatch is only the first step. Check the open issue history for canary findings and suppressed repeated alerts. For live access use authorized dashboards and avoid sharing raw debug bodies.
- **Inspect** database health via existing health status, operation timing and connection failure evidence. A degraded response can mean missing configuration as well as provider downtime. **Live** database metrics, ping and status requests require service access. The [permission checker](../../scripts/check_db_access.py) attempts writes.
- **Inspect** Worker failures by separating URL rejection, missing object, storage exception and provider quota. For the clock, compare 401/403 with network errors and GitHub run records. **Live** review the provider logs and token expiry. Never expose credentials in the incident report.
- **Monthly live review** compare R2 storage, Class A and B operations, Worker peak day, Vercel transfer and functions, Atlas data plus indexes, Actions minutes, artifact usage and TMDB 429 history with [historical assumptions](26-costs-quotas-and-external-services.md). Include both dev and production. Review billing alerts, subscription changes and maintenance issue. Check backup age and recovery coverage.
- **Inspect releases** by comparing main, pull request checks and deployed revisions separately for web, API and Workers. Review [configuration](19-configuration-and-environment-variables.md) by name, scope and target. Public settings may require a rebuild. Changing a repository selector can redirect the next scheduled write without a commit.

## Recovery and destructive boundaries

**Live release change.** For a broken Vercel build the [runbook](../runbook.md) describes Instant Rollback to the previous production deployment and Undo Rollback after recovery. Review compatibility, verify the public site and health separately, and record the deployment IDs. Worker recovery requires its own deployment history and approval path. A source revert does not restore records.

**Destructive operations.** Before a purge or restore identify the exact target, affected collections, last intact export, intervening changes and overlapping jobs. Review counts on a disposable copy. The export contains movies, movie_aliases and cinemas only. Restore replaces them. Regenerating showtimes requires a later successful full collection. Run history and image bytes are outside this backup. Approval for a routine diagnostic does not imply authority to purge data, bypass a guard or replace a database. See [tool effects](25-scripts-and-developer-tools.md).

For a new issue, use [quick reference](33-quick-reference.md) to locate the implementation and [file register](file-reference/README.md) to identify readers and tests.
