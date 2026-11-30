// Playwright's and Lighthouse's web server (P3-12, P3-13, P3-14): start the mock API, wait
// until it answers, then build and start Next against it. `next build` pre-renders the ISR
// pages and calls the API while doing so, which is why the mock must be up first. With
// E2E_API_ORIGIN set (real-data runs), no mock is started and that API is used instead.
//
// With E2E_KILL_SWITCH_PORT set (Playwright only), a second build with
// NEXT_PUBLIC_IMAGES_ENABLED=false goes to `.next-noimg` and is served on that port. The
// builds run one after the other (both rewrite the tracked next-env.d.ts and tsconfig.json, restored after),
// and the kill-switch server starts first, so it is up once the main port answers.
// Cross-platform (no shell `&`).

import { spawn, spawnSync } from "node:child_process";
import { readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";

const PORT = process.env.E2E_PORT ?? "3100";
const KILL_PORT = process.env.E2E_KILL_SWITCH_PORT;
const MOCK_PORT = process.env.MOCK_API_PORT ?? "3200";
const web = fileURLToPath(new URL("..", import.meta.url));
const real = process.env.E2E_API_ORIGIN;
const apiOrigin = real || `http://127.0.0.1:${MOCK_PORT}`;
const env = { ...process.env, API_ORIGIN: apiOrigin };
const killEnv = { ...env, NEXT_PUBLIC_IMAGES_ENABLED: "false", NEXT_DIST_DIR: ".next-noimg" };

const children = [];
const stop = () => children.forEach((c) => c.kill());
process.on("exit", stop);
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => process.exit(0));

async function waitFor(url, what) {
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(url);
      if (res.status < 500) return;
    } catch {
      // not up yet
    }
    if (i > 300) throw new Error(`${what} did not start`);
    await new Promise((r) => setTimeout(r, 200));
  }
}

if (!real) {
  children.push(spawn(process.execPath, ["e2e/mock-api.mjs"], { cwd: web, stdio: "inherit", env }));
  await waitFor(`${apiOrigin}/api/v1/health`, "mock API");
}

const npm = process.platform === "win32" ? "npm.cmd" : "npm";
function build(buildEnv) {
  const res = spawnSync(npm, ["run", "build"], {
    cwd: web,
    stdio: "inherit",
    env: buildEnv,
    shell: process.platform === "win32",
  });
  return res.status ?? 1;
}
function start(port, startEnv) {
  const next = spawn(
    process.execPath,
    ["node_modules/next/dist/bin/next", "start", "-p", port, "-H", "127.0.0.1"],
    { cwd: web, stdio: "inherit", env: startEnv },
  );
  next.on("exit", (code) => process.exit(code ?? 0));
  children.push(next);
}

const status = build(env);
if (status !== 0) process.exit(status);
if (KILL_PORT) {
  // The build points these tracked files at .next-noimg; put them back as they were.
  const tracked = ["next-env.d.ts", "tsconfig.json"].map((f) => join(web, f));
  const originals = tracked.map((f) => readFileSync(f, "utf8"));
  const killStatus = build(killEnv);
  tracked.forEach((f, i) => writeFileSync(f, originals[i]));
  if (killStatus !== 0) process.exit(killStatus);
  start(KILL_PORT, killEnv);
  await waitFor(`http://127.0.0.1:${KILL_PORT}/`, "kill-switch server");
}
start(PORT, env);
