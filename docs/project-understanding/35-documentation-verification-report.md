# Verification report

Reviewed locally on 28 December 2026, branch main, revision `d6b78620f09075483573621b74b6f3c1c6baef83`. This is a static review of the checkout. Nothing was installed, started, scraped, deployed, committed or pushed. No provider, production resource or external API was contacted. Tests were not run.

## Scope and counting method

[Inventory](34-investigation-coverage.md) covers root, .github, api, cron-worker, docs, images-worker, scraper, scripts, shared, vendor and web. Git listed **789 tracked paths**. All were classified and linked from the [register](file-reference/README.md). Seven belong to the vendor subtree. The remaining 782 include code, policy, documentation, configuration, generated files, assets and captured material. This is a path count, not a claim of original authorship for third-party responses or artwork.

The source scan covered **348 non-vendor code paths** using Python, JavaScript and TypeScript including module and JSX variants and declarations, shell and CSS. By directory these were .github 1, api 38, cron-worker 4, images-worker 5, scraper 117, scripts 16 and web 167. Of these 108 are under test, tests or e2e directories including gated web routes. Two others are next-env.d.ts and mark.generated.ts. Excluding those two generated files leaves **346 source and test paths**. HTML, YAML, JSON and TOML are inventoried separately from this code count.

Source review combined automated text, declaration and import scans with deeper reading of behavior and tests. Repeated cases and third-party responses were inspected as families, including manifest and structure checks. Large HTML bodies were sampled. The 22 PNG, WebP, ICO and WOFF2 files were classified by reference and path without visual or binary verification. Lockfiles were reviewed for dependency inventory. Existing decisions, plans and operational records were compared selectively against the implementation. Git object internals, downloaded tools, local secrets and generated build trees were outside scope. No existing untracked or ignored paths were reported by the initial status checks.

## Reconciliation

Area | Verification result
---|---
[API](07-api-endpoint-reference.md) | Compared all 12 GET policy paths with catalog headings and router registration. Synthetic examples use a shared envelope
[Storage](09-database-and-data-model.md) | cinemas, movies, showtimes, movie_aliases and scrape_runs plus _access_check probe. Thirteen explicit secondary index definitions including two expiry indexes
[Adapters](12-cinema-specific-scrapers.md) | Cinepax, Vista, schedules, Nueplex and Chalo. 27 enabled branches in configuration. Captures show historical responses only
[Shared contract](20-shared-code-and-contracts.md) | 20 expected-valid and 41 expected-invalid example files. Python and TypeScript checks compared without execution
[Workers](15-workers-and-image-delivery.md) | Two independently configured Cloudflare projects and the browser projector Worker. The optional Excalibur child process is covered in the scraper review
[Automation](16-cron-jobs-and-scheduled-automation.md) | 14 workflow files. Five scheduled jobs, two Worker releases, six CI workflows and one manual storage test. Compared dispatcher hours with native cron minutes
[Dependencies](04-technology-stack-and-dependencies.md) | 85 declarations across six Node manifests and Python including build and extras, 61 distinct names. Lock summaries and tool-specific references included
[Settings](19-configuration-and-environment-variables.md) | 61 names in grouped rows including workflow and test inputs, plus binding and child environment notes. Compared template and common process, secret and variable references. No live values verified
[Scenarios](27-end-to-end-scenarios.md) | Fourteen walkthroughs with public reads, failures, retention and change delivery
[Documentation](README.md) | 48 new Markdown files. One navigation page, 36 numbered chapters and 11 file-reference pages including their index

## Final checks and limits

- Compared indexed relative paths against git ls-files. Local Markdown targets checked for existence after URL decoding. This does not test navigation in every Markdown reader or validate section anchors. Import relationships are statically detected and partial. The register includes shortened source descriptions. Comments can describe earlier designs. Consult [findings](30-current-limitations-and-findings.md) where comments and behavior disagree.
- Checked code fence balance, inspected Mermaid block types and structure and parsed 20 JSON blocks. Nineteen Mermaid diagrams are included, nine in the architecture overview. No diagram renderer or application runtime was used.
- Screened the new Markdown for common credential and connection-string patterns. No matches requiring disclosure were found. This is a limited text check, not a full secret audit.
- Initial status was clean. Final review found only new Markdown under docs/project-understanding, with no tracked or staged changes. The original documents, application code, configuration and dependency files remain unchanged.

## What still requires separate evidence

Current hosting settings, repository visibility, branch restrictions, actual access grants, scheduled delivery, cache hits, billing, source permissions, provider terms, dashboard state, data quality and restored-backup usability remain unverified. Historical reports cannot settle them. The ledger establishes file inventory coverage, not proof that every line executes, every edge case is documented or any deployment is healthy.
