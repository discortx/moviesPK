// Run after a local Playwright production build. Exercise Next's local on-demand
// regeneration with an isolated in-memory API. Never use a deployed server.
import { spawn } from "node:child_process";
import { createServer } from "node:http";
import { once } from "node:events";
import { readFileSync, writeFileSync } from "node:fs";
import { setTimeout as sleep } from "node:timers/promises";
import assert from "node:assert/strict";

// /sitemap.xml is a rewrite to /sitemap-feed, the page Next keeps (src/app/sitemap-feed).
const manifest = JSON.parse(readFileSync(".next/prerender-manifest.json", "utf8"));
assert.ok(manifest.routes["/sitemap-feed"]?.initialRevalidateSeconds);
const body = readFileSync(".next/server/app/sitemap-feed.body", "utf8");
assert.match(body, /http:\/\/127\.0\.0\.1:3100\/movies/);
const meta = readFileSync(".next/server/app/sitemap-feed.meta");
const origin = "http://127.0.0.1:3197";
let phase = "complete",
  requests = 0,
  failures = 0;
const api = createServer((req, res) => {
  requests++;
  const url = new URL(req.url, origin);
  if (phase === "down" || (phase === "partial" && url.searchParams.get("city") === "lahore")) {
    failures++;
    res.writeHead(503).end();
    return;
  }
  const venues = url.pathname.endsWith("/cinemas");
  const data =
    phase === "empty"
      ? []
      : venues
        ? [{ id: "test-venue" }]
        : [{ slug: phase === "recovery" ? "returned" : "first" }];
  res.setHeader("content-type", "application/json");
  res.end(JSON.stringify({ data, meta: { generatedAt: new Date().toISOString() } }));
});
let previous;
try {
  for (const mode of ["complete", "partial", "down", "empty", "recovery"]) {
    // Give the fetch cache a new origin for every phase. Revalidating only the
    // route otherwise reuses all 23 warm responses and never touches the outage.
    phase = mode;
    requests = failures = 0;
    api.listen(0, "127.0.0.1");
    await once(api, "listening");
    const next = spawn(
      process.execPath,
      ["node_modules/next/dist/bin/next", "start", "-H", "127.0.0.1", "-p", "3197"],
      {
        env: {
          ...process.env,
          API_ORIGIN: "http://127.0.0.1:" + api.address().port,
          NEXT_PUBLIC_SITE_URL: "http://127.0.0.1:3100",
          MOVIESPK_E2E: "1",
        },
        stdio: "ignore",
      },
    );
    try {
      const url = origin + "/sitemap.xml";
      for (let i = 0; i < 120; i++) {
        if (next.exitCode !== null) throw Error("Local Next process exited");
        try {
          if ((await fetch(url)).ok) break;
        } catch {
          /* starting */
        }
        await sleep(500);
      }
      const refresh = await fetch(url, {
        redirect: "error",
        headers: { "x-prerender-revalidate": manifest.preview.previewModeId },
      });
      await refresh.text();
      await sleep(500);
      const publicResponse = await fetch(url);
      const xml = await publicResponse.text();
      const count = (xml.match(/<loc>/g) ?? []).length;
      console.log(mode, {
        requests,
        failures,
        refresh: refresh.status,
        public: publicResponse.status,
        count,
      });
      assert.equal(publicResponse.status, 200);
      assert.ok(requests > 0);
      if (mode === "partial" || mode === "down") {
        assert.ok(failures > 0);
        assert.ok(xml === previous, "Lost known-good XML after " + mode);
      } else {
        assert.equal(count, mode === "empty" ? 28 : 32);
        if (mode !== "empty") {
          const slug = mode === "complete" ? "first" : "returned";
          for (const prefix of ["", "/ur"])
            for (const path of ["/movies/" + slug, "/cinemas/test-venue"])
              assert.ok(xml.includes("<loc>http://127.0.0.1:3100" + prefix + path + "</loc>"));
        }
        previous = xml;
      }
    } finally {
      if (next.exitCode === null && !next.signalCode) {
        next.kill();
        await once(next, "exit");
      }
      await new Promise((resolve) => api.close(resolve));
    }
  }
} finally {
  writeFileSync(".next/server/app/sitemap-feed.body", body);
  writeFileSync(".next/server/app/sitemap-feed.meta", meta);
}
