# Reading the file register

All paths are relative to the repository root. Select a heading to open the original. These notes combine static extraction of declarations, test names, imports and source comments with manual summaries. Source comments can preserve old milestone labels and assumptions. For active behavior use the linked subsystem traces and [findings](../30-current-limitations-and-findings.md).

- [Repository defaults and policies](root-files.md) · 14 paths
- [Automation and vendored transport](workflows-and-infrastructure.md) · 25 paths
- [Express service](backend-files.md) · 34 paths
- [Test cases, responses and expected results](tests-and-fixtures.md) · 328 paths
- [Cloudflare projects](worker-files.md) · 20 paths
- [Records, media and licenses](documentation-and-assets.md) · 59 paths
- [Collection and processing](scraper-files.md) · 63 paths
- [Operator tools](scripts-and-tools.md) · 19 paths
- [Contracts and vocabulary](shared-files.md) · 87 paths
- [Web routes, UI and browser helpers](frontend-files.md) · 140 paths

## How to assess a change

Uses and Referenced by show detected local import edges, including tests. A missing edge does not establish dead code. Framework discovery, shell invocations, dynamic loads, assets, HTTP and database readers also connect files. External packages are in the [dependency register](../04-technology-stack-and-dependencies.md). Function lists emphasize top-level declarations. Individual method details are in the subject chapters.

Type follows the suffix. TS and TSX mean TypeScript and TypeScript with component markup. JS and MJS are JavaScript. PY is Python. A declaration ending d.ts supplies types. JSON, JSONC (with comments), YAML and TOML hold structured data. MD is Markdown. SH is shell. SVG is vector artwork, WebP and PNG are pixel images, ICO is a browser icon and WOFF2 is a compressed font. HTML is page markup, CSS gives it style.

Within each package, compiler, lint, test and format settings affect development and CI. Package manifests and locks also affect build reproducibility. Wrangler and workflow files control deployment. Code under src is a runtime candidate unless marked generated, conditional, type-only or test-only. Shared contract fixtures live in the shared register. Browser tests and scraper captures are in tests. No separate standalone product prototype tree surfaced. The seat dashboard and provider experiment are covered under scripts and scraper.
