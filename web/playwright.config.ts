import { defineConfig, devices } from "@playwright/test";

/**
 * E2E specs (plan §13, P3-04, P3-12; run in ci-web.yml). `e2e/serve.mjs` starts the mock
 * API (`e2e/mock-api.mjs`), then builds and starts Next on port 3100 against it, with:
 * - `MOVIESPK_E2E=1`, which turns on the test-only routes under /e2e (a 404 otherwise);
 * - an image base on a reserved `.invalid` host; specs that need posters intercept those
 *   requests and answer with `e2e/fixtures/poster.webp` (no real Worker traffic in CI);
 * - a second build with the image kill switch on port 3101 (P3-14, `e2e/images.spec.ts`).
 * `E2E_API_ORIGIN=https://moviespk-api.vercel.app` runs against the real API instead (the
 * "real data" specs; never in CI).
 */
const PORT = 3100;
const KILL_SWITCH_PORT = 3101;

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./test-results",
  fullyParallel: true,
  forbidOnly: !!process.env.CI,
  retries: process.env.CI ? 1 : 0,
  workers: process.env.CI ? 2 : undefined,
  reporter: process.env.CI ? [["list"], ["html", { open: "never" }]] : [["list"]],
  use: {
    baseURL: `http://127.0.0.1:${PORT}`,
    ...devices["Desktop Chrome"],
    timezoneId: "America/New_York", // PKT display must not depend on the device's zone
    trace: "retain-on-failure",
  },
  webServer: {
    command: "node e2e/serve.mjs",
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: false,
    timeout: 300_000,
    env: {
      MOVIESPK_E2E: "1",
      E2E_PORT: String(PORT),
      E2E_KILL_SWITCH_PORT: String(KILL_SWITCH_PORT),
      ...(process.env.E2E_API_ORIGIN ? { E2E_API_ORIGIN: process.env.E2E_API_ORIGIN } : {}),
      NEXT_PUBLIC_IMAGE_BASE: "https://img.e2e.invalid/img",
      NEXT_PUBLIC_IMAGES_ENABLED: "true",
      NEXT_PUBLIC_SITE_URL: `http://127.0.0.1:${PORT}`,
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
});
