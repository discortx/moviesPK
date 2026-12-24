import { vi } from "vitest";

// Components rendered without a LocaleProvider read English (src/messages/fallback.ts).
vi.mock("../src/messages/fallback", async () => ({
  default: (await import("../src/messages/en")).default,
}));
