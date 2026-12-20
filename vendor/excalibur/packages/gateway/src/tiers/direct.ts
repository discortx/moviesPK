// T0: plain HTTP from the gateway with the arm's honest User-Agent. crw-lab found some sites
// accept an honest bot UA but block fake-browser UAs, so this is tried first and is the cheapest.
import { checkUrl, type UrlGuardOpts } from "../ssrf.ts";
import { TierError, type Tier, type TierRequest, type TierResult } from "../types.ts";

export const MAX_BODY_BYTES = 15 * 1024 * 1024;
const MAX_REDIRECTS = 8;

export function charsetOf(contentType: string, head: Uint8Array): string {
  const fromHeader = /charset=["']?([\w-]+)/i.exec(contentType)?.[1];
  if (fromHeader) return fromHeader.toLowerCase();
  const sniff = new TextDecoder("latin1").decode(head.subarray(0, 2048));
  const fromMeta = /<meta[^>]+charset=["']?([\w-]+)/i.exec(sniff)?.[1];
  return (fromMeta ?? "utf-8").toLowerCase();
}

export function decodeBody(buf: Uint8Array, contentType: string): string {
  const cs = charsetOf(contentType, buf);
  try {
    return new TextDecoder(cs).decode(buf);
  } catch {
    return new TextDecoder("utf-8").decode(buf);
  }
}

export async function readCapped(res: Response, cap = MAX_BODY_BYTES): Promise<Uint8Array> {
  if (!res.body) return new Uint8Array();
  const reader = res.body.getReader();
  const chunks: Uint8Array[] = [];
  let size = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    size += value.byteLength;
    if (size > cap) {
      await reader.cancel().catch(() => undefined);
      throw new TierError(`body exceeds ${cap} bytes`, false);
    }
    chunks.push(value);
  }
  const out = new Uint8Array(size);
  let off = 0;
  for (const c of chunks) {
    out.set(c, off);
    off += c.byteLength;
  }
  return out;
}

export function headersToRecord(h: Headers): Record<string, string> {
  const out: Record<string, string> = {};
  h.forEach((v, k) => (out[k] = v));
  return out;
}

export function directTier(opts: { guard?: UrlGuardOpts; fetchImpl?: typeof fetch } = {}): Tier {
  const fetchImpl = opts.fetchImpl ?? fetch;
  return {
    id: 0,
    name: "direct",
    available: () => true,
    async fetch(req: TierRequest): Promise<TierResult> {
      const t0 = Date.now();
      const signal = AbortSignal.timeout(req.timeoutMs);
      let url = req.url;
      // Cookies set during this one request's redirect chain (per host), like a browser; nothing is kept
      // between requests. Some sites 302 to themselves until a session cookie comes back.
      const jar = new Map<string, Map<string, string>>();
      for (let hop = 0; hop <= MAX_REDIRECTS; hop++) {
        const g = checkUrl(url, opts.guard);
        if (!g.ok) throw new TierError(`redirect refused: ${g.reason}`, false);
        let res: Response;
        try {
          res = await fetchImpl(url, {
            redirect: "manual",
            signal,
            headers: {
              "user-agent": req.userAgent,
              accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
              "accept-language": "en-US,en;q=0.8",
              ...req.headers,
              ...cookieHeader(jar, url, req.headers),
            },
          });
        } catch (e) {
          throw new TierError(`network: ${(e as Error).name}: ${(e as Error).message}`.slice(0, 200));
        }
        storeCookies(jar, url, res.headers);
        const loc = res.headers.get("location");
        if (res.status >= 300 && res.status < 400 && loc) {
          await res.body?.cancel().catch(() => undefined);
          url = new URL(loc, url).toString();
          continue;
        }
        const buf = await readCapped(res);
        return {
          status: res.status,
          finalUrl: url,
          html: decodeBody(buf, res.headers.get("content-type") ?? ""),
          markdown: null,
          headers: headersToRecord(res.headers),
          renderedWith: "direct",
          ms: Date.now() - t0,
        };
      }
      // Retryable: a browser tier may get through (JS redirects, cookies set by script).
      throw new TierError(`more than ${MAX_REDIRECTS} redirects`);
    },
  };
}

function storeCookies(jar: Map<string, Map<string, string>>, url: string, headers: Headers): void {
  const set = typeof headers.getSetCookie === "function" ? headers.getSetCookie() : [];
  if (!set.length) return;
  const host = new URL(url).hostname;
  const bag = jar.get(host) ?? new Map<string, string>();
  for (const c of set) {
    const pair = c.split(";", 1)[0];
    const eq = pair.indexOf("=");
    if (eq > 0) bag.set(pair.slice(0, eq).trim(), pair.slice(eq + 1).trim());
  }
  jar.set(host, bag);
}

function cookieHeader(jar: Map<string, Map<string, string>>, url: string, given: Record<string, string>): Record<string, string> {
  const bag = jar.get(new URL(url).hostname);
  if (!bag?.size) return {};
  const mine = [...bag].map(([k, v]) => `${k}=${v}`).join("; ");
  const theirs = Object.entries(given).find(([k]) => k.toLowerCase() === "cookie")?.[1];
  return { cookie: theirs ? `${theirs}; ${mine}` : mine };
}
