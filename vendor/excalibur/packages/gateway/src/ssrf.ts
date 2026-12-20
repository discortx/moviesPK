// Refuse URLs that point back into the box or the compose network (ported from
// transformers-tekken publicHttpUrl). Checked on the request and on every redirect hop.
import { isIP } from "node:net";

export interface UrlGuardOpts {
  /** Hostnames allowed even though they look internal (conformance fixtures). */
  allowHosts?: string[];
  /** Extra hostnames to refuse (compose service names). */
  denyHosts?: string[];
}

const DEFAULT_DENY = ["excalibur", "gateway", "crw", "fastcrw", "lightpanda", "trawl", "redis", "host.docker.internal", "metadata.google.internal"];

function privateV4(h: string): boolean {
  return /^(127\.|10\.|192\.168\.|169\.254\.|0\.|100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\.|172\.(1[6-9]|2\d|3[01])\.|22[4-9]\.|2[3-5]\d\.)/.test(h) || h === "255.255.255.255";
}

function privateV6(h: string): boolean {
  const x = h.toLowerCase();
  if (x === "::" || x === "::1") return true;
  if (/^(fc|fd|fe8|fe9|fea|feb|ff)/.test(x)) return true;
  const dotted = /^::ffff:(\d+\.\d+\.\d+\.\d+)$/.exec(x);
  if (dotted) return privateV4(dotted[1]);
  // WHATWG URL normalises ::ffff:127.0.0.1 to ::ffff:7f00:1
  const hex = /^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/.exec(x);
  if (hex) {
    const a = parseInt(hex[1], 16);
    const b = parseInt(hex[2], 16);
    return privateV4(`${a >> 8}.${a & 255}.${b >> 8}.${b & 255}`);
  }
  return false;
}

export function checkUrl(raw: string, opts: UrlGuardOpts = {}): { ok: true; url: URL } | { ok: false; reason: string } {
  let u: URL;
  try {
    u = new URL(raw);
  } catch {
    return { ok: false, reason: "not a valid URL" };
  }
  if (u.protocol !== "http:" && u.protocol !== "https:") return { ok: false, reason: `scheme ${u.protocol} not allowed` };
  if (u.username || u.password) return { ok: false, reason: "credentials in URL not allowed" };
  const host = u.hostname.toLowerCase().replace(/^\[|\]$/g, "");
  if (opts.allowHosts?.includes(host)) return { ok: true, url: u };
  if (u.port && u.port !== "80" && u.port !== "443") return { ok: false, reason: `port ${u.port} not allowed` };
  if (!host) return { ok: false, reason: "empty host" };
  if (host === "localhost" || /\.(localhost|local|internal|lan|home|corp)$/.test(host)) return { ok: false, reason: `internal host ${host}` };
  if ([...DEFAULT_DENY, ...(opts.denyHosts ?? [])].includes(host)) return { ok: false, reason: `internal host ${host}` };
  const kind = isIP(host);
  if (kind === 4 && privateV4(host)) return { ok: false, reason: `private address ${host}` };
  if (kind === 6 && privateV6(host)) return { ok: false, reason: `private address ${host}` };
  if (kind === 0 && !host.includes(".")) return { ok: false, reason: `single-label host ${host}` };
  return { ok: true, url: u };
}
