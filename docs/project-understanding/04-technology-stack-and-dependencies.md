# Technology and dependency register

Each package declares the tools it needs. Removing a direct package risks losing the function shown below or breaking installation, compilation or tests. A package used only to build a feature may still be necessary to ship it. Versions are declared ranges. A caret permits compatible upgrades, >= sets a floor and open means no version specified. No installed versions were tested.

Node runs JavaScript. TypeScript checks the program before it runs. The repository chooses Node 24 through .nvmrc while several manifests accept 22 or later. Python 3.12 is the Actions target. Browser HTML gives pages structure and CSS controls presentation. Shell steps connect these languages on Ubuntu. YAML holds operator choices and workflow instructions. JSON holds machine-readable contracts. TOML configures Python. Docker Compose offers a local database.

Entries count package declarations per project. Evidence is a representative textual reference, script or tooling convention. A type import can disappear at build time. CI evidence can span projects. In particular the Python browser extra and the Node browser suite are separate. See [test mechanisms](24-testing-and-quality-assurance.md) and [external services](26-costs-quotas-and-external-services.md).

## [api](../../api/package.json)

Package | Range | Phase | Responsibility at risk | Use evidence
---|---|---|---|---
`express` | ^5.3.0 | runtime | Routes incoming requests to API handlers | [app.ts](../../api/src/app.ts)
`helmet` | ^8.3.0 | runtime | Sets defensive HTTP response headers | [app.ts](../../api/src/app.ts)
`mongodb` | ^7.9.1 | runtime | Connects Node readers and index tools to MongoDB | [dev-mongo.mjs](../../api/scripts/dev-mongo.mjs)
`pino` | ^10.4.0 | runtime | Writes structured request logs | [log.ts](../../api/src/lib/log.ts)
`zod` | ^4.6.7 | runtime | Checks query parameters and data shapes | [params.ts](../../api/src/lib/params.ts)
`@eslint/js` | ^10.0.1 | dev | Supplies recommended JavaScript rules | [eslint.config.js](../../api/eslint.config.js)
`@types/express` | ^5.0.6 | dev | Type declarations for express | type resolution
`@types/node` | ^26.6.6 | dev | Type declarations for node | type resolution
`@types/supertest` | ^7.2.1 | dev | Type declarations for supertest | type resolution
`eslint` | ^10.15.0 | dev | Finds suspicious code before merge | [eslint.config.js](../../api/eslint.config.js)
`globals` | ^17.14.0 | dev | Defines platform names that lint should recognize | [eslint.config.js](../../api/eslint.config.js)
`mongodb-memory-server` | ^11.4.0 | dev | Launches temporary MongoDB for tests and local use | [dev-mongo.mjs](../../api/scripts/dev-mongo.mjs)
`prettier` | ^3.10.1 | dev | Keeps source layout consistent | manifest script
`supertest` | ^7.3.2 | dev | Sends test requests directly to Express | [cities.test.ts](../../api/test/cities.test.ts)
`tsx` | ^4.23.15 | dev | Executes TypeScript in Node for development or the direct bridge | manifest script
`typescript` | ^6.0.3 | dev | Checks names and types and compiles the API | manifest script
`typescript-eslint` | ^8.74.0 | dev | Lets ESLint understand TypeScript | [eslint.config.js](../../api/eslint.config.js)
`vitest` | ^5.1.1 | dev | Runs assertions and isolated mocks | [cities.test.ts](../../api/test/cities.test.ts)

## [cron-worker](../../cron-worker/package.json)

Package | Range | Phase | Responsibility at risk | Use evidence
---|---|---|---|---
`@cloudflare/workers-types` | ^5.20261110.1 | dev | Describes Worker APIs and bindings to TypeScript | [tsconfig.json](../../cron-worker/tsconfig.json)
`@eslint/js` | ^10.0.1 | dev | Supplies recommended JavaScript rules | [eslint.config.js](../../cron-worker/eslint.config.js)
`@vitest/coverage-istanbul` | ^5.1.0 | dev | Measures Worker test coverage | Istanbul provider in package vitest.config.ts
`eslint` | ^10.15.0 | dev | Finds suspicious code before merge | [eslint.config.js](../../cron-worker/eslint.config.js)
`globals` | ^17.14.0 | dev | Defines platform names that lint should recognize | [eslint.config.js](../../cron-worker/eslint.config.js)
`prettier` | ^3.10.1 | dev | Keeps source layout consistent | manifest script
`typescript` | ^6.0.3 | dev | Checks names and types and compiles the API | manifest script
`typescript-eslint` | ^8.74.0 | dev | Lets ESLint understand TypeScript | [eslint.config.js](../../cron-worker/eslint.config.js)
`vitest` | ^5.1.0 | dev | Runs assertions and isolated mocks | [index.test.ts](../../cron-worker/test/index.test.ts)
`wrangler` | 4.160.1 | dev | Packages and deploys Workers and simulates local execution | manifest script

