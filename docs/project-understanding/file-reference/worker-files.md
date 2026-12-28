# Cloudflare projects

Wrangler selects the index in each src directory at deployment. Changes affect public image responses or the dispatch schedule. See [Workers](../15-workers-and-image-delivery.md).

[Reading key and cross-reference limits](README.md) · 20 paths

### [`cron-worker/.prettierignore`](../../../cron-worker/.prettierignore)

Paths excluded from automated formatting.

### [`cron-worker/.prettierrc.json`](../../../cron-worker/.prettierrc.json)

Style settings checked in CI by Prettier.

### [`cron-worker/README.md`](../../../cron-worker/README.md)

moviespk-cron

### [`cron-worker/eslint.config.js`](../../../cron-worker/eslint.config.js)

Code quality rules used by npm run lint.

### [`cron-worker/package-lock.json`](../../../cron-worker/package-lock.json)

Generated npm dependency tree and integrity information used by npm ci.

### [`cron-worker/package.json`](../../../cron-worker/package.json)

npm entry points, package identity and dependency ranges for this directory.

### [`cron-worker/src/index.ts`](../../../cron-worker/src/index.ts)

Worker moviespk-cron (ADR-0010, P2-09): a dependable clock for the GitHub Actions schedules.

Definitions include `Env`, `TRIGGER`, `RETRY_DELAY_MS`, `dueWorkflows`, `DispatchResult`, `dispatch`, `retryable`, `dispatchWithRetry`, `tick`.

Referenced by `cron-worker/test/index.test.ts`.

- `dueWorkflows` — The workflows due at this tick (UTC). Matches the selected hours. The dispatch minute can differ from native schedules.
- `retryable` — GitHub's side or the network failed: worth one more try. A 4xx is a real refusal.
- `dispatchWithRetry` — dispatch, tried once more after RETRY_DELAY_MS on a 5xx or a network error.

### [`cron-worker/tsconfig.json`](../../../cron-worker/tsconfig.json)

TypeScript compiler settings for this package.

### [`cron-worker/vitest.config.ts`](../../../cron-worker/vitest.config.ts)

Vitest suite selection and execution settings.

### [`cron-worker/wrangler.jsonc`](../../../cron-worker/wrangler.jsonc)

Cloudflare deployment entry and trigger or bucket selection.

### [`images-worker/.prettierignore`](../../../images-worker/.prettierignore)

Paths excluded from automated formatting.

### [`images-worker/.prettierrc.json`](../../../images-worker/.prettierrc.json)

Style settings checked in CI by Prettier.

### [`images-worker/README.md`](../../../images-worker/README.md)

images-worker (moviespk-img)

### [`images-worker/eslint.config.js`](../../../images-worker/eslint.config.js)

Code quality rules used by npm run lint.

### [`images-worker/package-lock.json`](../../../images-worker/package-lock.json)

Generated npm dependency tree and integrity information used by npm ci.

### [`images-worker/package.json`](../../../images-worker/package.json)

npm entry points, package identity and dependency ranges for this directory.

### [`images-worker/src/index.ts`](../../../images-worker/src/index.ts)

Worker moviespk-img (plan §11.3.2, P1-19): posters and backdrops from a private R2 bucket.

Definitions include `Env`, `IMAGE_PATH`, `plain`, `posterHeaders`, `handle`.

Referenced by `images-worker/test/index.test.ts`.

### [`images-worker/tsconfig.json`](../../../images-worker/tsconfig.json)

TypeScript compiler settings for this package.

### [`images-worker/vitest.config.ts`](../../../images-worker/vitest.config.ts)

Vitest suite selection and execution settings.

### [`images-worker/wrangler.jsonc`](../../../images-worker/wrangler.jsonc)

Cloudflare deployment entry and trigger or bucket selection.
