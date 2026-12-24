import { defineConfig, globalIgnores } from "eslint/config";
import nextVitals from "eslint-config-next/core-web-vitals";
import nextTs from "eslint-config-next/typescript";

const eslintConfig = defineConfig([
  ...nextVitals,
  ...nextTs,
  {
    // Links and moves stay in the page's language (design.md §0.6, M26).
    files: ["src/**/*.{ts,tsx}"],
    ignores: [
      "src/components/LocaleLink.tsx",
      "src/features/locale/navigation.ts",
      // These two follow the browser's own address, language included.
      "src/components/HistoryTransition.tsx",
      "src/components/EnterPace.tsx",
    ],
    rules: {
      "no-restricted-imports": [
        "error",
        {
          paths: [
            { name: "next/link", message: "Use components/LocaleLink." },
            {
              name: "next/navigation",
              importNames: ["usePathname", "useRouter"],
              message: "Use features/locale/navigation.",
            },
          ],
        },
      ],
    },
  },
  // Override default ignores of eslint-config-next.
  globalIgnores([
    // Default ignores of eslint-config-next:
    ".next/**",
    "out/**",
    "build/**",
    "next-env.d.ts",
    // Playwright output (P3-04)
    "test-results/**",
    "playwright-report/**",
    // The E2E kill-switch build (P3-14) and Lighthouse output (P3-13)
    ".next-noimg/**",
    ".lighthouseci/**",
  ]),
]);

export default eslintConfig;
