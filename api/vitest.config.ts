import { defineConfig } from "vitest/config";

export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    environment: "node",
    env: { LOG_LEVEL: "silent" },
    // The MongoDB binary is fetched once here; starting a server can still take a few
    // seconds on a busy runner, so hooks get more than the 10 s default.
    globalSetup: ["test/global-setup.ts"],
    hookTimeout: 60_000,
  },
});
