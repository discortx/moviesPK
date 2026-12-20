// Run from the separate Excalibur checkout with its own TypeScript loader.
import { pathToFileURL } from "node:url";
import { readFileSync } from "node:fs";

const { directTier } = await import(pathToFileURL("packages/gateway/src/tiers/direct.ts"));
const input = JSON.parse(readFileSync(0, "utf8"));

// MoviesPK must check robots, budget and throttle again before following a redirect.
let redirect;
let cookies;
const engine = directTier({
  async fetchImpl(url, options) {
    const form = input.body === undefined ? {} : { method: "POST", body: input.body };
    const response = await fetch(url, { ...options, ...form, redirect: "manual" });
    if (url === "https://nueplex.com/branch") cookies = response.headers.getSetCookie();
    const location = response.headers.get("location");
    if (location && response.status >= 300 && response.status < 400) {
      redirect = { status: response.status, headers: { location }, html: "" };
      await response.body?.cancel();
      return new Response(null, { status: 204 });
    }
    return response;
  },
});
const result = await engine.fetch({ ...input, timeoutMs: 30000, waitForMs: 0 });
process.stdout.write(JSON.stringify({ ...(redirect ?? result), cookies }));
