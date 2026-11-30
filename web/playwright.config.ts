import { defineConfig, devices } from "@playwright/test";

/**
 * E2E specs (plan P3-04; added to CI with P3-12). They run against a production build
 * (`next build` + `next start`) on port 3100 with:
 * - `MOVIESPK_E2E=1`, which turns on the test-only routes under /e2e (a 404 otherwise);
 * - no `API_ORIGIN` by default, so no page calls the real API (pages show their fallbacks);
 *   `E2E_API_ORIGIN=https://moviespk-api.vercel.app` runs the real-data specs against it;
 * - an image base on a reserved `.invalid` host, so no poster request can leave the machine.
 */
const PORT = 3100;

export default defineConfig({
  testDir: "./e2e",
  outputDir: "./test-results",
  fullyParallel: true,
  reporter: [["list"]],
  use: { baseURL: `http://127.0.0.1:${PORT}`, ...devices["Desktop Chrome"] },
  webServer: {
    command: `npm run build && npx next start -p ${PORT} -H 127.0.0.1`,
    url: `http://127.0.0.1:${PORT}/`,
    reuseExistingServer: false,
    timeout: 240_000,
    env: {
      MOVIESPK_E2E: "1",
      API_ORIGIN: process.env.E2E_API_ORIGIN ?? "",
      NEXT_PUBLIC_IMAGE_BASE: "https://img.e2e.invalid/img",
      NEXT_PUBLIC_IMAGES_ENABLED: "true",
      NEXT_TELEMETRY_DISABLED: "1",
    },
  },
});
