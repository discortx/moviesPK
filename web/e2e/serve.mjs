// Playwright's web server (P3-12): start the mock API, wait until it answers, then build and
// start Next against it. `next build` pre-renders the ISR pages and calls the API while doing
// so, which is why the mock must be up first. With E2E_API_ORIGIN set (real-data runs), no
// mock is started and that API is used instead. Cross-platform (no shell `&`).

import { spawn, spawnSync } from "node:child_process";
import { fileURLToPath } from "node:url";

const PORT = process.env.E2E_PORT ?? "3100";
const MOCK_PORT = process.env.MOCK_API_PORT ?? "3200";
const web = fileURLToPath(new URL("..", import.meta.url));
const real = process.env.E2E_API_ORIGIN;
const apiOrigin = real || `http://127.0.0.1:${MOCK_PORT}`;
const env = { ...process.env, API_ORIGIN: apiOrigin };

let mock = null;
if (!real) {
  mock = spawn(process.execPath, ["e2e/mock-api.mjs"], { cwd: web, stdio: "inherit", env });
  for (let i = 0; ; i++) {
    try {
      const res = await fetch(`${apiOrigin}/api/v1/health`);
      if (res.ok) break;
    } catch {
      // not up yet
    }
    if (i > 50) throw new Error("mock API did not start");
    await new Promise((r) => setTimeout(r, 200));
  }
}

const stop = () => mock?.kill();
process.on("exit", stop);
for (const sig of ["SIGINT", "SIGTERM"]) process.on(sig, () => process.exit(0));

const npm = process.platform === "win32" ? "npm.cmd" : "npm";
const build = spawnSync(npm, ["run", "build"], {
  cwd: web,
  stdio: "inherit",
  env,
  shell: process.platform === "win32",
});
if (build.status !== 0) process.exit(build.status ?? 1);

const next = spawn(
  process.execPath,
  ["node_modules/next/dist/bin/next", "start", "-p", PORT, "-H", "127.0.0.1"],
  {
    cwd: web,
    stdio: "inherit",
    env,
  },
);
next.on("exit", (code) => process.exit(code ?? 0));
