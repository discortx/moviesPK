# moviespk-cron

A Cloudflare Worker with one Cron Trigger (`7 * * * *`, UTC, Workers Free) that starts the
scheduled GitHub Actions workflows through the GitHub REST API, because GitHub delivered
only about 15% of `schedule:` slots for this repository. Decision and limits:
[ADR-0010](../docs/adr/0010-cloudflare-cron-dispatcher.md); setup and operation: the
runbook section "`moviespk-cron`: the clock".

- `src/index.ts`: which workflows are due at a tick, and one dispatch call each.
- No fetch handler, no `workers.dev` URL, no bindings. One secret, `GITHUB_DISPATCH_TOKEN`
  (fine-grained, this repository only, Actions read and write), set in the Cloudflare
  dashboard.
- `npm test` (Node, stubbed fetch), `npm run check:deploy` (Wrangler dry run). Deploys:
  `.github/workflows/deploy-cron-worker.yml` after owner approval.
