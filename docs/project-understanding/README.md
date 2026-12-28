# Cinema Ki Wadi · Owner and developer knowledge base

This is a local, documentation-only investigation of the MoviesPK repository. It explains where a listing comes from, how it reaches a visitor and where to look when that chain breaks.

**Snapshot** · 28 December 2026 · main · `d6b78620f09075483573621b74b6f3c1c6baef83`

Source and configuration establish implemented behavior and deployment intent. Historical records describe past observations. No live systems were checked. Start with [one screening](00-start-here.md) or jump to [quick reference](33-quick-reference.md).

## Reading paths

- **New owner** [00](00-start-here.md) → [01](01-project-overview.md) → [02](02-complete-system-architecture.md) → [27](27-end-to-end-scenarios.md) → [31](31-technical-glossary.md) → [32](32-project-owner-maintenance-guide.md)
- **Developer** [03](03-repository-structure.md) → [04](04-technology-stack-and-dependencies.md) → [05](05-frontend-and-website.md) → [06](06-backend-and-api.md) → [07](07-api-endpoint-reference.md) → [20](20-shared-code-and-contracts.md) → [24](24-testing-and-quality-assurance.md)
- **Troubleshooting** [28](28-troubleshooting-guide.md) → [23](23-error-handling-and-monitoring.md) → [18](18-caching-and-performance.md) → [30](30-current-limitations-and-findings.md) → [25](25-scripts-and-developer-tools.md)
- **Infrastructure** [10](10-development-and-production.md) → [19](19-configuration-and-environment-variables.md) → [21](21-deployment-and-infrastructure.md) → [15](15-workers-and-image-delivery.md) → [16](16-cron-jobs-and-scheduled-automation.md) → [22](22-security-and-privacy.md) → [26](26-costs-quotas-and-external-services.md)
- **Database and data flow** [09](09-database-and-data-model.md) → [11](11-scraper-architecture.md) → [12](12-cinema-specific-scrapers.md) → [13](13-tmdb-integration.md) → [14](14-cloudflare-r2-storage.md) → [17](17-data-lifecycle-and-business-rules.md) → [08](08-api-request-lifecycle.md)

## All chapters

- [00 start here](00-start-here.md) — Follow a single screening from publication to booking.
- [01 project overview](01-project-overview.md) — Separate the product's purpose from enabled and experimental features.
- [02 complete system architecture](02-complete-system-architecture.md) — Read nine views of requests, storage, automation and deployment.
- [03 repository structure](03-repository-structure.md) — Find the package responsible for a change.
- [04 technology stack and dependencies](04-technology-stack-and-dependencies.md) — Look up declared package versions, roles and indirect dependencies.
- [05 frontend and website](05-frontend-and-website.md) — Follow routes, language, design, location and UI behavior.
- [06 backend and API](06-backend-and-api.md) — Understand Express startup, requests, errors and responses.
- [07 API endpoint reference](07-api-endpoint-reference.md) — Compare twelve GET endpoints and synthetic examples.
- [08 API request lifecycle](08-api-request-lifecycle.md) — Trace page visits, interactions and failed requests.
- [09 database and data model](09-database-and-data-model.md) — Read collection fields, relationships, examples, indexes and retention.
- [10 development and production](10-development-and-production.md) — Identify which resources a deployment may touch.
- [11 scraper architecture](11-scraper-architecture.md) — Follow configuration, HTTP safeguards, job stages and failure rules.
- [12 cinema specific scrapers](12-cinema-specific-scrapers.md) — Compare five source families and the branches they cover.
- [13 TMDB integration](13-tmdb-integration.md) — Understand film identity, candidate review and metadata refresh.
- [14 cloudflare R2 storage](14-cloudflare-r2-storage.md) — Trace image creation, storage, limits and cleanup.
- [15 workers and image delivery](15-workers-and-image-delivery.md) — Distinguish the image, schedule and browser Workers.
- [16 cron jobs and scheduled automation](16-cron-jobs-and-scheduled-automation.md) — Compare UTC and PKT schedules, credentials and artifacts.
- [17 data lifecycle and business rules](17-data-lifecycle-and-business-rules.md) — Check who owns each value and when it changes.
- [18 caching and performance](18-caching-and-performance.md) — Explain stale results and cache durations.
- [19 configuration and environment variables](19-configuration-and-environment-variables.md) — Trace public flags and private settings without their values.
- [20 shared code and contracts](20-shared-code-and-contracts.md) — See how Python and TypeScript check the same data.
- [21 deployment and infrastructure](21-deployment-and-infrastructure.md) — Follow branch changes through review, deployment and rollback.
- [22 security and privacy](22-security-and-privacy.md) — Identify privileged operations and visitor information.
- [23 error handling and monitoring](23-error-handling-and-monitoring.md) — Interpret logs, alerts, skipped probes and partial failures.
- [24 testing and quality assurance](24-testing-and-quality-assurance.md) — Find suites, commands and tests that touch real resources.
- [25 scripts and developer tools](25-scripts-and-developer-tools.md) — Review utility arguments and side effects.
- [26 costs quotas and external services](26-costs-quotas-and-external-services.md) — Distinguish historical allowances from actual spending.
- [27 end to end scenarios](27-end-to-end-scenarios.md) — Walk through fourteen practical situations.
- [28 troubleshooting guide](28-troubleshooting-guide.md) — Start with a symptom and narrow down the cause.
- [29 project history and decisions](29-project-history-and-decisions.md) — Reconcile older plans with decisions and commits.
- [30 current limitations and findings](30-current-limitations-and-findings.md) — Assess confirmed limitations and potential risks separately.
- [31 technical glossary](31-technical-glossary.md) — Look up terms by topic.
- [32 project owner maintenance guide](32-project-owner-maintenance-guide.md) — Plan routine owner tasks and identify risky steps.
- [33 quick reference](33-quick-reference.md) — Jump directly from questions to source files.
- [34 investigation coverage](34-investigation-coverage.md) — See inventory counts, review methods and exclusions.
- [35 documentation verification report](35-documentation-verification-report.md) — Check what was verified and what remains unknown.

## File register

[Reading key](file-reference/README.md) explains import evidence, file types and limits. Each path belongs to one register.

- [Repository defaults and policies](file-reference/root-files.md) · 14
- [Web routes, UI and browser helpers](file-reference/frontend-files.md) · 140
- [Express service](file-reference/backend-files.md) · 34
- [Cloudflare projects](file-reference/worker-files.md) · 20
- [Collection and processing](file-reference/scraper-files.md) · 63
- [Operator tools](file-reference/scripts-and-tools.md) · 19
- [Contracts and vocabulary](file-reference/shared-files.md) · 87
- [Test cases, responses and expected results](file-reference/tests-and-fixtures.md) · 328
- [Automation and vendored transport](file-reference/workflows-and-infrastructure.md) · 25
- [Records, media and licenses](file-reference/documentation-and-assets.md) · 59

The existing [runbook](../runbook.md), [decision records](../adr) and [project plan](../../plan.md) remain in place. See [verification](35-documentation-verification-report.md) for the evidence boundary.
