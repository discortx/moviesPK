// Each call has its own cookie and redirect state. Node fetch shares the connection pool.
import { pathToFileURL } from "node:url";
import { createInterface } from "node:readline";

const { directTier } = await import(pathToFileURL("packages/gateway/src/tiers/direct.ts"));

async function listing(input) {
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
  return { ...(redirect ?? result), cookies };
}

// Dispatch independently so a slow host cannot block other cinemas.
const lines = createInterface({ input: process.stdin, crlfDelay: Infinity });
lines.on("line", async (line) => {
  const { id, input } = JSON.parse(line);
  let result;
  try {
    result = await listing(input);
  } catch {
    // Do not include cookies, URLs or upstream exception details in errors.
    result = null;
  }
  process.stdout.write(JSON.stringify({ id, result }) + "\n");
});