## [images-worker](../../images-worker/package.json)

Package | Range | Phase | Responsibility at risk | Use evidence
---|---|---|---|---
`@cloudflare/vitest-plugin` | ^1.8.0 | dev | Exercises bindings inside a Worker test runtime | [tsconfig.json](../../images-worker/tsconfig.json)
`@cloudflare/workers-types` | ^5.20261110.1 | dev | Describes Worker APIs and bindings to TypeScript | [tsconfig.json](../../images-worker/tsconfig.json)
`@eslint/js` | ^10.0.1 | dev | Supplies recommended JavaScript rules | [eslint.config.js](../../images-worker/eslint.config.js)
`@vitest/coverage-istanbul` | ^5.1.0 | dev | Measures Worker test coverage | Istanbul provider in package vitest.config.ts
`eslint` | ^10.15.0 | dev | Finds suspicious code before merge | [eslint.config.js](../../images-worker/eslint.config.js)
`globals` | ^17.14.0 | dev | Defines platform names that lint should recognize | [eslint.config.js](../../images-worker/eslint.config.js)
`prettier` | ^3.10.1 | dev | Keeps source layout consistent | manifest script
`typescript` | ^6.0.3 | dev | Checks names and types and compiles the API | manifest script
`typescript-eslint` | ^8.74.0 | dev | Lets ESLint understand TypeScript | [eslint.config.js](../../images-worker/eslint.config.js)
`vitest` | ^5.1.0 | dev | Runs assertions and isolated mocks | [index.test.ts](../../images-worker/test/index.test.ts)
`wrangler` | 4.160.1 | dev | Packages and deploys Workers and simulates local execution | [env.d.ts](../../images-worker/test/env.d.ts)

## [scraper](../../scraper/pyproject.toml)

Package | Range | Phase | Responsibility at risk | Use evidence
---|---|---|---|---
`setuptools` | >=75 | build | Builds and discovers the Python package | pyproject build-system
`httpx` | >=0.28 | runtime | Fetches HTTP documents and supports replay transports | [base.py](../../scraper/src/moviespk_scraper/adapters/base.py)
`tenacity` | >=9.0 | runtime | Controls repeated network attempts | [retry.py](../../scraper/src/moviespk_scraper/core/retry.py)
`selectolax` | >=1.0 | runtime | Selects elements in cinema HTML | [chalo.py](../../scraper/src/moviespk_scraper/adapters/chalo.py)
`pydantic` | >=2.9 | runtime | Rejects malformed configuration and records before storage | [vista_inventory.py](../../scraper/src/moviespk_scraper/adapters/vista_inventory.py)
`rapidfuzz` | >=3.10 | runtime | Scores title similarity for movie matching | [match.py](../../scraper/src/moviespk_scraper/pipeline/match.py)
`pymongo` | >=4.10 | runtime | Reads and writes Mongo documents from Python | [client.py](../../scraper/src/moviespk_scraper/db/client.py)
`PyYAML` | >=6.0 | runtime | Turns operator YAML into Python data | [config.py](../../scraper/src/moviespk_scraper/core/config.py)
`structlog` | >=24.4 | runtime | Produces structured job logs | [base.py](../../scraper/src/moviespk_scraper/adapters/base.py)
`Pillow` | >=11.0 | runtime | Decodes, scales and converts artwork to WebP | [images.py](../../scraper/src/moviespk_scraper/services/images.py)
`boto3` | >=1.35 | runtime | Makes S3-compatible requests to R2 | [r2.py](../../scraper/src/moviespk_scraper/services/r2.py)
`playwright` | >=1.48 | browser | Optional Python browser automation extra, no active listing requirement identified | optional extra, no direct Python import found
`ruff` | >=0.17 | dev | Checks Python style and formats source | CI command or setup
`mypy` | >=1.13 | dev | Checks Python types without executing jobs | CI command or setup
`pytest` | >=8.3 | dev | Runs Python tests and supplies fixtures | [conftest.py](../../scraper/tests/conftest.py)
`pytest-cov` | >=6.0 | dev | Measures Python test coverage | CI command or setup
`respx` | >=0.21 | dev | Mocks HTTPX calls in tests where used | [test_image_alerts.py](../../scraper/tests/integration/test_image_alerts.py)
`mongomock` | >=4.2 | dev | In-memory imitation of MongoDB for tests where used | [test_image_step_r2.py](../../scraper/tests/integration_r2/test_image_step_r2.py)
`pip-audit` | >=2.7 | dev | Checks installed Python packages against vulnerability records | CI command or setup
`jsonschema` | >=4.23 | dev | Runs JSON contract validation | [test_contract.py](../../scraper/tests/contract/test_contract.py)
`types-PyYAML` | open | dev | Provides type information for YAML calls | type resolution

## [scripts](../../scripts/package.json)

Package | Range | Phase | Responsibility at risk | Use evidence
---|---|---|---|---
`mongodb` | ^7.9.1 | runtime | Connects Node readers and index tools to MongoDB | [create_indexes.js](../../scripts/create_indexes.js)

