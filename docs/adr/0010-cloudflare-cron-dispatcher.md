# ADR-0010: Start the scheduled workflows from a Cloudflare Cron Trigger

- **Status:** **Accepted** by the owner, 2026-11-29 (P2-09 decision).
- **Date:** 2026-11-29
- **Supersedes:** nothing. GitHub Actions stays the only place where jobs run; the
  workflows keep their own `schedule:` triggers as a backup. Plan §10.5 and risk R8 are
  amended (below).
- **Evidence:** the P2-09 observation log in `docs/runbook.md`; Cloudflare limits and Cron
  Trigger docs and the GitHub REST "create a workflow dispatch event" docs (checked
  2026-11-29, quoted below).

## Context

Every scheduled job (`scrape-full`, `scrape-canary`, `healthcheck`, `export`, `keepalive`)
relies on GitHub Actions `schedule:` triggers, which GitHub delivers best effort. For this
repository delivery was poor and getting worse:

- three-hourly `scrape-full` (2026-11-26 → 28): about 4 of 13 slots;
- hourly `scrape-full` from 2026-11-28 11:44 UTC: about 15% of slots (4 runs in 27 h);
  the gaps between fresh data grew 5.6 → 8.2 → 9.1 h against a 12 h nominal target;
- `scrape-canary`: 0 runs in 27 h, neither its daily slot nor the 4-hourly slots added
  on 2026-11-29. The canary carries the `stale` alert, robots/terms re-check, storage
  checks, the digest and the TMDB 6-month purge, so these were not running at all.

Freshness still met the target, but only by chance, and the safety net itself was missing.
GitHub documents no delivery guarantee for scheduled workflows.

## Decision

1. **A clock outside GitHub.** A Worker `moviespk-cron` (`cron-worker/`) on the existing
   Cloudflare account, Workers Free, with **one Cron Trigger** `7 * * * *` (UTC). On each
   tick it calls `POST /repos/discortx/moviesPK/actions/workflows/{file}/dispatches` with
   `{"ref": "main", "inputs": {"trigger": "cron-worker"}}` for the workflows due:
   `scrape-full` and `healthcheck` every hour, `scrape-canary` every 4 hours (00, 04, …
   20 UTC), `export` on Sundays at 03 UTC, `keepalive` on the 1st at 05 UTC.
2. **The jobs do not move.** They still run on GitHub Actions with the same environments,
   secrets, concurrency groups and permissions. The Worker only starts them.
3. **GitHub's schedules stay as a backup.** A duplicate run queues behind the same
   concurrency group (`scrape`); every job is idempotent.
4. **Least privilege.** The Worker has no fetch handler, no `workers.dev` URL, no preview
   URLs and no bindings. Its only secret, `GITHUB_DISPATCH_TOKEN`, is a fine-grained token
   for this repository only with **Actions: read and write**. It is set in the Cloudflare
   dashboard, never stored in GitHub or the repository, and never logged. The token can
   start and cancel workflow runs; it cannot read secrets or push code.
5. **Visible runs.** Every dispatch passes `trigger: cron-worker`; the workflows put it in
   their run name (`scrape-full (cron-worker)`), and `scripts/ops_report.py` counts these
   runs as automatic, separately from manual dispatches.
6. **Failure handling.** A failed dispatch fails the invocation (visible in the Cloudflare
   dashboard). The canary's `stale` alert (18 h) remains the safety net.
   *Amended 2026-12-12 (audit F-004):* the canary is started by this same Worker, so it was
   no safety net for the Worker itself. Now:
   - a dispatch is retried once after 2 s on a 5xx or a network error (not on a 4xx);
   - the tick is awaited by the handler;
   - the healthcheck raises `[alert] data: stale` when no cinema has a successful scrape in
     6 h. Any healthcheck run raises it, including one from GitHub's own schedule.
7. **Deploys** go through `deploy-cron-worker.yml` after the owner approves the
   `images-approval` environment, with the existing `CF_WORKERS_DEPLOY_TOKEN`.

## Limits and cost (Workers Free, checked 2026-11-29)

- "Number of Cron Triggers per account | 5" (Free): this uses 1.
- "CPU time per Cron Trigger | 10 ms" (Free): a tick is a few small JSON requests, and time
  spent waiting on the network is not CPU time.
- "Subrequests per invocation | 50" (Free): at most 4 per tick.
- "Cron Triggers execute on UTC time." Changes to triggers "may take several minutes (up to
  15 minutes) to propagate".
- Whether cron invocations count toward the 100,000 requests/day limit is not stated; even
  if they do, 24 a day is negligible next to the poster Worker's budget.
- GitHub: "POST /repos/{owner}/{repo}/actions/workflows/{workflow_id}/dispatches", success
  "200 - Response including the workflow run ID and URLs" (204 earlier; both accepted). The
  docs name no fine-grained permission for this endpoint; the first live tick shows that
  **Actions: write** is enough (recorded in `docs/free-tier-verification.md`).
- **Cost: $0.** Workers Free; no new account, product or payment method (Z1 unchanged).

## Consequences

- Scheduling no longer depends on GitHub's best-effort cron; freshness and the canary's
  checks run on time.
- A second token exists. It expires (at most one year); the monthly maintenance issue
  carries a check, and an expired token shows as failed invocations plus, within 18 h, a
  `stale` alert. (Since 2026-12-12: the healthcheck's `data: stale` after 6 h without a
  successful scrape, from the next healthcheck run GitHub's schedule delivers; see item 6.)
- The P2-09 three-day window restarts once the Worker's first ticks are confirmed.
- Rollback: delete the Worker's Cron Trigger (or the Worker); GitHub's schedules keep
  working as before.

## Alternatives considered

- **More GitHub cron slots** (done for the canary on 2026-11-29): no effect; the slots were
  not delivered.
- **A third-party cron service** (for example cron-job.org): a new account and another
  party holding the token. Rejected: Cloudflare is already in use.
- **Moving the jobs off GitHub Actions**: out of scope; Actions minutes are free and the
  jobs work.
