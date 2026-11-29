import { defineConfig } from "vitest/config";

// The logic is pure (which workflows are due, one HTTP call each), so tests run in Node
// with a stubbed fetch; nothing reaches GitHub or Cloudflare.
export default defineConfig({
  test: {
    include: ["test/**/*.test.ts"],
    coverage: {
      provider: "istanbul",
      include: ["src/**"],
      reporter: ["text", "text-summary"],
      thresholds: { lines: 80, functions: 80, branches: 80, statements: 80 },
    },
  },
});
