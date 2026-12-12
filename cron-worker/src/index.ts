/**
 * Worker `moviespk-cron` (ADR-0010, P2-09): a dependable clock for the GitHub Actions
 * schedules. GitHub delivered about 15% of hourly cron slots for this repository, so a
 * Cloudflare Cron Trigger (Workers Free) starts the due workflows through the GitHub REST
 * API ("create a workflow dispatch event"). The workflows' own `schedule:` triggers stay
 * as a backup; a duplicate run just queues behind the same concurrency group.
 *
 * - One Cron Trigger, `7 * * * *` (UTC). No fetch handler, no workers.dev URL.
 * - Secret GITHUB_DISPATCH_TOKEN: a fine-grained token for this repository only, with
 *   Actions read and write. It is never logged.
 * - Every dispatch passes `trigger: cron-worker`, which the workflows put in their run
 *   name, so the P2-09 report can tell these runs from manual ones.
 * - A dispatch that gets a 5xx or a network error is tried once more after 2 s (audit F-004).
 *   A 4xx is not: 401 or 403 means the token expired or was revoked, and a retry cannot help.
 * - A dispatch that still fails fails the invocation (Cloudflare → Workers → `moviespk-cron`
 *   → Logs and metrics). This Worker cannot raise an alarm when it is itself broken: the
 *   healthcheck's `[alert] data: stale` does, from any healthcheck run (GitHub's own schedule
 *   included), when no cinema has had a successful scrape for 6 hours.
 */

export interface Env {
  GITHUB_DISPATCH_TOKEN: string;
  GITHUB_REPO: string; // "owner/name"
  GITHUB_REF: string; // branch the workflows run on
}

export const TRIGGER = "cron-worker";
const API = "https://api.github.com";
export const RETRY_DELAY_MS = 2000;

type Sleep = (ms: number) => Promise<void>;
const wait: Sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/** The workflows due at this tick (UTC). Mirrors the workflows' own cron lines. */
export function dueWorkflows(at: Date): string[] {
  const hour = at.getUTCHours();
  const due = ["scrape-full.yml", "healthcheck.yml"]; // hourly
  if (hour % 4 === 0) due.push("scrape-canary.yml"); // 23 */4 * * *
  if (at.getUTCDay() === 0 && hour === 3) due.push("export.yml"); // Sundays 03:41
  if (at.getUTCDate() === 1 && hour === 5) due.push("keepalive.yml"); // the 1st, 05:53
  return due;
}

export interface DispatchResult {
  workflow: string;
  ok: boolean;
  status: number | null;
}

export async function dispatch(
  workflow: string,
  env: Env,
  fetcher: typeof fetch = fetch,
): Promise<DispatchResult> {
  try {
    const resp = await fetcher(
      `${API}/repos/${env.GITHUB_REPO}/actions/workflows/${workflow}/dispatches`,
      {
        method: "POST",
        headers: {
          Authorization: `Bearer ${env.GITHUB_DISPATCH_TOKEN}`,
          Accept: "application/vnd.github+json",
          "X-GitHub-Api-Version": "2022-11-28",
          "User-Agent": "moviespk-cron-worker",
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ ref: env.GITHUB_REF, inputs: { trigger: TRIGGER } }),
      },
    );
    // 204 (older API behaviour) or 200 with the new run's id.
    return { workflow, ok: resp.status >= 200 && resp.status < 300, status: resp.status };
  } catch {
    return { workflow, ok: false, status: null };
  }
}

/** GitHub's side or the network failed: worth one more try. A 4xx is a real refusal. */
function retryable(result: DispatchResult): boolean {
  return result.status === null || result.status >= 500;
}

/** `dispatch`, tried once more after `RETRY_DELAY_MS` on a 5xx or a network error. */
export async function dispatchWithRetry(
  workflow: string,
  env: Env,
  fetcher: typeof fetch = fetch,
  sleep: Sleep = wait,
): Promise<DispatchResult> {
  const first = await dispatch(workflow, env, fetcher);
  if (first.ok || !retryable(first)) return first;
  console.log(`dispatch ${workflow}: ${first.status ?? "network error"}, trying once more`);
  await sleep(RETRY_DELAY_MS);
  return dispatch(workflow, env, fetcher);
}

/** Dispatch every due workflow (with one retry each); throw when any still failed, so the
 * invocation shows as failed in the Cloudflare dashboard. */
export async function tick(
  at: Date,
  env: Env,
  fetcher: typeof fetch = fetch,
  sleep: Sleep = wait,
): Promise<DispatchResult[]> {
  if (!env.GITHUB_DISPATCH_TOKEN) throw new Error("GITHUB_DISPATCH_TOKEN is not set");
  const results = await Promise.all(
    dueWorkflows(at).map((wf) => dispatchWithRetry(wf, env, fetcher, sleep)),
  );
  for (const r of results)
    console.log(
      `dispatch ${r.workflow}: ${r.ok ? "ok" : "FAILED"} (${r.status ?? "network error"})`,
    );
  const failed = results.filter((r) => !r.ok);
  if (failed.length > 0) {
    throw new Error(
      `dispatch failed: ${failed.map((r) => `${r.workflow} ${r.status ?? "network"}`).join(", ")}`,
    );
  }
  return results;
}

export default {
  // Awaited (audit F-004): the handler itself fails when a dispatch does, rather than a
  // background task the invocation does not wait for.
  async scheduled(controller: ScheduledController, env: Env): Promise<void> {
    await tick(new Date(controller.scheduledTime), env);
  },
} satisfies ExportedHandler<Env>;
