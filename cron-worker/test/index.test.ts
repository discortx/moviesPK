import { describe, expect, it, vi } from "vitest";
import worker, { dispatch, dueWorkflows, tick, TRIGGER, type Env } from "../src/index";

const ENV: Env = {
  GITHUB_DISPATCH_TOKEN: "test-token",
  GITHUB_REPO: "discortx/moviesPK",
  GITHUB_REF: "main",
};
const at = (iso: string) => new Date(iso);

function recorder(status = 204) {
  const calls: { url: string; init: RequestInit }[] = [];
  const fetcher = vi.fn(async (url: string | URL | Request, init?: RequestInit) => {
    calls.push({ url: String(url), init: init ?? {} });
    return new Response(null, { status });
  }) as unknown as typeof fetch;
  return { calls, fetcher };
}

describe("dueWorkflows", () => {
  it("runs scrape-full and healthcheck every hour", () => {
    expect(dueWorkflows(at("2026-11-30T13:07:00Z"))).toEqual([
      "scrape-full.yml",
      "healthcheck.yml",
    ]);
  });

  it("adds the canary every 4 hours", () => {
    expect(dueWorkflows(at("2026-11-30T16:07:00Z"))).toContain("scrape-canary.yml");
    expect(dueWorkflows(at("2026-11-30T17:07:00Z"))).not.toContain("scrape-canary.yml");
    const canaryHours = [...Array(24).keys()].filter((h) =>
      dueWorkflows(new Date(Date.UTC(2026, 10, 30, h, 7))).includes("scrape-canary.yml"),
    );
    expect(canaryHours).toEqual([0, 4, 8, 12, 16, 20]);
  });

  it("adds export on Sundays at 03 UTC only", () => {
    expect(dueWorkflows(at("2026-11-29T03:07:00Z"))).toContain("export.yml"); // a Sunday
    expect(dueWorkflows(at("2026-11-29T04:07:00Z"))).not.toContain("export.yml");
    expect(dueWorkflows(at("2026-11-30T03:07:00Z"))).not.toContain("export.yml"); // Monday
  });

  it("adds keepalive on the 1st at 05 UTC only", () => {
    expect(dueWorkflows(at("2026-12-01T05:07:00Z"))).toContain("keepalive.yml");
    expect(dueWorkflows(at("2026-12-02T05:07:00Z"))).not.toContain("keepalive.yml");
    expect(dueWorkflows(at("2026-12-01T06:07:00Z"))).not.toContain("keepalive.yml");
  });
});

describe("dispatch", () => {
  it("posts a workflow_dispatch with the ref and the trigger input", async () => {
    const { calls, fetcher } = recorder(204);
    const result = await dispatch("scrape-full.yml", ENV, fetcher);
    expect(result).toEqual({ workflow: "scrape-full.yml", ok: true, status: 204 });
    const [call] = calls;
    expect(call?.url).toBe(
      "https://api.github.com/repos/discortx/moviesPK/actions/workflows/scrape-full.yml/dispatches",
    );
    expect(call?.init.method).toBe("POST");
    expect(JSON.parse(String(call?.init.body))).toEqual({
      ref: "main",
      inputs: { trigger: TRIGGER },
    });
    const headers = call?.init.headers as Record<string, string>;
    expect(headers.Authorization).toBe("Bearer test-token");
    expect(headers["User-Agent"]).toBeTruthy();
  });

  it("accepts the newer 200 response", async () => {
    expect((await dispatch("healthcheck.yml", ENV, recorder(200).fetcher)).ok).toBe(true);
  });

  it("reports HTTP and network failures", async () => {
    expect(await dispatch("export.yml", ENV, recorder(403).fetcher)).toEqual({
      workflow: "export.yml",
      ok: false,
      status: 403,
    });
    const broken = (async () => {
      throw new TypeError("network");
    }) as unknown as typeof fetch;
    expect(await dispatch("export.yml", ENV, broken)).toEqual({
      workflow: "export.yml",
      ok: false,
      status: null,
    });
  });
});

describe("tick", () => {
  it("dispatches every due workflow", async () => {
    const { calls, fetcher } = recorder();
    const results = await tick(at("2026-11-30T00:07:00Z"), ENV, fetcher);
    expect(results.map((r) => r.workflow)).toEqual([
      "scrape-full.yml",
      "healthcheck.yml",
      "scrape-canary.yml",
    ]);
    expect(calls).toHaveLength(3);
  });

  it("fails the invocation when a dispatch fails, after trying all of them", async () => {
    const { calls, fetcher } = recorder(422);
    await expect(tick(at("2026-11-30T13:07:00Z"), ENV, fetcher)).rejects.toThrow(
      "dispatch failed: scrape-full.yml 422, healthcheck.yml 422",
    );
    expect(calls).toHaveLength(2);
  });

  it("refuses to run without the token and never logs it", async () => {
    await expect(
      tick(at("2026-11-30T13:07:00Z"), { ...ENV, GITHUB_DISPATCH_TOKEN: "" }),
    ).rejects.toThrow("GITHUB_DISPATCH_TOKEN is not set");
    const log = vi.spyOn(console, "log").mockImplementation(() => undefined);
    await tick(at("2026-11-30T13:07:00Z"), ENV, recorder().fetcher);
    expect(log.mock.calls.flat().join(" ")).not.toContain("test-token");
    log.mockRestore();
  });
});

describe("scheduled handler", () => {
  it("runs one tick at the scheduled time", async () => {
    const pending: Promise<unknown>[] = [];
    const ctx = {
      waitUntil: (p: Promise<unknown>) => pending.push(p),
    } as unknown as ExecutionContext;
    const { calls, fetcher } = recorder();
    vi.stubGlobal("fetch", fetcher);
    const controller = {
      scheduledTime: Date.parse("2026-11-30T13:07:00Z"),
      cron: "7 * * * *",
    } as ScheduledController;
    await worker.scheduled(controller, ENV, ctx);
    await Promise.all(pending);
    vi.unstubAllGlobals();
    expect(calls.map((c) => c.url.split("/workflows/")[1])).toEqual([
      "scrape-full.yml/dispatches",
      "healthcheck.yml/dispatches",
    ]);
  });
});