## [vendor/excalibur](../../vendor/excalibur/package.json)

Package | Range | Phase | Responsibility at risk | Use evidence
---|---|---|---|---
`tsx` | 4.23.16 | runtime | Executes TypeScript in Node for development or the direct bridge | [setup action](../../.github/actions/setup-excalibur/action.yml)

## [web](../../web/package.json)

Package | Range | Phase | Responsibility at risk | Use evidence
---|---|---|---|---
`@tanstack/react-query` | ^5.108.4 | runtime | Reuses results and tracks browser query state | [CinemaShowtimes.tsx](../../web/src/components/CinemaShowtimes.tsx)
`next` | 16.4.6 | runtime | Builds routes and renders pages on the server | [eslint.config.mjs](../../web/eslint.config.mjs)
`react` | 19.3.0 | runtime | Defines UI components and hooks | [page.tsx](../../web/src/app/%5Blocale%5D/cinemas/%5Bid%5D/page.tsx)
`react-dom` | 19.3.0 | runtime | Connects React to the browser document | [layout.tsx](../../web/src/app/%5Blocale%5D/layout.tsx)
`three` | 0.188.0 | runtime | Builds the projector scene in WebGL | [light.js](../../web/src/components/projector/light.js)
`@axe-core/playwright` | ^4.14.1 | dev | Checks rendered pages for accessibility problems | [foundation.spec.ts](../../web/e2e/foundation.spec.ts)
`@lhci/cli` | ^0.16.1 | dev | Collects Lighthouse scores in automation | CI command or setup
`@playwright/test` | ^1.65.1 | dev | Drives browser journeys against the test server | [csp.spec.ts](../../web/e2e/csp.spec.ts)
`@tailwindcss/turbopack` | 4.3.3 | dev | Processes Tailwind styles during the Next build | [CSS loader](../../web/next.config.ts)
`@testing-library/dom` | ^10.4.2 | dev | Provides document queries for component tests | declared, direct call unclear
`@testing-library/react` | ^16.3.3 | dev | Renders React into a test document | [cinema-morph.test.tsx](../../web/test/cinema-morph.test.tsx)
`@types/node` | ^24.19.2 | dev | Type declarations for node | type resolution
`@types/react` | ^19 | dev | Type declarations for react | type resolution
`@types/react-dom` | ^19 | dev | Type declarations for react-dom | type resolution
`@vitejs/plugin-react` | ^6.3.0 | dev | Handles React transforms in the test build | [vitest.config.mts](../../web/vitest.config.mts)
`eslint` | ^9.39.5 | dev | Finds suspicious code before merge | [eslint.config.mjs](../../web/eslint.config.mjs)
`eslint-config-next` | 16.4.6 | dev | Supplies Next specific lint rules | [eslint.config.mjs](../../web/eslint.config.mjs)
`jsdom` | ^31.0.1 | dev | Simulates a browser document in Node | [glide.test.tsx](../../web/test/glide.test.tsx)
`opentype.js` | ^1.3.4 | dev | Reads font outlines for the generated footer | [wadi-mark.mjs](../../web/scripts/wadi-footer/wadi-mark.mjs)
`prettier` | ^3.10.1 | dev | Keeps source layout consistent | manifest script
`tailwindcss` | 4.3.3 | dev | Generates utility styles referenced by the web app | [globals.css](../../web/src/app/globals.css)
`typescript` | ^5.9.3 | dev | Checks names and types and compiles the API | manifest script
`vitest` | ^5.1.1 | dev | Runs assertions and isolated mocks | [cinema-morph.test.tsx](../../web/test/cinema-morph.test.tsx)

## Indirect dependencies

The six npm lockfiles contain 348 api, 258 cron-worker, 265 images-worker, 12 scripts, 29 vendor/excalibur and 835 web lines beginning with a quoted node_modules path after indentation. These counts include direct and nested packages and overlap across installations. They measure dependency tree size rather than installed or unique package counts. Main families include build transforms and platform binaries, browser simulation and automation, networking and database drivers, lint and test infrastructure. Both Workers override ws to 8.23.1. The vendored package uses tsx at runtime even though api uses it as a developer tool.

[Python runtime lock](../../scraper/requirements.lock) pins 26 distributions with hashes. HTTP support includes anyio, httpcore, h11, certifi, idna and urllib3. dnspython supports name resolution. botocore, s3transfer and jmespath support object storage. annotated-types, pydantic-core, typing-inspection and typing-extensions support validation. python-dateutil and six support date and compatibility needs. Development extras are separately declared. Updating only pyproject.toml cannot change an Actions job installed from the lock.

[Shared setup](../../.github/actions/setup-excalibur/action.yml) installs the vendored direct subset without install scripts. [Automation](16-cron-jobs-and-scheduled-automation.md) also depends on checkout, setup-node, setup-python and artifact upload actions. The repository pins action revisions independently of application package versions.
